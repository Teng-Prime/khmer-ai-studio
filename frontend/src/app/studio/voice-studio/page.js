'use client';

import { useCallback, useEffect, useState } from 'react';
import { Mic, Play, Sparkles, Volume2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { UPLOAD_BASE_URL } from '../../../lib/api';
import { EMOTIONS } from '../../../lib/constants';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Spinner from '../../../components/ui/Spinner';

const EMOTION_LABELS = {
  normal: 'ធម្មតា (Normal)',
  happy: 'សប្បាយ (Happy)',
  sad: 'សោកសៅ (Sad)',
  angry: 'ខឹង (Angry)',
  crying: 'យំ (Crying)',
  romantic: 'រ៉ូមែនទិក (Romantic)',
  scared: 'ភ័យខ្លាច (Scared)',
  excited: 'រំភើប (Excited)',
  serious: 'ម៉ឺងម៉ាត់ (Serious)',
  whispering: 'ខ្សឹប (Whispering)',
  dramatic: 'ដ្រាម៉ា (Dramatic)',
};

export default function VoiceStudioPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [dialogues, setDialogues] = useState([]);
  const [controls, setControls] = useState({});
  const [loading, setLoading] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingId, setGeneratingId] = useState(null);

  // Quick tester state
  const [testText, setTestText] = useState('សួស្តី! នេះគឺជាការសាកល្បងសំឡេងភាសាខ្មែរ។');
  const [testVoice, setTestVoice] = useState('km-KH-Standard-A');
  const [testAudioUrl, setTestAudioUrl] = useState('');
  const [testingVoice, setTestingVoice] = useState(false);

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
          emotion: d.emotion || 'normal',
          speed: d.speed || 1.0,
          pitch: d.pitch || 0,
        };
      });
      setControls(map);
    } catch {
      toast.error('មិនអាចទាញយកបន្ទាត់សន្ទនាបានទេ');
    } finally {
      setLoading(false);
    }
  }, [movieId]);

  useEffect(() => {
    loadDialogues();
  }, [loadDialogues]);

  const updateControl = (id, key, val) => {
    setControls((prev) => ({
      ...prev,
      [id]: { ...prev[id], [key]: val },
    }));
  };

  const handleGenerateAll = async () => {
    if (!movieId) return;
    setGeneratingAll(true);
    try {
      await api.post(`/tts/synthesize-all/${movieId}`);
      toast.success('បានចាប់ផ្តើមបង្កើតសំឡេងខ្មែរទាំងអស់!');
      setTimeout(loadDialogues, 2000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចបង្កើតសំឡេងបានទេ');
    } finally {
      setGeneratingAll(false);
    }
  };

  const handleGenerateOne = async (dialogueId) => {
    setGeneratingId(dialogueId);
    try {
      const ctrl = controls[dialogueId] || {};
      await api.post(`/tts/synthesize/${dialogueId}`, ctrl);
      toast.success('បង្កើតសំឡេងខ្មែរជោគជ័យ!');
      await loadDialogues();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចបង្កើតសំឡេងបានទេ');
    } finally {
      setGeneratingId(null);
    }
  };

  const handleQuickTest = async () => {
    if (!testText.trim()) return;
    setTestingVoice(true);
    try {
      const { data } = await api.post('/tts/preview', {
        text: testText,
        voiceId: testVoice,
        provider: 'google_cloud_tts',
      });
      const audioBase64 = data.data?.audioBase64 || data.audioBase64;
      const audioUrl = data.data?.audioUrl || data.audioUrl;
      if (audioBase64) {
        setTestAudioUrl(`data:audio/mp3;base64,${audioBase64}`);
      } else if (audioUrl) {
        setTestAudioUrl(
          audioUrl.startsWith('http')
            ? audioUrl
            : `${UPLOAD_BASE_URL}/${audioUrl.replace(/^\/?uploads\//, '')}`
        );
      }
      toast.success('សំឡេងសាកល្បងរួចរាល់!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចសាកល្បងសំឡេងបានទេ');
    } finally {
      setTestingVoice(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9]">
            ស្ទូឌីយោសំឡេង AI
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            បង្កើតសំឡេងនិយាយភាសាខ្មែរ លៃតម្រូវអារម្មណ៍ ល្បឿន និង Pitch
          </p>
        </div>

        <Button
          loading={generatingAll}
          disabled={!movieId}
          onClick={handleGenerateAll}
        >
          <Sparkles className="w-4 h-4" />
          <span>បង្កើតសំឡេងខ្មែរទាំងអស់</span>
        </Button>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {/* Quick Voice Tester */}
      <Card
        header={
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#06b6d4]" />
            <span className="text-sm font-semibold text-[#f1f5f9]">
              សាកល្បងសំឡេងខ្មែររហ័ស (Quick Voice Tester)
            </span>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-6">
            <label className="block text-xs font-medium text-[#94a3b8] mb-1.5">
              អត្ថបទភាសាខ្មែរសម្រាប់សាកល្បង
            </label>
            <input
              type="text"
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-[#94a3b8] mb-1.5">
              សំឡេង (km-KH)
            </label>
            <select
              value={testVoice}
              onChange={(e) => setTestVoice(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
            >
              <option value="km-KH-Standard-A">km-KH-Standard-A (ស្រី)</option>
              <option value="km-KH-Standard-B">km-KH-Standard-B (ប្រុស)</option>
            </select>
          </div>
          <div className="lg:col-span-3">
            <Button
              loading={testingVoice}
              onClick={handleQuickTest}
              className="w-full"
            >
              <Play className="w-4 h-4" />
              <span>សាកល្បងសំឡេង</span>
            </Button>
          </div>
        </div>
        {testAudioUrl && (
          <div className="mt-4">
            <audio src={testAudioUrl} controls className="w-full h-10" />
          </div>
        )}
      </Card>

      {/* Dialogues TTS List */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : dialogues.length === 0 ? (
        <Card className="py-12 text-center">
          <Mic className="w-12 h-12 text-[#8b5cf6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            មិនទាន់មានបន្ទាត់សន្ទនាសម្រាប់បង្កើតសំឡេងទេ។
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {dialogues.map((d) => {
            const ctrl = controls[d.id] || {
              emotion: 'normal',
              speed: 1.0,
              pitch: 0,
            };
            const audioSrc = d.audio_filename
              ? `${UPLOAD_BASE_URL}/tts/${d.audio_filename}`
              : null;

            return (
              <Card key={d.id} bodyClassName="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#8b5cf6]/15 text-[#c084fc] text-xs font-medium">
                      {d.character_name || 'តួអង្គ'}
                    </span>
                    <span className="text-xs text-[#64748b] font-mono">
                      {Number(d.start_time).toFixed(1)}s -{' '}
                      {Number(d.end_time).toFixed(1)}s
                    </span>
                  </div>
                  <Button
                    size="sm"
                    loading={generatingId === d.id}
                    onClick={() => handleGenerateOne(d.id)}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>{audioSrc ? 'បង្កើតឡើងវិញ' : 'បង្កើតសំឡេង'}</span>
                  </Button>
                </div>

                <p className="text-sm text-[#f1f5f9] bg-[#0d1225] border border-[#1e2d4a] rounded-xl p-3">
                  {d.khmer_text || d.original_text || '—'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div>
                    <label className="block text-xs text-[#94a3b8] mb-1">
                      អារម្មណ៍ (Emotion)
                    </label>
                    <select
                      value={ctrl.emotion}
                      onChange={(e) =>
                        updateControl(d.id, 'emotion', e.target.value)
                      }
                      className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-xs outline-none"
                    >
                      {EMOTIONS.map((em) => (
                        <option key={em} value={em}>
                          {EMOTION_LABELS[em] || em}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex justify-between text-xs text-[#94a3b8] mb-1">
                      <span>ល្បឿន (Speed)</span>
                      <span className="text-[#f1f5f9]">{ctrl.speed}x</span>
                    </label>
                    <input
                      type="range"
                      min="0.5"
                      max="2.0"
                      step="0.1"
                      value={ctrl.speed}
                      onChange={(e) =>
                        updateControl(d.id, 'speed', Number(e.target.value))
                      }
                      className="w-full accent-[#3b82f6]"
                    />
                  </div>

                  <div>
                    <label className="flex justify-between text-xs text-[#94a3b8] mb-1">
                      <span>កម្រិតសំឡេង (Pitch)</span>
                      <span className="text-[#f1f5f9]">{ctrl.pitch}</span>
                    </label>
                    <input
                      type="range"
                      min="-10"
                      max="10"
                      step="1"
                      value={ctrl.pitch}
                      onChange={(e) =>
                        updateControl(d.id, 'pitch', Number(e.target.value))
                      }
                      className="w-full accent-[#8b5cf6]"
                    />
                  </div>
                </div>

                {audioSrc && (
                  <div className="pt-2">
                    <audio src={audioSrc} controls className="w-full h-9" />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
