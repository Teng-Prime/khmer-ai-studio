'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  FolderOpen,
  Search,
  Volume2,
  Music,
  Film,
  Image as ImageIcon,
  Megaphone,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Input from '../../../components/ui/Input';
import Spinner from '../../../components/ui/Spinner';

const TABS = [
  { id: 'all', label: 'ទាំងអស់', icon: FolderOpen },
  { id: 'sfx', label: 'Sound Effects', icon: Volume2 },
  { id: 'music', label: 'Background Music', icon: Music },
  { id: 'movies', label: 'ភាពយន្ត', icon: Film },
];

export default function MediaLibraryPage() {
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [sfx, setSfx] = useState([]);
  const [music, setMusic] = useState([]);
  const [libraryMovies, setLibraryMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const [sfxRes, musicRes, libRes] = await Promise.allSettled([
        api.get('/sfx'),
        api.get('/music'),
        api.get('/library'),
      ]);
      if (sfxRes.status === 'fulfilled') {
        setSfx(
          (sfxRes.value.data.data || sfxRes.value.data.items || []).map((i) => ({
            ...i,
            mediaType: 'sfx',
          }))
        );
      }
      if (musicRes.status === 'fulfilled') {
        setMusic(
          (musicRes.value.data.data || musicRes.value.data.items || []).map((i) => ({
            ...i,
            mediaType: 'music',
          }))
        );
      }
      if (libRes.status === 'fulfilled') {
        setLibraryMovies(
          (libRes.value.data.data?.items || libRes.value.data.data || []).map(
            (i) => ({
              ...i,
              mediaType: 'movies',
            })
          )
        );
      }
    } catch {
      toast.error('មិនអាចទាញយកបណ្ណាល័យមេឌៀបានទេ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  const combined = [
    ...(tab === 'all' || tab === 'sfx' ? sfx : []),
    ...(tab === 'all' || tab === 'music' ? music : []),
    ...(tab === 'all' || tab === 'movies' ? libraryMovies : []),
  ].filter(
    (item) =>
      !search.trim() ||
      (item.title || '').toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleDelete = async (item) => {
    try {
      if (item.mediaType === 'sfx') await api.delete(`/sfx/${item.id}`);
      else if (item.mediaType === 'music') await api.delete(`/music/${item.id}`);
      else if (item.mediaType === 'movies') await api.delete(`/library/${item.id}`);
      toast.success('លុបមេឌៀជោគជ័យ');
      await loadMedia();
    } catch {
      toast.error('មិនអាចលុបបានទេ');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <FolderOpen className="w-6 h-6 text-[#3b82f6]" />
          <span>បណ្ណាល័យមេឌៀ (Media Library)</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          គ្រប់គ្រងឯកសារ SFX, ភ្លេងផ្ទៃក្រោយ, និងភាពយន្តទាំងអស់នៅកន្លែងតែមួយ
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                  tab === t.id
                    ? 'bg-[#3b82f6] text-white shadow-glow'
                    : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="w-full md:w-72">
          <Input
            icon={Search}
            placeholder="ស្វែងរកមេឌៀ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : combined.length === 0 ? (
        <Card className="py-12 text-center">
          <ImageIcon className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">មិនមានឯកសារមេឌៀទេ។</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {combined.map((item) => (
            <Card
              key={`${item.mediaType}-${item.id}`}
              bodyClassName="p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex items-center justify-center shrink-0">
                  {item.mediaType === 'sfx' ? (
                    <Volume2 className="w-5 h-5 text-[#f59e0b]" />
                  ) : item.mediaType === 'music' ? (
                    <Music className="w-5 h-5 text-[#10b981]" />
                  ) : (
                    <Film className="w-5 h-5 text-[#3b82f6]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#f1f5f9] truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#94a3b8] uppercase">
                    {item.mediaType} • {item.category || item.original_language || 'media'}
                  </p>
                </div>
              </div>

              {!item.is_system && (
                <button
                  onClick={() => handleDelete(item)}
                  className="p-2 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
