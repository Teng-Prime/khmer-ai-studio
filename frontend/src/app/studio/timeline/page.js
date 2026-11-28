'use client';

import { useCallback, useEffect, useState } from 'react';
import { AudioLines, ZoomIn, ZoomOut, Download, Volume2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Spinner from '../../../components/ui/Spinner';

export default function TimelinePage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [dialogues, setDialogues] = useState([]);
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(false);

  const [zoom, setZoom] = useState(20); // pixels per second
  const [originalVolume, setOriginalVolume] = useState(20); // ducking %
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    if (!movieId) {
      setDialogues([]);
      setCharacters([]);
      return;
    }
    setLoading(true);
    try {
      const [dlgRes, charRes] = await Promise.all([
        api.get(`/dialogues/movie/${movieId}`),
        api.get(`/characters/movie/${movieId}`),
      ]);
      setDialogues(dlgRes.data.data || dlgRes.data.dialogues || []);
      setCharacters(charRes.data.data || charRes.data.characters || []);
    } catch {
      toast.error('Failed to load timeline data');
    } finally {
      setLoading(false);
    }
  }, [movieId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const maxEndTime = Math.max(
    selectedMovie?.duration || 60,
    ...dialogues.map((d) => Number(d.end_time) || 0),
    30
  );
  const trackWidth = Math.max(800, Math.ceil(maxEndTime * zoom));

  const handleMixAndExport = async () => {
    if (!projectId || !movieId) return;
    setExporting(true);
    try {
      await api.post('/export', {
        projectId: Number(projectId),
        movieId: Number(movieId),
        options: {
          resolution: 'original',
          burnSubtitles: true,
          originalAudioVolume: originalVolume / 100,
        },
      });
      toast.success('Started audio synchronization and mixing!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start mixing');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9]">Audio Timeline</h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            Inspect Khmer character voice tracks and mix with original movie audio
          </p>
        </div>

        <Button
          loading={exporting}
          disabled={!movieId}
          onClick={handleMixAndExport}
        >
          <Download className="w-4 h-4" />
          <span>Sync & Mix Audio</span>
        </Button>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id, movieObj) => {
          setMovieId(id);
          setSelectedMovie(movieObj);
        }}
      />

      {/* Controls */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Volume2 className="w-4 h-4 text-[#06b6d4]" />
            <span className="text-xs text-[#94a3b8]">
              Original Audio Level (Ducking):
            </span>
            <input
              type="range"
              min="0"
              max="100"
              value={originalVolume}
              onChange={(e) => setOriginalVolume(Number(e.target.value))}
              className="w-36 accent-[#06b6d4]"
            />
            <span className="text-xs font-semibold text-[#f1f5f9]">
              {originalVolume}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setZoom((z) => Math.max(8, z - 4))}
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-xs text-[#94a3b8] px-2">{zoom}px/s</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setZoom((z) => Math.min(60, z + 4))}
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Multi-track Timeline */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : dialogues.length === 0 ? (
        <Card className="py-12 text-center">
          <AudioLines className="w-12 h-12 text-[#8b5cf6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            No dialogue audio blocks to display on the timeline yet.
          </p>
        </Card>
      ) : (
        <Card bodyClassName="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <div style={{ width: `${trackWidth}px` }} className="p-4 space-y-3">
              {/* Time Ruler */}
              <div className="relative h-6 border-b border-[#1e2d4a] text-[10px] text-[#64748b] font-mono">
                {Array.from({ length: Math.ceil(maxEndTime / 10) + 1 }).map(
                  (_, i) => (
                    <span
                      key={i}
                      style={{ left: `${i * 10 * zoom}px` }}
                      className="absolute top-0 border-l border-[#1e2d4a] pl-1"
                    >
                      {i * 10}s
                    </span>
                  )
                )}
              </div>

              {/* Original Audio Track */}
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-[#94a3b8]">
                  Original Movie Audio ({originalVolume}%)
                </p>
                <div className="h-10 rounded-xl bg-[#0d1225] border border-[#1e2d4a] relative overflow-hidden">
                  <div className="inset-y-2 left-0 right-0 absolute bg-[#06b6d4]/20 border-y border-[#06b6d4]/40" />
                </div>
              </div>

              {/* Character Voice Tracks */}
              {(characters.length > 0
                ? characters
                : [{ id: null, name: 'General Khmer Voice', color: '#3b82f6' }]
              ).map((char) => {
                const charDialogues = dialogues.filter(
                  (d) =>
                    char.id === null ||
                    d.character_id === char.id ||
                    (!d.character_id && char === characters[0])
                );
                return (
                  <div key={char.id ?? 'default'} className="space-y-1">
                    <p className="text-[11px] font-medium text-[#cbd5e1]">
                      {char.name || `Character #${char.id}`}
                    </p>
                    <div className="h-12 rounded-xl bg-[#0d1225] border border-[#1e2d4a] relative">
                      {charDialogues.map((d) => {
                        const left = (Number(d.start_time) || 0) * zoom;
                        const width = Math.max(
                          24,
                          ((Number(d.end_time) || 0) -
                            (Number(d.start_time) || 0)) *
                            zoom
                        );
                        return (
                          <div
                            key={d.id}
                            title={d.khmer_text || d.original_text}
                            style={{
                              left: `${left}px`,
                              width: `${width}px`,
                              borderColor: char.color || '#3b82f6',
                            }}
                            className="absolute top-1.5 bottom-1.5 rounded-lg bg-[#3b82f6]/25 border px-2 flex items-center overflow-hidden"
                          >
                            <span className="text-[10px] text-[#f1f5f9] truncate">
                              {d.khmer_text || d.original_text}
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
      )}
    </div>
  );
}
