'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Languages,
  CheckCheck,
  Save,
  Check,
  RefreshCw,
  Clock,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import { TRANSLATION_STYLES } from '../../../lib/constants';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import Spinner from '../../../components/ui/Spinner';

function formatTime(sec) {
  const s = Number(sec) || 0;
  const mins = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${rem}`;
}

export default function TranslatePage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [style, setStyle] = useState('natural');
  const [dialogues, setDialogues] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(false);
  const [translatingAll, setTranslatingAll] = useState(false);
  const [approvingAll, setApprovingAll] = useState(false);
  const [savingId, setSavingId] = useState(null);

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
        map[d.id] = d.khmer_text || '';
      });
      setEdits(map);
    } catch {
      toast.error('មិនអាចទាញយកបន្ទាត់សន្ទនាបានទេ');
    } finally {
      setLoading(false);
    }
  }, [movieId]);

  useEffect(() => {
    loadDialogues();
  }, [loadDialogues]);

  const handleTranslateAll = async () => {
    if (!movieId) return;
    setTranslatingAll(true);
    try {
      await api.post(`/movies/${movieId}/translate`, { style });
      toast.success('បានចាប់ផ្តើមបកប្រែទាំងអស់ជាភាសាខ្មែរ!');
      setTimeout(loadDialogues, 1500);
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចបកប្រែបានទេ');
    } finally {
      setTranslatingAll(false);
    }
  };

  const handleApproveAll = async () => {
    if (!movieId) return;
    setApprovingAll(true);
    try {
      await api.post(`/dialogues/movie/${movieId}/approve-all`);
      toast.success('បានអនុម័តបន្ទាត់សន្ទនាទាំងអស់!');
      await loadDialogues();
    } catch {
      toast.error('មិនអាចអនុម័តទាំងអស់បានទេ');
    } finally {
      setApprovingAll(false);
    }
  };

  const handleSave = async (dialogue) => {
    setSavingId(dialogue.id);
    try {
      await api.put(`/dialogues/${dialogue.id}`, {
        khmer_text: edits[dialogue.id],
        translation_style: style,
      });
      toast.success('រក្សាទុកការបកប្រែជោគជ័យ');
      await loadDialogues();
    } catch {
      toast.error('មិនអាចរក្សាទុកបានទេ');
    } finally {
      setSavingId(null);
    }
  };

  const handleApproveOne = async (dialogueId) => {
    try {
      await api.post(`/dialogues/${dialogueId}/approve`);
      toast.success('បានអនុម័ត!');
      await loadDialogues();
    } catch {
      toast.error('មិនអាចអនុម័តបានទេ');
    }
  };

  const handleRetranslateOne = async (dialogue) => {
    setSavingId(dialogue.id);
    try {
      await api.post(`/dialogues/movie/${movieId}/translate`, {
        style,
        dialogueIds: [dialogue.id],
      });
      toast.success('បានបកប្រែឡើងវិញ!');
      await loadDialogues();
    } catch {
      toast.error('មិនអាចបកប្រែឡើងវិញបានទេ');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9]">
          បកប្រែជាភាសាខ្មែរ
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          ពិនិត្យ និងកែសម្រួលអត្ថបទបកប្រែពីភាសាដើមទៅជាភាសាខ្មែរធម្មជាតិ
        </p>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {/* Action Bar */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-[#94a3b8]">
              រចនាប័ទ្មបកប្រែ៖
            </label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2 text-sm outline-none"
            >
              {TRANSLATION_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              loading={translatingAll}
              disabled={!movieId}
              onClick={handleTranslateAll}
            >
              <Sparkles className="w-4 h-4" />
              <span>បកប្រែទាំងអស់ជាភាសាខ្មែរ</span>
            </Button>
            <Button
              variant="secondary"
              loading={approvingAll}
              disabled={!movieId || dialogues.length === 0}
              onClick={handleApproveAll}
            >
              <CheckCheck className="w-4 h-4 text-[#10b981]" />
              <span>អនុម័តទាំងអស់</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Dialogues Editor */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : dialogues.length === 0 ? (
        <Card className="py-12 text-center">
          <Languages className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            មិនទាន់មានបន្ទាត់សន្ទនាសម្រាប់ភាពយន្តនេះទេ។ សូមចម្លងអត្ថបទ (Transcribe) ជាមុនសិន។
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {dialogues.map((d) => (
            <Card key={d.id} bodyClassName="p-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#06b6d4] font-mono">
                      <Clock className="w-3 h-3" />
                      {formatTime(d.start_time)} - {formatTime(d.end_time)}
                    </span>
                    {d.character_name && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#8b5cf6]/15 text-[#c084fc] border border-[#8b5cf6]/30">
                        {d.character_name}
                      </span>
                    )}
                    {d.original_language && (
                      <span className="px-2 py-0.5 rounded-lg bg-white/5 text-[#94a3b8] uppercase">
                        {d.original_language}
                      </span>
                    )}
                    <Badge
                      status={
                        d.status === 'approved' || d.status === 'audio_ready'
                          ? 'completed'
                          : d.status === 'translated'
                          ? 'processing'
                          : 'draft'
                      }
                      label={d.status}
                    />
                  </div>
                  <p className="text-sm text-[#cbd5e1] bg-[#0d1225] border border-[#1e2d4a] rounded-xl p-3">
                    {d.original_text || '—'}
                  </p>
                </div>

                <div className="lg:col-span-5">
                  <textarea
                    rows={2}
                    value={edits[d.id] ?? ''}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                    placeholder="វាយអត្ថបទបកប្រែជាភាសាខ្មែរនៅទីនេះ..."
                    className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] focus:border-[#3b82f6] text-[#f1f5f9] p-3 text-sm outline-none"
                  />
                </div>

                <div className="lg:col-span-2 flex lg:flex-col gap-2 justify-end">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={savingId === d.id}
                    onClick={() => handleSave(d)}
                  >
                    <Save className="w-3.5 h-3.5 text-[#3b82f6]" />
                    <span>រក្សាទុក</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleApproveOne(d.id)}
                  >
                    <Check className="w-3.5 h-3.5 text-[#10b981]" />
                    <span>អនុម័ត</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleRetranslateOne(d)}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>បកប្រែឡើងវិញ</span>
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
