const fs = require('fs');
const path = require('path');
const net = require('net');
const { query } = require('../config/database');
const ffmpegService = require('./ffmpegService');
const scraperEngineService = require('./scraperEngineService');
const wsManager = require('./wsManager');
const { ensureDir, getUploadPath, deleteFile } = require('../utils/fileUtils');

function checkRedisAvailable(host = '127.0.0.1', port = 6379) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 500);
    socket.on('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

class VideoDownloadManager {
  constructor() {
    this.activeControllers = new Map(); // downloadId -> AbortController
    this.queue = null;
    this.worker = null;
    this.useBullMQ = false;
    this.initialized = false;
  }

  async initQueue() {
    if (this.initialized) return;
    this.initialized = true;

    const redisUp = await checkRedisAvailable(
      process.env.REDIS_HOST || '127.0.0.1',
      Number(process.env.REDIS_PORT || 6379)
    );

    if (redisUp) {
      try {
        const { Queue, Worker } = require('bullmq');
        const IORedis = require('ioredis');
        const connection = new IORedis({
          host: process.env.REDIS_HOST || '127.0.0.1',
          port: Number(process.env.REDIS_PORT || 6379),
          maxRetriesPerRequest: null,
        });

        this.queue = new Queue('scraper-downloads', { connection });
        this.worker = new Worker(
          'scraper-downloads',
          async (job) => {
            await this.processDownload(job.data.downloadId);
          },
          { connection, concurrency: 3 }
        );
        this.useBullMQ = true;
        console.log('[VideoDownloadManager] BullMQ + Redis queue active');
      } catch (err) {
        console.warn('[VideoDownloadManager] BullMQ init failed, using in-memory runner:', err.message);
        this.useBullMQ = false;
      }
    } else {
      this.useBullMQ = false;
    }
  }

  sanitizeFolder(folderName = 'General') {
    return String(folderName || 'General').replace(/[^a-zA-Z0-9_\-\u1780-\u17FF ]+/g, '_').trim() || 'General';
  }

  sanitizeFilename(filename = 'video.mp4', ext = '.mp4') {
    const base = path.basename(String(filename || 'video')).replace(/[^a-zA-Z0-9_\-.\u1780-\u17FF ]+/g, '_').trim();
    if (/\.(mp4|webm|mov|mkv)$/i.test(base)) return base;
    return `${base}${ext}`;
  }

  async enqueueDownload(userId, { videoId = null, sourceUrl, quality = 'auto', format = 'mp4', folderName = 'General', filename = null }) {
    await this.initQueue();

    let resolvedUrl = sourceUrl;
    let resolvedTitle = filename;
    let resolvedFormat = format || 'mp4';

    if (videoId) {
      const vRows = await query('SELECT * FROM scraper_videos WHERE id = ? AND user_id = ? LIMIT 1', [Number(videoId), userId]);
      const video = vRows[0];
      if (!video) throw new Error('Video not found');
      if (video.is_drm || !video.is_downloadable) {
        throw new Error(video.status_note || 'This video is DRM-protected or restricted and cannot be downloaded.');
      }

      resolvedFormat = video.format === 'hls' ? 'mp4' : (video.format || 'mp4');
      resolvedTitle = filename || video.title || `video_${video.id}`;
      resolvedUrl = video.source_url;

      if (quality && quality !== 'auto' && video.qualities) {
        const qs = typeof video.qualities === 'string' ? JSON.parse(video.qualities) : video.qualities;
        const match = (qs || []).find((q) => q.label === quality);
        if (match?.url) resolvedUrl = match.url;
      }
    }

    if (!resolvedUrl) throw new Error('sourceUrl or videoId is required');

    const safeFolder = this.sanitizeFolder(folderName);
    const ext = resolvedFormat === 'webm' ? '.webm' : resolvedFormat === 'mov' ? '.mov' : '.mp4';
    const safeFile = this.sanitizeFilename(resolvedTitle || `video_${Date.now()}`, ext);
    const targetDir = ensureDir(path.join(getUploadPath('downloads'), safeFolder));
    const outputPath = path.join(targetDir, safeFile);

    const res = await query(
      `INSERT INTO scraper_downloads (video_id, user_id, folder_name, filename, quality, format, source_url, output_path, status, progress)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', 0)`,
      [videoId ? Number(videoId) : null, userId, safeFolder, safeFile, quality, resolvedFormat, resolvedUrl, outputPath]
    );

    const downloadId = res.insertId;
    if (this.useBullMQ && this.queue) {
      await this.queue.add('download', { downloadId });
    } else {
      setImmediate(() => this.processDownload(downloadId));
    }

    const rows = await query('SELECT * FROM scraper_downloads WHERE id = ? LIMIT 1', [downloadId]);
    return rows[0];
  }

  emitUpdate(downloadRow) {
    wsManager.broadcast('download_progress', downloadRow);
  }

  async processDownload(downloadId) {
    const rows = await query('SELECT * FROM scraper_downloads WHERE id = ? LIMIT 1', [downloadId]);
    const dl = rows[0];
    if (!dl || dl.status === 'cancelled' || dl.status === 'paused') return;

    const controller = new AbortController();
    this.activeControllers.set(downloadId, controller);

    try {
      ensureDir(path.dirname(dl.output_path));
      const host = new URL(dl.source_url).hostname.toLowerCase();
      const headers = await scraperEngineService.loadSessionHeaders(dl.user_id, host);

      // HLS (.m3u8) -> MP4 conversion via FFmpeg
      if (/\.m3u8(\?|$)/i.test(dl.source_url)) {
        await query("UPDATE scraper_downloads SET status = 'converting', progress = 10 WHERE id = ?", [downloadId]);
        this.emitUpdate({ id: downloadId, status: 'converting', progress: 10 });

        await ffmpegService.runFFmpeg(
          ['-y', '-i', dl.source_url, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', dl.output_path],
          async (pct) => {
            await query('UPDATE scraper_downloads SET progress = ? WHERE id = ?', [pct, downloadId]);
            this.emitUpdate({ id: downloadId, status: 'converting', progress: pct });
          }
        );

        const stats = fs.existsSync(dl.output_path) ? fs.statSync(dl.output_path) : { size: 0 };
        await query(
          "UPDATE scraper_downloads SET status = 'completed', progress = 100, bytes_downloaded = ?, total_bytes = ?, speed_bps = 0, eta_seconds = 0 WHERE id = ?",
          [stats.size, stats.size, downloadId]
        );
        this.emitUpdate({ id: downloadId, status: 'completed', progress: 100, bytes_downloaded: stats.size, total_bytes: stats.size });
        return;
      }

      // Direct HTTP download with Range resume support
      const existingBytes = fs.existsSync(dl.output_path) ? fs.statSync(dl.output_path).size : 0;
      if (existingBytes > 0) {
        headers.Range = `bytes=${existingBytes}-`;
      }

      const res = await fetch(dl.source_url, {
        headers,
        signal: controller.signal,
        redirect: 'follow',
      });

      if (!res.ok && res.status !== 206) {
        throw new Error(`HTTP ${res.status} downloading media`);
      }

      const isResuming = res.status === 206 && existingBytes > 0;
      const contentLen = Number(res.headers.get('content-length') || 0);
      const totalBytes = isResuming ? existingBytes + contentLen : contentLen;
      let bytesDownloaded = isResuming ? existingBytes : 0;

      await query(
        "UPDATE scraper_downloads SET status = 'downloading', total_bytes = ?, bytes_downloaded = ? WHERE id = ?",
        [totalBytes, bytesDownloaded, downloadId]
      );

      const writeStream = fs.createWriteStream(dl.output_path, { flags: isResuming ? 'a' : 'w' });
      const reader = res.body.getReader();
      let lastTick = Date.now();
      let bytesSinceTick = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        writeStream.write(Buffer.from(value));
        bytesDownloaded += value.length;
        bytesSinceTick += value.length;

        const now = Date.now();
        const elapsedMs = now - lastTick;
        if (elapsedMs >= 600) {
          const speedBps = Math.round((bytesSinceTick * 1000) / elapsedMs);
          const remaining = Math.max(0, totalBytes - bytesDownloaded);
          const etaSeconds = speedBps > 0 && totalBytes > 0 ? Math.round(remaining / speedBps) : 0;
          const progress = totalBytes > 0 ? Number(Math.min(99.5, (bytesDownloaded / totalBytes) * 100).toFixed(1)) : 50;

          await query(
            'UPDATE scraper_downloads SET progress = ?, speed_bps = ?, eta_seconds = ?, bytes_downloaded = ? WHERE id = ?',
            [progress, speedBps, etaSeconds, bytesDownloaded, downloadId]
          );
          this.emitUpdate({
            id: downloadId,
            status: 'downloading',
            progress,
            speed_bps: speedBps,
            eta_seconds: etaSeconds,
            bytes_downloaded: bytesDownloaded,
            total_bytes: totalBytes,
          });

          lastTick = now;
          bytesSinceTick = 0;
        }
      }

      await new Promise((resolve, reject) => {
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
        writeStream.end();
      });

      await query(
        "UPDATE scraper_downloads SET status = 'completed', progress = 100, speed_bps = 0, eta_seconds = 0, bytes_downloaded = ?, total_bytes = ? WHERE id = ?",
        [bytesDownloaded, totalBytes || bytesDownloaded, downloadId]
      );
      this.emitUpdate({
        id: downloadId,
        status: 'completed',
        progress: 100,
        bytes_downloaded: bytesDownloaded,
        total_bytes: totalBytes || bytesDownloaded,
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        const check = await query('SELECT status FROM scraper_downloads WHERE id = ? LIMIT 1', [downloadId]);
        this.emitUpdate({ id: downloadId, status: check[0]?.status || 'paused' });
      } else {
        await query(
          "UPDATE scraper_downloads SET status = 'failed', error_message = ?, speed_bps = 0 WHERE id = ?",
          [err.message, downloadId]
        );
        this.emitUpdate({ id: downloadId, status: 'failed', error_message: err.message });
      }
    } finally {
      this.activeControllers.delete(downloadId);
    }
  }

  async controlDownload(downloadId, userId, action) {
    const rows = await query('SELECT * FROM scraper_downloads WHERE id = ? AND user_id = ? LIMIT 1', [downloadId, userId]);
    const dl = rows[0];
    if (!dl) throw new Error('Download job not found');

    if (action === 'pause') {
      await query("UPDATE scraper_downloads SET status = 'paused', speed_bps = 0 WHERE id = ?", [downloadId]);
      const ctrl = this.activeControllers.get(downloadId);
      if (ctrl) ctrl.abort();
      this.emitUpdate({ id: downloadId, status: 'paused' });
      return { id: downloadId, status: 'paused' };
    }

    if (action === 'cancel') {
      await query("UPDATE scraper_downloads SET status = 'cancelled', speed_bps = 0 WHERE id = ?", [downloadId]);
      const ctrl = this.activeControllers.get(downloadId);
      if (ctrl) ctrl.abort();
      if (dl.output_path) deleteFile(dl.output_path);
      this.emitUpdate({ id: downloadId, status: 'cancelled' });
      return { id: downloadId, status: 'cancelled' };
    }

    if (action === 'resume' || action === 'retry') {
      if (action === 'retry' && dl.output_path) deleteFile(dl.output_path);
      await query(
        "UPDATE scraper_downloads SET status = 'queued', error_message = NULL WHERE id = ?",
        [downloadId]
      );
      if (this.useBullMQ && this.queue) {
        await this.queue.add('download', { downloadId });
      } else {
        setImmediate(() => this.processDownload(downloadId));
      }
      this.emitUpdate({ id: downloadId, status: 'queued' });
      return { id: downloadId, status: 'queued' };
    }

    throw new Error(`Invalid action: ${action}`);
  }
}

module.exports = new VideoDownloadManager();
