'use client';

import { useCallback, useEffect, useState } from 'react';
import { Subtitles, Download, Save, Type } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL } from '../../../lib/api';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Spinner from '../../../components/ui/Spinner';

export default function SubtitlesPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [dialogues, setDialogues] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);

  // Subtitle styling controls
  const [fontSize, setFontSize] = useState(22);
  const [textColor, setTextColor] = useState('#ffffff');
  const [position, setPosition] = useState('bottom');

  const loadDialogues = useCallback(async () => {
    if (!movieId) {
      setDialogues([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/dialogues/movie/${movieId}`);
      const list = data.data || data.dialogues || [];
      setDialogues(list);
      const map = {};
      list.forEach((d) => {
        map[d.id] = {
          start_time: d.start_time,
          end_time: d.end_time,
          khmer_text: d.khmer_text || '',
        };
      });
      setEdits(map);
    } catch {
      toast.error('មិនអាចទាញយកអក្សររត់បានទេ');
    } finally {
      setLoading(false);
    }
  }, [movieId]);

  useEffect(() => {
    loadDialogues();
  }, [loadDialogues]);

  const handleSave = async (id) => {
    setSavingId(id);
    try {
      const item = edits[id];
      await api.put(`/dialogues/${id}`, {
        start_time: Number(item.start_time),
        end_time: Number(item.end_time),
        khmer_text: item.khmer_text,
      });
      toast.success('រក្សាទុក Subtitle ជោគជ័យ');
      await loadDialogues();
    } catch {
      toast.error('មិនអាចរក្សាទុក Subtitle បានទេ');
    } finally {
      setSavingId(null);
    }
  };

  const handleExportSubtitles = (format) => {
    if (!movieId) return;
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : '';
    const url = `${API_BASE_URL}/dialogues/movie/${movieId}/subtitles?format=${format}${
      token ? `&token=${encodeURIComponent(token)}` : ''
    }`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9]">
            កែសម្រួល Subtitle
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            កែសម្រួលពេលវេលា អត្ថបទភាសាខ្មែរ និងនាំចេញឯកសារ .SRT / .VTT
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            disabled={!movieId || dialogues.length === 0}
            onClick={() => handleExportSubtitles('srt')}
          >
            <Download className="w-4 h-4" />
            <span>ទាញយក .SRT</span>
          </Button>
          <Button
            disabled={!movieId || dialogues.length === 0}
            onClick={() => handleExportSubtitles('vtt')}
          >
            <Download className="w-4 h-4" />
            <span>ទាញយក .VTT</span>
          </Button>
        </div>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {/* Subtitle Styling */}
      <Card
        header={
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-[#3b82f6]" />
            <span className="text-sm font-semibold text-[#f1f5f9]">
              រចនាប័ទ្មអក្សររត់ខ្មែរ (Preview Styling)
            </span>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div>
            <label className="flex justify-between text-xs text-[#94a3b8] mb-1">
              <span>ទំហំអក្សរ (Font Size)</span>
              <span className="text-[#f1f5f9]">{fontSize}px</span>
            </label>
            <input
              type="range"
              min="14"
              max="36"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-[#3b82f6]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#94a3b8] mb-1">
              ពណ៌អក្សរ
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-10 h-9 rounded-lg bg-[#0d1225] border border-[#1e2d4a] cursor-pointer"
              />
              <span className="text-xs text-[#cbd5e1] font-mono">{textColor}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94a3b8] mb-1">
              ទីតាំងបង្ហាញ
            </label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
            >
              <option value="bottom">ខាងក្រោម (Bottom)</option>
              <option value="top">ខាងលើ (Top)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 h-24 rounded-xl bg-black/80 border border-[#1e2d4a] flex flex-col justify-between p-3">
          {position === 'top' && (
            <p
              className="text-center font-medium drop-shadow"
              style={{ fontSize: `${fontSize}px`, color: textColor }}
            >
              គំរូអក្សររត់ភាសាខ្មែរនៅលើអេក្រង់
            </p>
          )}
          <div />
          {position === 'bottom' && (
            <p
              className="text-center font-medium drop-shadow"
              style={{ fontSize: `${fontSize}px`, color: textColor }}
            >
              គំរូអក្សររត់ភាសាខ្មែរនៅលើអេក្រង់
            </p>
          )}
        </div>
      </Card>

      {/* Subtitle Lines */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : dialogues.length === 0 ? (
        <Card className="py-12 text-center">
          <Subtitles className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            មិនទាន់មានអក្សររត់សម្រាប់ភាពយន្តនេះទេ។
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {dialogues.map((d, idx) => {
            const item = edits[d.id] || {};
            const charCount = (item.khmer_text || '').length;
            const tooLong = charCount > 80;
            return (
              <Card key={d.id} bodyClassName="p-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                  <div className="lg:col-span-3 flex items-center gap-2">
                    <span className="text-xs text-[#64748b] w-6">#{idx + 1}</span>
                    <input
                      type="number"
                      step="0.1"
                      value={item.start_time ?? 0}
                      onChange={(e) =>
                        setEdits((p) => ({
                          ...p,
                          [d.id]: { ...p[d.id], start_time: e.target.value },
                        }))
                      }
                      className="w-24 rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#06b6d4] px-2 py-1.5 text-xs font-mono outline-none"
                    />
                    <span className="text-[#64748b]">→</span>
                    <input
                      type="number"
                      step="0.1"
                      value={item.end_time ?? 0}
                      onChange={(e) =>
                        setEdits((p) => ({
                          ...p,
                          [d.id]: { ...p[d.id], end_time: e.target.value },
                        }))
                      }
                      className="w-24 rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#06b6d4] px-2 py-1.5 text-xs font-mono outline-none"
                    />
                  </div>

                  <div className="lg:col-span-7 space-y-1">
                    <input
                      type="text"
                      value={item.khmer_text ?? ''}
                      onChange={(e) =>
                        setEdits((p) => ({
                          ...p,
                          [d.id]: { ...p[d.id], khmer_text: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] focus:border-[#3b82f6] text-[#f1f5f9] px-3.5 py-2 text-sm outline-none"
                    />
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#64748b] truncate max-w-md">
                        {d.original_text}
                      </span>
                      <span className={tooLong ? 'text-[#f59e0b]' : 'text-[#64748b]'}>
                        {charCount} តួអក្សរ {tooLong ? '(វែងពេក)' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={savingId === d.id}
                      onClick={() => handleSave(d.id)}
                    >
                      <Save className="w-3.5 h-3.5 text-[#3b82f6]" />
                      <span>រក្សាទុក</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
