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
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import { LIBRARY_STATUSES } from '../../../lib/constants';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Badge from '../../../components/ui/Badge';
import Progress from '../../../components/ui/Progress';
import Spinner from '../../../components/ui/Spinner';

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
      toast.error('មិនអាចទាញយកបណ្ណាល័យភាពយន្តបានទេ');
    } finally {
      setLoading(false);
    }
  }, [search, folderFilter, languageFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadLibrary, 200);
    return () => clearTimeout(t);
  }, [loadLibrary]);

  const handleStartDubbing = async (id) => {
    setBusyId(id);
    try {
      const { data } = await api.post(`/library/${id}/start-khmer-dubbing`);
      toast.success('បានចាប់ផ្តើមបកប្រែជាភាសាខ្មែរ!');
      const projectId = data.data?.projectId || data.projectId;
      if (projectId) router.push(`/studio/projects/${projectId}`);
      else await loadLibrary();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចចាប់ផ្តើមបកប្រែបានទេ');
    } finally {
      setBusyId(null);
    }
  };

  const handlePipelineAction = async (id, action) => {
    setBusyId(id);
    try {
      await api.post(`/library/${id}/pipeline/${action}`);
      toast.success(`សកម្មភាព "${action}" ជោគជ័យ`);
      await loadLibrary();
    } catch (err) {
      toast.error(err.response?.data?.message || 'សកម្មភាពបរាជ័យ');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await api.delete(`/library/${id}`);
      toast.success('លុបភាពយន្តចេញពីបណ្ណាល័យជោគជ័យ');
      await loadLibrary();
    } catch {
      toast.error('មិនអាចលុបបានទេ');
    } finally {
      setBusyId(null);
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
            <span>បណ្ណាល័យភាពយន្ត (Movie Library)</span>
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            គ្រប់គ្រងភាពយន្តដែលបាននាំចូល ថតឯកសារ និងដំណើរការបកប្រែខ្មែរ
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/studio/discovery">
            <Button variant="secondary" size="sm">
              ស្វែងរកភាពយន្ត
            </Button>
          </Link>
          <Link href="/studio/import-url">
            <Button size="sm">នាំចូលតាម URL</Button>
          </Link>
        </div>
      </div>

      {/* Storage Bar */}
      <Card bodyClassName="p-4">
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[#f1f5f9]">
            <HardDrive className="w-4 h-4 text-[#06b6d4]" />
            <span>ទំហំផ្ទុកបណ្ណាល័យ ({totalCount} ភាពយន្ត)</span>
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
            placeholder="ស្វែងរកក្នុងបណ្ណាល័យ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm outline-none"
          >
            <option value="all">ថតឯកសារ៖ ទាំងអស់</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                📁 {f}
              </option>
            ))}
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2.5 text-sm outline-none"
          >
            <option value="all">ភាសាដើម៖ ទាំងអស់</option>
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
            មិនទាន់មានភាពយន្តក្នុងបណ្ណាល័យទេ។
          </p>
          <Link href="/studio/discovery">
            <Button>ស្វែងរក និងនាំចូលភាពយន្ត</Button>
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
                    <span>ចាប់ផ្ដើមបកប្រែជាភាសាខ្មែរ</span>
                  </Button>
                )}

                {item.project_id && (
                  <Link href={`/studio/projects/${item.project_id}`} className="flex-1">
                    <Button size="sm" variant="secondary" className="w-full">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>បន្តគម្រោង</span>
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
                  title="លុប"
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
    </div>
  );
}
