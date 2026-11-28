'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Music,
  Search,
  Upload,
  Sparkles,
  Plus,
  ShieldCheck,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { UPLOAD_BASE_URL } from '../../../lib/api';
import { MUSIC_CATEGORIES } from '../../../lib/constants';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Spinner from '../../../components/ui/Spinner';
import Modal from '../../../components/ui/Modal';

export default function BackgroundMusicPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [commercialOnly, setCommercialOnly] = useState(false);
  const [noAttributionOnly, setNoAttributionOnly] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('cinematic');
  const [licenseType, setLicenseType] = useState('CC0');
  const [sourceName, setSourceName] = useState('Own / Royalty-Free');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadMusic = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/music', {
        params: {
          category: category !== 'all' ? category : undefined,
          search: search.trim() || undefined,
          commercialUse: commercialOnly ? 'true' : undefined,
          attributionRequired: noAttributionOnly ? 'false' : undefined,
        },
      });
      setItems(data.data || data.items || []);
    } catch {
      toast.error('មិនអាចទាញយកបណ្ណាល័យភ្លេងបានទេ');
    } finally {
      setLoading(false);
    }
  }, [category, search, commercialOnly, noAttributionOnly]);

  useEffect(() => {
    const t = setTimeout(loadMusic, 200);
    return () => clearTimeout(t);
  }, [loadMusic]);

  const handleAnalyzeMusic = async () => {
    if (!movieId) {
      toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
      return;
    }
    setAnalyzing(true);
    try {
      await api.post(`/music/analyze/${movieId}`);
      toast.success('AI បានជ្រើសរើសភ្លេងផ្ទៃក្រោយ & Ducking ដោយស្វ័យប្រវត្តិ!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចវិភាគភ្លេងបានទេ');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleInsertToTimeline = async (track) => {
    if (!movieId) {
      toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
      return;
    }
    try {
      await api.post(`/timeline/${movieId}/clips`, {
        movieId: Number(movieId),
        trackType: 'background_music',
        clipType: 'music',
        title: track.title,
        assetId: track.id,
        sourcePath: track.file_path,
        startTime: 0,
        endTime: track.duration || 60,
        volume: 0.3,
      });
      toast.success(`បានបន្ថែម "${track.title}" ទៅកាន់ Track 4 (Music)!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចបន្ថែមទៅ Timeline បានទេ');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !title.trim()) {
      toast.error('សូមបញ្ចូលចំណងជើង និងជ្រើសរើសឯកសារភ្លេង');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('category', uploadCategory);
      fd.append('licenseType', licenseType);
      fd.append('sourceName', sourceName);
      fd.append('file', file);
      await api.post('/music/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('ផ្ទុកឡើងភ្លេងផ្ទៃក្រោយជោគជ័យ!');
      setUploadOpen(false);
      setTitle('');
      setFile(null);
      await loadMusic();
    } catch (err) {
      toast.error(err.response?.data?.message || 'ការផ្ទុកឡើងបរាជ័យ');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/music/${id}`);
      toast.success('លុបភ្លេងជោគជ័យ');
      await loadMusic();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចលុបបានទេ');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
            <Music className="w-6 h-6 text-[#10b981]" />
            <span>ភ្លេងផ្ទៃក្រោយ (Background Music)</span>
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            បណ្ណាល័យភ្លេង 11 ប្រភេទ ជាមួយព័ត៌មានអាជ្ញាប័ណ្ណកម្មសិទ្ធិបញ្ញា និង AI Auto-Ducking
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            loading={analyzing}
            onClick={handleAnalyzeMusic}
          >
            <Sparkles className="w-4 h-4 text-[#10b981]" />
            <span>AI Auto-Select Music & Ducking</span>
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4" />
            <span>ផ្ទុកឡើងភ្លេង</span>
          </Button>
        </div>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {/* Filters */}
      <Card bodyClassName="p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#cbd5e1]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={commercialOnly}
                onChange={(e) => setCommercialOnly(e.target.checked)}
                className="accent-[#10b981]"
              />
              <span>ប្រើប្រាស់ពាណិជ្ជកម្មបាន (Commercial Use)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={noAttributionOnly}
                onChange={(e) => setNoAttributionOnly(e.target.checked)}
                className="accent-[#10b981]"
              />
              <span>មិនបាច់ដាក់ឈ្មោះម្ចាស់ (No Attribution Required)</span>
            </label>
          </div>
          <div className="w-full md:w-72">
            <Input
              icon={Search}
              placeholder="ស្វែងរកភ្លេង..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {MUSIC_CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                category === c.id
                  ? 'bg-[#10b981] text-slate-950 font-semibold'
                  : 'bg-[#0d1225] text-[#94a3b8] border border-[#1e2d4a] hover:text-[#f1f5f9]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Music List */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : items.length === 0 ? (
        <Card className="py-12 text-center">
          <Music className="w-12 h-12 text-[#10b981] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">មិនទាន់មានភ្លេងក្នុងប្រភេទនេះទេ។</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((track) => {
            const audioUrl = track.file_path
              ? track.file_path.startsWith('http')
                ? track.file_path
                : `${UPLOAD_BASE_URL}/${track.file_path.replace(/^\/?uploads\//, '')}`
              : null;

            return (
              <Card key={track.id} bodyClassName="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#f1f5f9]">
                      {track.title}
                    </h3>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      {track.category} • {track.mood || 'Cinematic'}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(track.id)}
                    className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Licensing / Copyright Badges */}
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <ShieldCheck className="w-3 h-3" />
                    {track.license_type || 'Royalty-Free'}
                  </span>
                  {track.commercial_use !== 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#3b82f6]/15 text-[#60a5fa] border border-[#3b82f6]/30">
                      Commercial OK
                    </span>
                  )}
                  {track.attribution_required ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      <AlertCircle className="w-3 h-3" />
                      Attribution Required
                    </span>
                  ) : null}
                </div>

                {audioUrl && (
                  <audio src={audioUrl} controls className="w-full h-9" />
                )}

                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => handleInsertToTimeline(track)}
                >
                  <Plus className="w-3.5 h-3.5 text-[#10b981]" />
                  <span>បន្ថែមទៅ Timeline (Track 4)</span>
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="ផ្ទុកឡើងភ្លេងផ្ទៃក្រោយ (Upload Music)"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <Input
            label="ឈ្មោះបទភ្លេង *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                ប្រភេទ
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
              >
                {MUSIC_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="ប្រភេទអាជ្ញាប័ណ្ណ (License)"
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value)}
              placeholder="CC0 / Royalty-Free"
            />
          </div>
          <Input
            label="ប្រភព (Source)"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
          />
          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
              ឯកសារភ្លេង (.mp3, .wav)
            </label>
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-[#94a3b8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#10b981] file:text-slate-950"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>
              បោះបង់
            </Button>
            <Button type="submit" loading={uploading}>
              ផ្ទុកឡើង
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
