'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Radar,
  Link2,
  Play,
  Pause,
  RotateCcw,
  XCircle,
  Trash2,
  Download,
  Cookie,
  Globe,
  Clock,
  Film,
  ShieldAlert,
  CopyCheck,
  ExternalLink,
  Terminal,
  HardDrive,
  Activity,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL } from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Badge from '../../../components/ui/Badge';
import Progress from '../../../components/ui/Progress';
import Modal from '../../../components/ui/Modal';
import Spinner from '../../../components/ui/Spinner';
import StatsCard from '../../../components/dashboard/StatsCard';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function formatSpeed(bps) {
  if (!bps) return '0 KB/s';
  if (bps >= 1024 * 1024) return `${(bps / (1024 * 1024)).toFixed(2)} MB/s`;
  return `${Math.round(bps / 1024)} KB/s`;
}

function formatEta(sec) {
  if (!sec || sec <= 0) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function VideoScraperPage() {
  const [url, setUrl] = useState('');
  const [useBrowser, setUseBrowser] = useState(true);
  const [followPagination, setFollowPagination] = useState(false);
  const [maxPages, setMaxPages] = useState(3);
  const [dragOverUrl, setDragOverUrl] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [liveLogs, setLiveLogs] = useState([]);
  const [detectedVideos, setDetectedVideos] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [downloadStats, setDownloadStats] = useState({
    totalDownloads: 0,
    completedCount: 0,
    activeCount: 0,
    totalBytes: 0,
  });

  const [extractions, setExtractions] = useState([]);
  const [adapters, setAdapters] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeTab, setActiveTab] = useState('queue'); // queue | history | adapters
  const [expandedExtractionId, setExpandedExtractionId] = useState(null);

  // Per-video download form overrides
  const [videoOptions, setVideoOptions] = useState({});
  const [previewVideo, setPreviewVideo] = useState(null);

  // Session / Cookies modal
  const [sessionOpen, setSessionOpen] = useState(false);
  const [sessDomain, setSessDomain] = useState('');
  const [sessLabel, setSessLabel] = useState('');
  const [sessCookies, setSessCookies] = useState('');
  const [sessHeaders, setSessHeaders] = useState('');
  const [savingSession, setSavingSession] = useState(false);

  const wsRef = useRef(null);

  const loadDownloads = useCallback(async () => {
    try {
      const { data } = await api.get('/scraper/downloads');
      const payload = data.data || data;
      setDownloads(payload.downloads || payload.items || (Array.isArray(payload) ? payload : []));
      if (payload.stats) setDownloadStats(payload.stats);
      else if (data.stats) setDownloadStats(data.stats);
    } catch {
      // ignore initial empty
    }
  }, []);

  const loadExtractions = useCallback(async () => {
    try {
      const { data } = await api.get('/scraper/extractions');
      const list = data.data || data.extractions || [];
      setExtractions(Array.isArray(list) ? list : []);
    } catch {
      // ignore
    }
  }, []);

  const loadAdaptersAndSessions = useCallback(async () => {
    try {
      const [adRes, seRes] = await Promise.allSettled([
        api.get('/scraper/adapters'),
        api.get('/scraper/sessions'),
      ]);
      if (adRes.status === 'fulfilled') {
        setAdapters(adRes.value.data.data || adRes.value.data.adapters || []);
      }
      if (seRes.status === 'fulfilled') {
        setSessions(seRes.value.data.data || seRes.value.data.sessions || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadDownloads();
    loadExtractions();
    loadAdaptersAndSessions();
  }, [loadDownloads, loadExtractions, loadAdaptersAndSessions]);

  // WebSocket connection for live scan logs & download progress
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const baseOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
    const wsUrl = baseOrigin.replace(/^http/, 'ws') + '/ws/scraper';

    let ws;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'scan_log' && msg.payload) {
            setLiveLogs((prev) => [
              ...prev.slice(-80),
              typeof msg.payload === 'string'
                ? msg.payload
                : msg.payload.message || JSON.stringify(msg.payload),
            ]);
          } else if (msg.type === 'scan_complete' && msg.payload) {
            setScanning(false);
            if (Array.isArray(msg.payload.videos)) {
              setDetectedVideos(msg.payload.videos);
            }
            loadExtractions();
          } else if (msg.type === 'download_progress' && msg.payload) {
            const p = msg.payload;
            setDownloads((prev) => {
              const exists = prev.some((d) => d.id === p.id);
              if (!exists) return prev;
              return prev.map((d) => (d.id === p.id ? { ...d, ...p } : d));
            });
            if (p.status === 'completed' || p.status === 'failed') {
              loadDownloads();
            }
          }
        } catch {
          // ignore malformed ws message
        }
      };
    } catch {
      // ignore ws connection failure
    }

    return () => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.close();
    };
  }, [loadDownloads, loadExtractions]);

  const handleScan = async (e) => {
    e?.preventDefault();
    if (!url.trim()) {
      toast.error('Please enter a website URL to scan');
      return;
    }
    setScanning(true);
    setLiveLogs([`[Start] Scanning ${url.trim()}...`]);
    try {
      const { data } = await api.post('/scraper/extract', {
        url: url.trim(),
        useBrowser,
        followPagination,
        maxPages,
      });
      const payload = data.data || data;
      const vids = payload.videos || [];
      setDetectedVideos(vids);
      if (Array.isArray(payload.logs)) {
        setLiveLogs(payload.logs.map((l) => (typeof l === 'string' ? l : l.message || JSON.stringify(l))));
      }
      toast.success(`Detected ${vids.length} video(s)!`);
      await loadExtractions();
    } catch (err) {
      const msg = err.response?.data?.message || 'Website scan failed';
      setLiveLogs((prev) => [...prev, `[Error] ${msg}`]);
      toast.error(msg);
    } finally {
      setScanning(false);
    }
  };

  const handleUrlDrop = (e) => {
    e.preventDefault();
    setDragOverUrl(false);
    const droppedText = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (droppedText) {
      setUrl(droppedText.trim());
      toast.success('URL dropped!');
    }
  };

  const getVideoOpt = (video) => {
    const existing = videoOptions[video.id] || {};
    const qualities = Array.isArray(video.qualities) ? video.qualities : [];
    return {
      quality: existing.quality ?? (qualities[0]?.quality || video.quality || '720p'),
      folderName: existing.folderName ?? 'Scraped',
      filename:
        existing.filename ??
        `${(video.title || `video-${video.id}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.mp4`,
    };
  };

  const updateVideoOpt = (videoId, field, value) => {
    setVideoOptions((prev) => ({
      ...prev,
      [videoId]: { ...(prev[videoId] || {}), [field]: value },
    }));
  };

  const handleQueueDownload = async (video) => {
    const opt = getVideoOpt(video);
    try {
      await api.post('/scraper/downloads', {
        videoId: video.id,
        quality: opt.quality,
        folderName: opt.folderName,
        filename: opt.filename,
      });
      toast.success(`Queued "${video.title}" for download!`);
      setActiveTab('queue');
      await loadDownloads();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to queue download');
    }
  };

  const handleDownloadAction = async (id, action) => {
    try {
      await api.post(`/scraper/downloads/${id}/${action}`);
      toast.success(`Action ${action} succeeded`);
      await loadDownloads();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const handleDeleteDownload = async (id) => {
    try {
      await api.delete(`/scraper/downloads/${id}`);
      toast.success('Download removed');
      await loadDownloads();
    } catch {
      toast.error('Failed to remove download');
    }
  };

  const handleOpenFile = (id) => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : '';
    const fileUrl = `${API_BASE_URL}/scraper/downloads/${id}/file${
      token ? `?token=${encodeURIComponent(token)}` : ''
    }`;
    window.open(fileUrl, '_blank');
  };

  const handleSaveSession = async (e) => {
    e.preventDefault();
    if (!sessDomain.trim() || !sessCookies.trim()) {
      toast.error('Please enter Domain and Cookies');
      return;
    }
    setSavingSession(true);
    try {
      let parsedHeaders = undefined;
      if (sessHeaders.trim()) {
        try {
          parsedHeaders = JSON.parse(sessHeaders);
        } catch {
          return toast.error('Headers must be valid JSON');
        }
      }
      await api.post('/scraper/sessions', {
        domain: sessDomain.trim(),
        label: sessLabel.trim() || sessDomain.trim(),
        cookies: sessCookies.trim(),
        headers: parsedHeaders,
      });
      toast.success('Session / Cookies encrypted & saved!');
      setSessionOpen(false);
      setSessDomain('');
      setSessLabel('');
      setSessCookies('');
      setSessHeaders('');
      await loadAdaptersAndSessions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save session');
    } finally {
      setSavingSession(false);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await api.delete(`/scraper/sessions/${id}`);
      toast.success('Session deleted');
      await loadAdaptersAndSessions();
    } catch {
      toast.error('Failed to delete session');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
            <Radar className="w-6 h-6 text-[#06b6d4]" />
            <span>Video Scraper & Downloader</span>
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            Scan websites for MP4/WEBM/MOV/HLS videos and manage multi-threaded downloads
          </p>
        </div>

        <Button variant="secondary" onClick={() => setSessionOpen(true)}>
          <Cookie className="w-4 h-4 text-[#f59e0b]" />
          <span>Connect Session / Cookies ({sessions.length})</span>
        </Button>
      </div>

      {/* Stats Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatsCard
          title="Total Scanned"
          value={extractions.length}
          subtitle="Website extractions"
          icon={Globe}
          accent="blue"
        />
        <StatsCard
          title="Videos Detected"
          value={detectedVideos.length}
          subtitle="In current scan"
          icon={Film}
          accent="purple"
        />
        <StatsCard
          title="Active Downloads"
          value={downloadStats.activeCount || 0}
          subtitle={`Completed: ${downloadStats.completedCount || 0}`}
          icon={Activity}
          accent="cyan"
        />
        <StatsCard
          title="Total Downloaded Size"
          value={formatBytes(downloadStats.totalBytes)}
          subtitle={`${downloadStats.totalDownloads || downloads.length} files`}
          icon={HardDrive}
          accent="green"
        />
      </div>

      {/* Drag-and-Drop URL Scanner Card */}
      <Card
        header={
          <div className="flex items-center justify-between w-full">
            <span className="text-sm font-semibold text-[#f1f5f9]">
              Website URL Scanner (Paste or Drag & Drop URL)
            </span>
            {scanning && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#06b6d4]">
                <Spinner size="sm" />
                Scanning...
              </span>
            )}
          </div>
        }
      >
        <form
          onSubmit={handleScan}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverUrl(true);
          }}
          onDragLeave={() => setDragOverUrl(false)}
          onDrop={handleUrlDrop}
          className={`space-y-4 rounded-xl p-1 transition-all ${
            dragOverUrl ? 'ring-2 ring-[#06b6d4] bg-[#06b6d4]/5' : ''
          }`}
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                icon={Link2}
                placeholder="Paste or drag & drop website URL here (https://...)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </div>
            <Button type="submit" loading={scanning}>
              <Radar className="w-4 h-4" />
              <span>Scan Website</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#cbd5e1]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useBrowser}
                onChange={(e) => setUseBrowser(e.target.checked)}
                className="accent-[#3b82f6]"
              />
              <span>Browser Extraction (Playwright)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={followPagination}
                onChange={(e) => setFollowPagination(e.target.checked)}
                className="accent-[#06b6d4]"
              />
              <span>Follow Pagination</span>
            </label>

            {followPagination && (
              <div className="inline-flex items-center gap-2">
                <span className="text-[#94a3b8]">Max Pages:</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxPages}
                  onChange={(e) => setMaxPages(Number(e.target.value))}
                  className="w-14 rounded-lg bg-[#0d1225] border border-[#1e2d4a] px-2 py-1 text-xs text-[#f1f5f9]"
                />
              </div>
            )}
          </div>
        </form>

        {/* Live WebSocket Logs */}
        {liveLogs.length > 0 && (
          <div className="mt-4 rounded-xl bg-[#070a14] border border-[#1e2d4a] p-3 max-h-40 overflow-y-auto font-mono text-[11px] space-y-1">
            <div className="flex items-center gap-1.5 text-[#06b6d4] mb-1">
              <Terminal className="w-3.5 h-3.5" />
              <span>Live Extraction Logs</span>
            </div>
            {liveLogs.map((log, i) => (
              <div key={i} className="text-[#94a3b8]">
                {log}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Detected Videos Grid */}
      {detectedVideos.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-[#f1f5f9]">
            Detected Videos ({detectedVideos.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {detectedVideos.map((v) => {
              const opt = getVideoOpt(v);
              const qualities = Array.isArray(v.qualities) ? v.qualities : [];
              const blocked = Boolean(v.is_drm) || v.is_downloadable === false;

              return (
                <Card key={v.id || v.source_url} bodyClassName="p-4 space-y-3">
                  <div className="relative h-36 rounded-xl bg-[#0d1225] border border-[#1e2d4a] overflow-hidden flex items-center justify-center">
                    {v.thumbnail_url ? (
                      <img
                        src={v.thumbnail_url}
                        alt={v.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film className="w-10 h-10 text-[#334155]" />
                    )}
                    <div className="absolute top-2 left-2 flex gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold uppercase text-[#06b6d4]">
                        {v.format || 'mp4'}
                      </span>
                      {v.quality && (
                        <span className="px-2 py-0.5 rounded bg-black/75 text-[10px] text-white">
                          {v.quality}
                        </span>
                      )}
                    </div>
                    {!blocked && v.source_url && (
                      <button
                        onClick={() => setPreviewVideo(v)}
                        className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 hover:bg-[#3b82f6] text-[11px] text-white inline-flex items-center gap-1 transition-colors"
                      >
                        <Play className="w-3 h-3" />
                        Preview
                      </button>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-[#f1f5f9] line-clamp-1">
                      {v.title || 'Untitled Video'}
                    </h3>
                    <p className="text-xs text-[#94a3b8] line-clamp-1 mt-0.5">
                      {v.file_size ? formatBytes(v.file_size) : 'Unknown size'}
                      {v.duration ? ` • ${Math.round(v.duration)}s` : ''}
                    </p>
                  </div>

                  {/* Status / DRM / Duplicate badges */}
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {v.is_drm && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
                        <ShieldAlert className="w-3 h-3" />
                        DRM Protected (Cannot Download)
                      </span>
                    )}
                    {v.is_duplicate && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <CopyCheck className="w-3 h-3" />
                        Duplicate
                      </span>
                    )}
                    {v.status_note && (
                      <span className="px-2 py-0.5 rounded-full bg-white/5 text-[#94a3b8]">
                        {v.status_note}
                      </span>
                    )}
                  </div>

                  {!blocked && (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={opt.quality}
                          onChange={(e) =>
                            updateVideoOpt(v.id, 'quality', e.target.value)
                          }
                          className="rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-2.5 py-1.5 text-xs outline-none"
                        >
                          {qualities.length > 0 ? (
                            qualities.map((q, idx) => (
                              <option key={idx} value={q.quality || q}>
                                {q.quality || q}
                              </option>
                            ))
                          ) : (
                            <>
                              <option value="360p">360p</option>
                              <option value="480p">480p</option>
                              <option value="720p">720p</option>
                              <option value="1080p">1080p</option>
                              <option value="2k">2K</option>
                              <option value="4k">4K</option>
                            </>
                          )}
                        </select>
                        <input
                          type="text"
                          value={opt.folderName}
                          onChange={(e) =>
                            updateVideoOpt(v.id, 'folderName', e.target.value)
                          }
                          placeholder="Folder"
                          className="rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={opt.filename}
                        onChange={(e) =>
                          updateVideoOpt(v.id, 'filename', e.target.value)
                        }
                        placeholder="Filename"
                        className="w-full rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-2.5 py-1.5 text-xs outline-none"
                      />
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => handleQueueDownload(v)}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs: Queue / History / Adapters */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'queue', label: `Download Queue (${downloads.length})`, icon: Download },
          { id: 'history', label: `Extraction History (${extractions.length})`, icon: Clock },
          { id: 'adapters', label: `Website Adapters (${adapters.length})`, icon: Globe },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all ${
                activeTab === t.id
                  ? 'bg-gradient-to-r from-[#3b82f6] to-[#06b6d4] text-white shadow-glow'
                  : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'queue' && (
        <Card>
          {downloads.length === 0 ? (
            <p className="text-sm text-[#94a3b8] py-8 text-center">
              No downloads in queue yet
            </p>
          ) : (
            <div className="space-y-3">
              {downloads.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-xl bg-[#0d1225] border border-[#1e2d4a] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#f1f5f9]">
                        {d.filename || d.title || `Download #${d.id}`}
                      </p>
                      <p className="text-xs text-[#94a3b8]">
                        Folder: {d.folder_name || 'Scraped'} • {d.quality || 'auto'} •{' '}
                        {formatSpeed(d.speed_bps)} • ETA: {formatEta(d.eta_seconds)}
                      </p>
                    </div>
                    <Badge
                      status={
                        d.status === 'completed'
                          ? 'completed'
                          : d.status === 'failed' || d.status === 'cancelled'
                          ? 'error'
                          : d.status === 'paused'
                          ? 'draft'
                          : 'processing'
                      }
                      label={d.status}
                    />
                  </div>

                  <Progress value={d.progress || 0} />

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {d.status === 'downloading' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleDownloadAction(d.id, 'pause')}
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </Button>
                    )}
                    {d.status === 'paused' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleDownloadAction(d.id, 'resume')}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </Button>
                    )}
                    {(d.status === 'failed' || d.status === 'cancelled') && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleDownloadAction(d.id, 'retry')}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retry</span>
                      </Button>
                    )}
                    {['queued', 'downloading', 'converting', 'paused'].includes(d.status) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDownloadAction(d.id, 'cancel')}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </Button>
                    )}
                    {d.status === 'completed' && (
                      <Button
                        size="sm"
                        onClick={() => handleOpenFile(d.id)}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open File</span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDeleteDownload(d.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'history' && (
        <Card>
          {extractions.length === 0 ? (
            <p className="text-sm text-[#94a3b8] py-8 text-center">
              No scan history yet
            </p>
          ) : (
            <div className="space-y-3">
              {extractions.map((ex) => {
                const expanded = expandedExtractionId === ex.id;
                const logs = Array.isArray(ex.logs) ? ex.logs : [];
                return (
                  <div
                    key={ex.id}
                    className="p-4 rounded-xl bg-[#0d1225] border border-[#1e2d4a] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#f1f5f9] truncate">
                          {ex.target_url}
                        </p>
                        <p className="text-xs text-[#94a3b8]">
                          Adapter: {ex.adapter_name || 'generic'} • Detected {ex.detected_count || 0} video(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          status={
                            ex.status === 'completed'
                              ? 'completed'
                              : ex.status === 'failed' || ex.status === 'blocked'
                              ? 'error'
                              : 'processing'
                          }
                          label={ex.status}
                        />
                        <button
                          onClick={() =>
                            setExpandedExtractionId(expanded ? null : ex.id)
                          }
                          className="p-1.5 rounded-lg text-[#94a3b8] hover:text-white"
                        >
                          {expanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {expanded && logs.length > 0 && (
                      <div className="rounded-lg bg-[#070a14] p-3 font-mono text-[11px] text-[#94a3b8] space-y-1">
                        {logs.map((l, idx) => (
                          <div key={idx}>
                            {typeof l === 'string' ? l : l.message || JSON.stringify(l)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'adapters' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {adapters.map((a) => (
            <Card key={a.id || a.name} bodyClassName="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f1f5f9]">
                  {a.display_name || a.name}
                </h3>
                <Badge status={a.is_enabled ? 'completed' : 'draft'} label={a.is_enabled ? 'Active' : 'Disabled'} />
              </div>
              <p className="text-xs text-[#94a3b8]">
                Domains: {Array.isArray(a.domains) ? a.domains.join(', ') : '*'}
              </p>
              <p className="text-[11px] text-[#06b6d4]">
                Methods: {Array.isArray(a.detection_methods) ? a.detection_methods.join(', ') : 'HTML/Network'}
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* Video Preview Modal */}
      <Modal
        isOpen={Boolean(previewVideo)}
        onClose={() => setPreviewVideo(null)}
        title={previewVideo?.title || 'Video Preview'}
        maxWidth="max-w-2xl"
      >
        {previewVideo && (
          <div className="space-y-3">
            <video
              src={previewVideo.source_url}
              controls
              autoPlay
              className="w-full rounded-xl bg-black max-h-[420px]"
            />
            <p className="text-xs text-[#94a3b8] break-all">
              {previewVideo.source_url}
            </p>
          </div>
        )}
      </Modal>

      {/* Connect Session / Cookies Modal */}
      <Modal
        isOpen={sessionOpen}
        onClose={() => setSessionOpen(false)}
        title="Connect Session / Cookies (Encrypted)"
      >
        <div className="space-y-4">
          {sessions.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#94a3b8]">
                Saved Sessions (Cookies never displayed):
              </p>
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex items-center justify-between text-xs"
                >
                  <span>
                    {s.label || s.domain} ({s.domain})
                  </span>
                  <button
                    onClick={() => handleDeleteSession(s.id)}
                    className="text-[#ef4444] hover:underline"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSaveSession} className="space-y-3">
            <Input
              label="Domain *"
              placeholder="example.com"
              value={sessDomain}
              onChange={(e) => setSessDomain(e.target.value)}
              required
            />
            <Input
              label="Label"
              placeholder="My Account"
              value={sessLabel}
              onChange={(e) => setSessLabel(e.target.value)}
            />
            <div>
              <label className="block text-xs font-medium text-[#cbd5e1] mb-1">
                Cookies String *
              </label>
              <textarea
                rows={3}
                value={sessCookies}
                onChange={(e) => setSessCookies(e.target.value)}
                placeholder="session_id=abc123; token=xyz"
                className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] p-3 text-xs outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#cbd5e1] mb-1">
                Custom Headers (Optional JSON)
              </label>
              <textarea
                rows={2}
                value={sessHeaders}
                onChange={(e) => setSessHeaders(e.target.value)}
                placeholder='{"Referer": "https://example.com"}'
                className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] p-3 text-xs outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setSessionOpen(false)}>
                Close
              </Button>
              <Button type="submit" loading={savingSession}>
                Save Session
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
