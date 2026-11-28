const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { query } = require('../config/database');
const sourceManager = require('../providers/sources/SourceManager');
const sseManager = require('../utils/sseManager');
const { getUploadPath, generateUniqueFilename, deleteFile } = require('../utils/fileUtils');

class MovieImportService {
  /**
   * Stream an authorized video URL to uploads/movies/<filename> while updating movie_download_jobs.
   */
  async streamDownload(downloadUrl, destPath, downloadJobId, sseKey) {
    const res = await fetch(downloadUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(1000 * 60 * 30), // 30 min max
    });

    if (res.status === 401 || res.status === 403) {
      throw new Error('Access restricted by source server (401/403). Cannot import protected content.');
    }
    if (!res.ok || !res.body) {
      throw new Error(`Failed to download video (HTTP ${res.status})`);
    }

    const totalBytes = Number(res.headers.get('content-length') || 0);
    await query('UPDATE movie_download_jobs SET total_bytes = ? WHERE id = ?', [totalBytes, downloadJobId]);

    let downloadedBytes = 0;
    let lastLoggedPct = -1;
    const writeStream = fs.createWriteStream(destPath);
    const nodeStream = Readable.fromWeb(res.body);

    return new Promise((resolve, reject) => {
      nodeStream.on('data', async (chunk) => {
        downloadedBytes += chunk.length;
        const pct = totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 50;
        if (pct !== lastLoggedPct && (pct % 5 === 0 || pct === 99)) {
          lastLoggedPct = pct;
          query('UPDATE movie_download_jobs SET downloaded_bytes = ?, progress = ? WHERE id = ?', [
            downloadedBytes,
            pct,
            downloadJobId,
          ]).catch(() => {});
          sseManager.emitProgress(sseKey, {
            stage: 'download',
            downloadJobId,
            progress: pct,
            downloadedBytes,
            totalBytes,
          });
        }
      });

      nodeStream.on('error', (err) => {
        writeStream.destroy();
        reject(err);
      });

      writeStream.on('error', reject);
      writeStream.on('finish', () => resolve({ totalBytes: totalBytes || downloadedBytes, downloadedBytes }));

      nodeStream.pipe(writeStream);
    });
  }

  /**
   * Import an authorized movie from a discovery result or direct URL into Movie Library + Project + Movie.
   */
  async importMovie(userId, payload) {
    const {
      sourceName: rawSourceName,
      source,
      externalId,
      url: rawUrl,
      downloadUrl,
      originalUrl,
      title,
      description = '',
      originalLanguage = 'en',
      posterUrl = null,
      licenseInfo: rawLicenseInfo,
      license,
      folderName = 'General',
      metadataId = null,
    } = payload;

    const sourceName = rawSourceName || source || 'direct_url';
    const url = rawUrl || downloadUrl || originalUrl;
    const licenseInfo = rawLicenseInfo || license || null;

    const connector = sourceManager.getConnector(sourceName);
    if (!connector) {
      throw new Error(`Unknown source connector: ${sourceName}`);
    }

    // Resolve full metadata & check import permission
    const meta = await connector.getMetadata(externalId || url);
    const perm = connector.checkImportPermission(meta);

    if (!perm.permitted) {
      const err = new Error(perm.reason);
      err.statusCode = 403;
      err.officialViewingUrl = perm.officialViewingUrl || meta.officialViewingUrl || meta.originalMovieUrl;
      throw err;
    }

    const sourceRows = await query('SELECT id FROM movie_sources WHERE name = ? LIMIT 1', [sourceName]);
    const sourceId = sourceRows[0]?.id || null;

    const movieTitle = (title || meta.title || 'Imported Movie').trim();
    const ext = path.extname(new URL(meta.downloadUrl).pathname) || '.mp4';
    const safeExt = ['.mp4', '.mov', '.mkv', '.webm'].includes(ext.toLowerCase()) ? ext.toLowerCase() : '.mp4';
    const storedFilename = generateUniqueFilename(movieTitle, safeExt);
    const destPath = path.join(getUploadPath('movies'), storedFilename);

    const dlJobRes = await query(
      `INSERT INTO movie_download_jobs (user_id, source_id, source_website, source_url, target_filename, status, started_at)
       VALUES (?, ?, ?, ?, ?, 'downloading', NOW())`,
      [userId, sourceId, meta.sourceWebsite, meta.downloadUrl, storedFilename]
    );
    const downloadJobId = dlJobRes.insertId;

    try {
      const { downloadedBytes } = await this.streamDownload(meta.downloadUrl, destPath, downloadJobId, `dl_${downloadJobId}`);

      await query(
        "UPDATE movie_download_jobs SET status = 'completed', progress = 100, downloaded_bytes = ?, completed_at = NOW() WHERE id = ?",
        [downloadedBytes, downloadJobId]
      );

      // Create Project + Movie so it integrates directly with the Khmer Dubbing Studio
      const projRes = await query(
        'INSERT INTO projects (user_id, name, description, status, source_language) VALUES (?, ?, ?, ?, ?)',
        [userId, movieTitle, description || meta.description || `Imported from ${meta.sourceWebsite}`, 'draft', originalLanguage || meta.originalLanguage || 'auto']
      );
      const projectId = projRes.insertId;

      const movieRes = await query(
        `INSERT INTO movies (project_id, original_filename, stored_filename, file_size, duration, mime_type, status)
         VALUES (?, ?, ?, ?, ?, ?, 'uploaded')`,
        [projectId, `${movieTitle}${safeExt}`, storedFilename, downloadedBytes, meta.duration || null, `video/${safeExt.replace('.', '')}`]
      );
      const movieId = movieRes.insertId;

      const importRes = await query(
        `INSERT INTO movie_imports (user_id, source_id, metadata_id, download_job_id, source_website, original_movie_url, movie_title, original_language, license_info, import_permission_status, imported_file_location, file_size)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'authorized', ?, ?)`,
        [
          userId,
          sourceId,
          metadataId || null,
          downloadJobId,
          meta.sourceWebsite,
          meta.originalMovieUrl,
          movieTitle,
          originalLanguage || meta.originalLanguage || 'en',
          licenseInfo || meta.licenseInfo || 'Authorized',
          `/uploads/movies/${storedFilename}`,
          downloadedBytes,
        ]
      );
      const importId = importRes.insertId;

      const libRes = await query(
        `INSERT INTO movie_library (user_id, project_id, movie_id, import_id, source_id, source_website, original_movie_url, title, original_language, license_info, import_permission_status, imported_file_location, poster_url, duration, folder_name, processing_status, progress)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'authorized', ?, ?, ?, ?, 'imported', 0)`,
        [
          userId,
          projectId,
          movieId,
          importId,
          sourceId,
          meta.sourceWebsite,
          meta.originalMovieUrl,
          movieTitle,
          originalLanguage || meta.originalLanguage || 'en',
          licenseInfo || meta.licenseInfo || 'Authorized',
          `/uploads/movies/${storedFilename}`,
          posterUrl || meta.posterUrl || null,
          meta.duration || null,
          folderName || 'General',
        ]
      );
      const libraryId = libRes.insertId;

      await query(
        `INSERT INTO source_attributions (source_id, library_id, metadata_id, source_website, original_movie_url, license_name, attribution_text)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          sourceId,
          libraryId,
          metadataId || null,
          meta.sourceWebsite,
          meta.originalMovieUrl,
          licenseInfo || meta.licenseInfo || 'Open License',
          meta.attributionText || `Imported from ${meta.sourceWebsite} (${meta.originalMovieUrl})`,
        ]
      );

      const rows = await query('SELECT * FROM movie_library WHERE id = ? LIMIT 1', [libraryId]);
      return rows[0];
    } catch (err) {
      deleteFile(destPath);
      await query(
        "UPDATE movie_download_jobs SET status = 'failed', error_message = ?, completed_at = NOW() WHERE id = ?",
        [err.message, downloadJobId]
      );
      throw err;
    }
  }
}

module.exports = new MovieImportService();
