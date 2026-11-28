'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Volume2,
  Search,
  Upload,
  Sparkles,
  Plus,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { UPLOAD_BASE_URL } from '../../../lib/api';
import { SFX_CATEGORIES } from '../../../lib/constants';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Spinner from '../../../components/ui/Spinner';
import Modal from '../../../components/ui/Modal';

export default function SoundEffectsPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  // Upload Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('action_fighting');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadSfx = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/sfx', {
        params: {
          category: category !== 'all' ? category : undefined,
          search: search.trim() || undefined,
        },
      });
      setItems(data.data || data.items || []);
    } catch {
      toast.error('Failed to load SFX library');
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    const t = setTimeout(loadSfx, 200);
    return () => clearTimeout(t);
  }, [loadSfx]);

  const handleAnalyzeInsert = async () => {
    if (!movieId) {
      toast.error('Please select a movie first');
      return;
    }
    setAnalyzing(true);
    try {
      await api.post(`/sfx/analyze/${movieId}`);
      toast.success('AI analyzed scenes and inserted sound effects!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to analyze SFX');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleInsertToTimeline = async (sfx) => {
    if (!movieId) {
      toast.error('Please select a movie first');
      return;
    }
    try {
      await api.post(`/timeline/${movieId}/clips`, {
        movieId: Number(movieId),
        trackType: 'sound_effects',
        clipType: 'sfx',
        title: sfx.title,
        assetId: sfx.id,
        sourcePath: sfx.file_path,
        startTime: 0,
        endTime: sfx.duration || 3,
      });
      toast.success(`Added "${sfx.title}" to Track 5 (SFX)!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add to timeline');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !title.trim()) {
      toast.error('Please enter a title and select an audio file');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('category', uploadCategory);
      fd.append('file', file);
      await api.post('/sfx/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('SFX uploaded successfully!');
      setUploadOpen(false);
      setTitle('');
      setFile(null);
      await loadSfx();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/sfx/${id}`);
      toast.success('SFX deleted');
      await loadSfx();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete SFX');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
            <Volume2 className="w-6 h-6 text-[#f59e0b]" />
            <span>Sound Effects</span>
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            Browse 10 SFX categories and run AI Auto-Analyze & Insert into your movie timeline
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            loading={analyzing}
            onClick={handleAnalyzeInsert}
          >
            <Sparkles className="w-4 h-4 text-[#f59e0b]" />
            <span>AI Auto-Analyze & Insert SFX</span>
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4" />
            <span>Upload SFX</span>
          </Button>
        </div>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {SFX_CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                category === c.id
                  ? 'bg-[#f59e0b] text-slate-950 font-semibold'
                  : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a] hover:text-[#f1f5f9]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="w-full md:w-72">
          <Input
            icon={Search}
            placeholder="Search SFX..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* SFX Grid */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : items.length === 0 ? (
        <Card className="py-12 text-center">
          <Volume2 className="w-12 h-12 text-[#f59e0b] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            No sound effects found in this category.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((sfx) => {
            const audioUrl = sfx.file_path
              ? sfx.file_path.startsWith('http')
                ? sfx.file_path
                : `${UPLOAD_BASE_URL}/${sfx.file_path.replace(/^\/?uploads\//, '')}`
              : null;

            return (
              <Card key={sfx.id} bodyClassName="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#f1f5f9]">
                      {sfx.title}
                    </h3>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      {sfx.category} • {sfx.duration ? `${sfx.duration}s` : 'SFX'}
                    </p>
                  </div>
                  {!sfx.is_system && (
                    <button
                      onClick={() => handleDelete(sfx.id)}
                      className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {audioUrl && (
                  <audio src={audioUrl} controls className="w-full h-9" />
                )}

                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => handleInsertToTimeline(sfx)}
                >
                  <Plus className="w-3.5 h-3.5 text-[#f59e0b]" />
                  <span>Insert to Timeline (Track 5)</span>
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Custom SFX"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <Input
            label="SFX Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Big Explosion"
            required
          />
          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
              Category
            </label>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
            >
              {SFX_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
              Audio File (.mp3, .wav, .ogg)
            </label>
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-[#94a3b8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#3b82f6] file:text-white"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={uploading}>
              Upload
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
