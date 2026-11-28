'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Library,
  Search,
  Sparkles,
  Pause,
  Play,
  RotateCcw,
  XCircle,
  Trash2,
  Folder,
  HardDrive,
  ExternalLink,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL } from '../../../lib/api';
import { LIBRARY_STATUSES } from '../../../lib/constants';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Badge from '../../../components/ui/Badge';
import Progress from '../../../components/ui/Progress';
import Spinner from '../../../components/ui/Spinner';
import Modal from '../../../components/ui/Modal';

function formatBytes(bytes) {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

export default function MovieLibraryPage() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [storage, setStorage] = useState({ usedBytes: 0, totalItems: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('all');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [localFile, setLocalFile] = useState(null);
  const [localTitle, setLocalTitle] = useState('');
  const [localFolder, setLocalFolder] = useState('Local Videos');
  const [localLang, setLocalLang] = useState('auto');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [localFolderPath, setLocalFolderPath] = useState('~/Movies');
  const [localVideos, setLocalVideos] = useState([]);
  const [scanningFolder, setScanningFolder] = useState(false);
  const [previewVideo, setPreviewVideo] = useState(null);
  const [linkingPath, setLinkingPath] = useState(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [libRes, storRes] = await Promise.all([
        api.get('/library', {
          params: {
            search: search.trim() || undefined,
            folder: folderFilter !== 'all' ? folderFilter : undefined,
            language: languageFilter !== 'all' ? languageFilter : undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
          },
        }),
        api.get('/library/storage'),
      ]);
      const list = libRes.data.data?.items || libRes.data.data || libRes.data.items || [];
      setItems(Array.isArray(list) ? list : []);
      const uniqueFolders = Array.from(
        new Set(list.map((i) => i.folder_name).filter(Boolean))
      );
      setFolders(uniqueFolders);
      setStorage(storRes.data.data || storRes.data || { usedBytes: 0, totalItems: 0 });
    } catch {
      toast.error('Failed to load movie library');
    } finally {
      setLoading(false);
    }
  }, [search, folderFilter, languageFilter, statusFilter]);

  const handleScanLocalFolder = useCallback(async (overridePath) => {
    const target = typeof overridePath === 'string' ? overridePath : localFolderPath;
    setScanningFolder(true);
    try {
      const { data } = await api.post('/library/local-folder/scan', {
        folderPath: target,
      });
      setLocalVideos(data.data || []);
      if (data.folderPath) setLocalFolderPath(data.folderPath);
    } catch (err) {
      setLocalVideos([]);
      toast.error(err.response?.data?.message || 'Could not read local folder');
    } finally {
      setScanningFolder(false);
    }
  }, [localFolderPath]);

  const handleUseLocalVideo = async (video) => {
    setLinkingPath(video.path);
    try {
      const { data } = await api.post('/library/local-folder/use', {
        filePath: video.path,
        title: video.name.replace(/\.[^.]+$/, ''),
      });
      toast.success('Linked local video! Ready for Khmer dubbing.');
      await loadLibrary();
      if (data.projectId) {
        router.push(`/studio/projects/${data.projectId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to link local video');
    } finally {
      setLinkingPath(null);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadLibrary, 200);
    return () => clearTimeout(t);
  }, [loadLibrary]);

  const handleStartDubbing = async (id) => {
    setBusyId(id);
    try {
      const { data } = await api.post(`/library/${id}/start-khmer-dubbing`);
      toast.success('Started Khmer dubbing pipeline!');
      const projectId = data.data?.projectId || data.projectId;
      if (projectId) router.push(`/studio/projects/${projectId}`);
      else await loadLibrary();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start dubbing');
    } finally {
      setBusyId(null);
    }
  };

  const handlePipelineAction = async (id, action) => {
    setBusyId(id);
    try {
      await api.post(`/library/${id}/pipeline/${action}`);
      toast.success(`Action "${action}" succeeded`);
      await loadLibrary();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await api.delete(`/library/${id}`);
      toast.success('Movie removed from library');
      await loadLibrary();
    } catch {
      toast.error('Failed to delete movie');
    } finally {
      setBusyId(null);
    }
  };

  const handleLocalUpload = async (e) => {
    e.preventDefault();
    if (!localFile) {
      toast.error('Please select a video file (.mp4, .mkv, .mov, .webm)');
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append('movie', localFile);
      fd.append('title', localTitle.trim() || localFile.name.replace(/\.[^.]+$/, ''));
      fd.append('folderName', localFolder.trim() || 'Local Videos');
      fd.append('originalLanguage', localLang);

      await api.post('/library/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      toast.success('Local video imported to Movie Library!');
      setUploadOpen(false);
      setLocalFile(null);
      setLocalTitle('');
      setUploadProgress(0);
      await loadLibrary();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload local video');
    } finally {
      setUploading(false);
    }
  };

  const quotaBytes =
    storage.maxBytes || storage.quotaBytes || 20 * 1024 * 1024 * 1024;
  const totalCount = storage.totalMovies ?? storage.totalItems ?? items.length;
  const storagePercent = Math.min(
    100,
    Math.round(((storage.usedBytes || 0) / quotaBytes) * 100)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
            <Library className="w-6 h-6 text-[#3b82f6]" />
            <span>Movie Library</span>
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            Manage imported movies, folders, and Khmer dubbing pipeline progress
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4" />
            <span>Import from PC</span>
          </Button>
          <Link href="/studio/discovery">
            <Button variant="secondary" size="sm">
              Movie Discovery
            </Button>
          </Link>
          <Link href="/studio/import-url">
            <Button variant="secondary" size="sm">Import by URL</Button>
          </Link>
        </div>
      </div>

      {/* Local PC Folder Browser (No Upload / No File Copy Needed) */}
      <Card
        header={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#f1f5f9]">
              <Folder className="w-4 h-4 text-[#06b6d4]" />
              <span>Local PC Video Folder (Direct Access)</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['~/Movies', '~/Downloads', '~/Desktop'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setLocalFolderPath(preset);
                    handleScanLocalFolder(preset);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] bg-[#0d1225] border border-[#1e2d4a] text-[#94a3b8] hover:text-[#f1f5f9]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleScanLocalFolder();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="flex-1">
              <Input
                icon={Folder}
                placeholder="Enter local PC folder path (e.g. ~/Movies)"
                value={localFolderPath}
                onChange={(e) => setLocalFolderPath(e.target.value)}
              />
            </div>
            <Button type="submit" loading={scanningFolder}>
              <Search className="w-4 h-4" />
              <span>Scan Folder</span>
            </Button>
          </form>

          {localVideos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {localVideos.map((v) => (
                <div
                  key={v.path}
                  className="p-3.5 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#f1f5f9] truncate" title={v.name}>
                      {v.name}
                    </p>
                    <p className="text-xs text-[#94a3b8] mt-1">
                      {v.ext.toUpperCase()} • {formatBytes(v.size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPreviewVideo(v)}
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      loading={linkingPath === v.path}
                      onClick={() => handleUseLocalVideo(v)}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Use for Dubbing</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Storage Bar */}
      <Card bodyClassName="p-4">
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[#f1f5f9]">
            <HardDrive className="w-4 h-4 text-[#06b6d4]" />
            <span>Library Storage ({totalCount} movies)</span>
          </div>
          <span className="text-xs text-[#94a3b8]">
            {formatBytes(storage.usedBytes)} / {formatBytes(quotaBytes)}
          </span>
        </div>
        <Progress value={storagePercent} showPercent={false} />
      </Card>

      {/* Filters */}
      <Card bodyClassName="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            icon={Search}
            placeholder="Search library..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm outline-none"
          >
            <option value="all">Folder: All</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm outline-none"
          >
            <option value="all">Language: All</option>
            <option value="en">English</option>
            <option value="zh">Chinese</option>
            <option value="ko">Korean</option>
            <option value="ja">Japanese</option>
            <option value="th">Thai</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm outline-none"
          >
            {LIBRARY_STATUSES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Library Items */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : items.length === 0 ? (
        <Card className="py-14 text-center">
          <Library className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8] mb-4">
            No movies in your library yet.
          </p>
          <Link href="/studio/discovery">
            <Button>Discover & Import Movies</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <Card key={item.id} bodyClassName="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#f1f5f9] truncate">
                    {item.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8] mt-1">
                    <span>{item.source_website || item.source || 'direct'}</span>
                    <span>•</span>
                    <span>{item.original_language || 'auto'}</span>
                    {item.folder_name && (
                      <span className="inline-flex items-center gap-1 text-[#06b6d4]">
                        <Folder className="w-3 h-3" />
                        {item.folder_name}
                      </span>
                    )}
                  </div>
                </div>
                <Badge
                  status={
                    item.processing_status === 'completed'
                      ? 'completed'
                      : item.processing_status === 'failed'
                      ? 'error'
                      : item.processing_status === 'imported'
                      ? 'uploaded'
                      : 'processing'
                  }
                  label={item.processing_status || 'imported'}
                />
              </div>

              {typeof item.progress === 'number' && (
                <Progress value={item.progress} />
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(!item.project_id || item.processing_status === 'imported') && (
                  <Button
                    size="sm"
                    className="flex-1"
                    loading={busyId === item.id}
                    onClick={() => handleStartDubbing(item.id)}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Start Khmer Dubbing</span>
                  </Button>
                )}

                {item.project_id && (
                  <Link href={`/studio/projects/${item.project_id}`} className="flex-1">
                    <Button size="sm" variant="secondary" className="w-full">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Resume Project</span>
                    </Button>
                  </Link>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  title="Pause"
                  onClick={() => handlePipelineAction(item.id, 'pause')}
                >
                  <Pause className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title="Resume"
                  onClick={() => handlePipelineAction(item.id, 'resume')}
                >
                  <Play className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title="Retry"
                  onClick={() => handlePipelineAction(item.id, 'retry')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title="Cancel"
                  onClick={() => handlePipelineAction(item.id, 'cancel')}
                >
                  <XCircle className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  title="Delete"
                  loading={busyId === item.id}
                  onClick={() => handleDelete(item.id)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Import Local PC Video Modal */}
      <Modal
        isOpen={uploadOpen}
        onClose={() => !uploading && setUploadOpen(false)}
        title="Import Video from PC"
      >
        <form onSubmit={handleLocalUpload} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1.5">
              Select Video File (MP4, MKV, MOV, WEBM)
            </label>
            <input
              type="file"
              accept=".mp4,.mkv,.mov,.webm,video/mp4,video/x-matroska,video/quicktime,video/webm"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setLocalFile(f);
                if (f && !localTitle) {
                  setLocalTitle(f.name.replace(/\.[^.]+$/, ''));
                }
              }}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-[#3b82f6]/20 file:text-[#60a5fa] file:text-xs file:font-medium"
            />
            {localFile && (
              <p className="text-xs text-[#06b6d4] mt-1.5">
                {localFile.name} ({formatBytes(localFile.size)})
              </p>
            )}
          </div>

          <Input
            label="Movie Title"
            placeholder="Enter movie title"
            value={localTitle}
            onChange={(e) => setLocalTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Folder"
              placeholder="Local Videos"
              value={localFolder}
              onChange={(e) => setLocalFolder(e.target.value)}
            />
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Original Language
              </label>
              <select
                value={localLang}
                onChange={(e) => setLocalLang(e.target.value)}
                className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm outline-none"
              >
                <option value="auto">Auto-Detect</option>
                <option value="en">English</option>
                <option value="zh">Chinese</option>
                <option value="ko">Korean</option>
                <option value="ja">Japanese</option>
                <option value="th">Thai</option>
              </select>
            </div>
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#94a3b8]">
                <span>Uploading to Movie Library...</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={() => setUploadOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={uploading}>
              <Upload className="w-4 h-4" />
              <span>Import Video</span>
            </Button>
          </div>
        </form>
      </Modal>
      {/* Local Video Preview Modal */}
      <Modal
        isOpen={Boolean(previewVideo)}
        onClose={() => setPreviewVideo(null)}
        title={previewVideo?.name || 'Video Preview'}
        maxWidth="max-w-3xl"
      >
        {previewVideo && (
          <div className="space-y-3">
            <video
              controls
              autoPlay
              className="w-full rounded-xl bg-black max-h-[65vh]"
              src={`${API_BASE_URL}/library/local-stream?path=${encodeURIComponent(
                previewVideo.path
              )}`}
            />
            <p className="text-xs text-[#94a3b8] truncate">{previewVideo.path}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
