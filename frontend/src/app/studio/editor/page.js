'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Scissors,
  Sparkles,
  Undo2,
  Redo2,
  Keyboard,
  Play,
  Pause,
  ZoomIn,
  ZoomOut,
  Magnet,
  Trash2,
  Volume2,
  Music,
  Award,
  Megaphone,
  Sliders,
  Download,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { UPLOAD_BASE_URL } from '../../../lib/api';
import { TIMELINE_TRACKS, SMART_AI_TOOLS } from '../../../lib/constants';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Modal from '../../../components/ui/Modal';

export default function VideoEditorPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [movieObj, setMovieObj] = useState(null);
  const [mode, setMode] = useState('easy'); // 'easy' | 'pro'

  const [clips, setClips] = useState([]);
  const [historyPast, setHistoryPast] = useState([]);
  const [historyFuture, setHistoryFuture] = useState([]);
  const [selectedClip, setSelectedClip] = useState(null);

  const [zoom, setZoom] = useState(16);
  const [snap, setSnap] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [runningTool, setRunningTool] = useState('');

  const loadTimeline = useCallback(async () => {
    if (!movieId) {
      setClips([]);
      return;
    }
    try {
      const { data } = await api.get(`/timeline/${movieId}`);
      const payload = data.data || data;
      setClips(payload.clips || []);
    } catch {
      // timeline may be empty initially
    }
  }, [movieId]);

  useEffect(() => {
    loadTimeline();
  }, [loadTimeline]);

  const pushHistory = (nextClips) => {
    setHistoryPast((p) => [...p.slice(-19), clips]);
    setHistoryFuture([]);
    setClips(nextClips);
  };

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryFuture((f) => [clips, ...f]);
    setHistoryPast((p) => p.slice(0, -1));
    setClips(prev);
    toast('Undo');
  }, [historyPast, clips]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryPast((p) => [...p, clips]);
    setHistoryFuture((f) => f.slice(1));
    setClips(next);
    toast('Redo');
  }, [historyFuture, clips]);

  const handleDeleteSelected = useCallback(async () => {
    if (!selectedClip) return;
    try {
      await api.delete(`/timeline/clips/${selectedClip.id}`);
      pushHistory(clips.filter((c) => c.id !== selectedClip.id));
      setSelectedClip(null);
      toast.success('បានលុប Clip');
    } catch {
      toast.error('មិនអាចលុប Clip បានទេ');
    }
  }, [selectedClip, clips]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClip) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDeleteSelected, selectedClip]);

  const runSmartTool = async (toolId, label) => {
    if (!movieId) return toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
    setRunningTool(toolId);
    try {
      await api.post(`/smart-tools/${movieId}/run`, { tool: toolId });
      toast.success(`បានអនុវត្ត៖ ${label}`);
      await loadTimeline();
    } catch (err) {
      toast.error(err.response?.data?.message || `មិនអាចអនុវត្ត ${label} បានទេ`);
    } finally {
      setRunningTool('');
    }
  };

  const duration = Math.max(
    movieObj?.duration || 90,
    ...clips.map((c) => Number(c.end_time) || 0)
  );
  const trackWidth = Math.max(900, Math.ceil(duration * zoom));

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
            <Scissors className="w-6 h-6 text-[#3b82f6]" />
            <span>កម្មវិធីកាត់តវីដេអូ (Video Editor)</span>
          </h1>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            Easy Mode (១ ចុច) និង Pro Mode (9-Track Timeline + 14 Smart AI Tools)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#0d1225] border border-[#1e2d4a] p-1">
            <button
              onClick={() => setMode('easy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'easy'
                  ? 'bg-[#3b82f6] text-white'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              Easy Mode
            </button>
            <button
              onClick={() => setMode('pro')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'pro'
                  ? 'bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-white'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              Pro Mode (9-Track)
            </button>
          </div>

          <Button
            size="sm"
            variant="secondary"
            disabled={historyPast.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={historyFuture.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard Shortcuts"
          >
            <Keyboard className="w-4 h-4" />
          </Button>
          <Link href="/studio/export-center">
            <Button size="sm">
              <Download className="w-4 h-4" />
              <span>Export</span>
            </Button>
          </Link>
        </div>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id, obj) => {
          setMovieId(id);
          setMovieObj(obj);
        }}
      />

      {mode === 'easy' ? (
        /* EASY MODE */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card bodyClassName="p-5 space-y-3">
            <Volume2 className="w-7 h-7 text-[#f59e0b]" />
            <h3 className="text-base font-semibold">AI Sound Effects (១ ចុច)</h3>
            <p className="text-xs text-[#94a3b8]">
              វិភាគឈុតឆាក និងបញ្ចូលបែបផែនសំឡេងដោយស្វ័យប្រវត្តិ។
            </p>
            <Button
              size="sm"
              loading={runningTool === 'auto_sfx'}
              onClick={async () => {
                if (!movieId) return toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
                setRunningTool('auto_sfx');
                try {
                  await api.post(`/sfx/analyze/${movieId}`);
                  toast.success('AI បានបញ្ចូល SFX ស្វ័យប្រវត្តិ!');
                  await loadTimeline();
                } catch {
                  toast.error('មិនអាចបន្ថែម SFX បានទេ');
                } finally {
                  setRunningTool('');
                }
              }}
              className="w-full"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>បន្ថែម SFX ស្វ័យប្រវត្តិ</span>
            </Button>
          </Card>

          <Card bodyClassName="p-5 space-y-3">
            <Music className="w-7 h-7 text-[#10b981]" />
            <h3 className="text-base font-semibold">AI Background Music + Ducking</h3>
            <p className="text-xs text-[#94a3b8]">
              ជ្រើសរើសភ្លេងផ្ទៃក្រោយ និងបន្ថយសំឡេងភ្លេងពេលតួអង្គនិយាយ។
            </p>
            <Button
              size="sm"
              loading={runningTool === 'auto_music'}
              onClick={async () => {
                if (!movieId) return toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
                setRunningTool('auto_music');
                try {
                  await api.post(`/music/analyze/${movieId}`);
                  toast.success('AI បានបញ្ចូលភ្លេងស្វ័យប្រវត្តិ!');
                  await loadTimeline();
                } catch {
                  toast.error('មិនអាចបន្ថែមភ្លេងបានទេ');
                } finally {
                  setRunningTool('');
                }
              }}
              className="w-full"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>បន្ថែមភ្លេងស្វ័យប្រវត្តិ</span>
            </Button>
          </Card>

          <Card bodyClassName="p-5 space-y-3">
            <Sliders className="w-7 h-7 text-[#06b6d4]" />
            <h3 className="text-base font-semibold">Auto Audio Balancing</h3>
            <p className="text-xs text-[#94a3b8]">
              លៃតម្រូវកម្រិតសំឡេងនិយាយខ្មែរ SFX និងភ្លេងឱ្យមានតុល្យភាព។
            </p>
            <Button
              size="sm"
              loading={runningTool === 'auto_balance_volume'}
              onClick={() => runSmartTool('auto_balance_volume', 'Auto Audio Balancing')}
              className="w-full"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>លៃតម្រូវសំឡេងស្វ័យប្រវត្តិ</span>
            </Button>
          </Card>

          <Card bodyClassName="p-5 space-y-3">
            <Award className="w-7 h-7 text-[#8b5cf6]" />
            <h3 className="text-base font-semibold">Auto Logo Placement</h3>
            <p className="text-xs text-[#94a3b8]">
              ដាក់ស្លាកសញ្ញាឆានែលរបស់អ្នកនៅទីតាំងសមស្រប។
            </p>
            <Link href="/studio/branding">
              <Button size="sm" variant="secondary" className="w-full">
                គ្រប់គ្រង Logo & Watermark
              </Button>
            </Link>
          </Card>

          <Card bodyClassName="p-5 space-y-3">
            <Megaphone className="w-7 h-7 text-[#ef4444]" />
            <h3 className="text-base font-semibold">Simple Ad Insertion</h3>
            <p className="text-xs text-[#94a3b8]">
              បញ្ចូលវីដេអូពាណិជ្ជកម្មនៅដើម កណ្តាល ឬចុងភាពយន្ត។
            </p>
            <Link href="/studio/branding">
              <Button size="sm" variant="secondary" className="w-full">
                បញ្ចូលវីដេអូពាណិជ្ជកម្ម
              </Button>
            </Link>
          </Card>

          <Card bodyClassName="p-5 space-y-3">
            <Download className="w-7 h-7 text-[#3b82f6]" />
            <h3 className="text-base font-semibold">Quick Export</h3>
            <p className="text-xs text-[#94a3b8]">
              នាំចេញភាពយន្តខ្មែររួចរាល់ក្នុងកម្រិត HD / 1080p / 4K។
            </p>
            <Link href="/studio/export-center">
              <Button size="sm" className="w-full">
                ទៅកាន់ Export Center
              </Button>
            </Link>
          </Card>
        </div>
      ) : (
        /* PRO MODE */
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Video Preview */}
            <Card className="lg:col-span-8" bodyClassName="p-4 space-y-3">
              <div className="aspect-video rounded-xl bg-black border border-[#1e2d4a] overflow-hidden flex items-center justify-center">
                {movieObj?.stored_filename ? (
                  <video
                    src={`${UPLOAD_BASE_URL}/movies/${movieObj.stored_filename}`}
                    controls
                    className="w-full h-full"
                  />
                ) : (
                  <p className="text-xs text-[#64748b]">ជ្រើសរើសភាពយន្តដើម្បីមើលជាមុន</p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setPlaying((p) => !p)}
                  >
                    {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </Button>
                  <Button
                    size="sm"
                    variant={snap ? 'primary' : 'secondary'}
                    onClick={() => setSnap((s) => !s)}
                  >
                    <Magnet className="w-4 h-4" />
                    <span>Snap</span>
                  </Button>
                  {selectedClip && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={handleDeleteSelected}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>លុប Clip</span>
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setZoom((z) => Math.max(8, z - 4))}
                  >
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <span className="text-xs text-[#94a3b8]">{zoom}px/s</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setZoom((z) => Math.min(48, z + 4))}
                  >
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </Card>

            {/* 14 Smart AI Tools Panel */}
            <Card
              className="lg:col-span-4"
              header={
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8b5cf6]" />
                  <span className="text-sm font-semibold">Smart AI Tools (14)</span>
                </div>
              }
              bodyClassName="p-3 max-h-[380px] overflow-y-auto space-y-2"
            >
              {SMART_AI_TOOLS.map((tool) => (
                <button
                  key={tool.id}
                  disabled={runningTool === tool.id}
                  onClick={() => runSmartTool(tool.id, tool.label)}
                  className="w-full text-left p-2.5 rounded-xl bg-[#0d1225] border border-[#1e2d4a] hover:border-[#3b82f6]/50 transition-all flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#f1f5f9] truncate">
                      {tool.label}
                    </p>
                    <p className="text-[11px] text-[#94a3b8] truncate">
                      {tool.desc}
                    </p>
                  </div>
                  <Sparkles className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />
                </button>
              ))}
            </Card>
          </div>

          {/* 9-Track Timeline */}
          <Card bodyClassName="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <div style={{ width: `${trackWidth}px` }} className="p-4 space-y-2">
                {TIMELINE_TRACKS.map((track) => {
                  const trackClips = clips.filter(
                    (c) => c.track_index === track.index || c.track_type === track.type
                  );
                  return (
                    <div key={track.index} className="flex items-center gap-3">
                      <div className="w-52 shrink-0 text-xs font-medium text-[#cbd5e1] truncate">
                        {track.name}
                      </div>
                      <div className="flex-1 h-10 rounded-lg bg-[#0d1225] border border-[#1e2d4a] relative">
                        {trackClips.map((c) => {
                          const left = (Number(c.start_time) || 0) * zoom;
                          const width = Math.max(
                            24,
                            ((Number(c.end_time) || 5) - (Number(c.start_time) || 0)) * zoom
                          );
                          const isSelected = selectedClip?.id === c.id;
                          return (
                            <div
                              key={c.id}
                              onClick={() => setSelectedClip(c)}
                              style={{
                                left: `${left}px`,
                                width: `${width}px`,
                                borderColor: track.color,
                                backgroundColor: `${track.color}33`,
                              }}
                              className={`absolute top-1 bottom-1 rounded-md border px-2 flex items-center cursor-pointer overflow-hidden ${
                                isSelected ? 'ring-2 ring-white' : ''
                              }`}
                            >
                              <span className="text-[10px] text-white truncate">
                                {c.title}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>
      )}

      <Modal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="ផ្លូវកាត់ក្តារចុច (Keyboard Shortcuts)"
      >
        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between py-1.5 border-b border-white/10">
            <span className="text-[#94a3b8]">Play / Pause</span>
            <kbd className="px-2 py-0.5 rounded bg-[#0d1225] border border-[#1e2d4a] text-xs">Space</kbd>
          </div>
          <div className="flex justify-between py-1.5 border-b border-white/10">
            <span className="text-[#94a3b8]">Undo</span>
            <kbd className="px-2 py-0.5 rounded bg-[#0d1225] border border-[#1e2d4a] text-xs">Ctrl + Z</kbd>
          </div>
          <div className="flex justify-between py-1.5 border-b border-white/10">
            <span className="text-[#94a3b8]">Redo</span>
            <kbd className="px-2 py-0.5 rounded bg-[#0d1225] border border-[#1e2d4a] text-xs">Ctrl + Y</kbd>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-[#94a3b8]">Delete Selected Clip</span>
            <kbd className="px-2 py-0.5 rounded bg-[#0d1225] border border-[#1e2d4a] text-xs">Delete</kbd>
          </div>
        </div>
      </Modal>
    </div>
  );
}
