'use client';

import { useCallback, useEffect, useState } from 'react';
import { Users, Save, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import { VOICE_STYLES } from '../../../lib/constants';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Spinner from '../../../components/ui/Spinner';

const KHMER_VOICES = [
  { id: 'km-KH-Standard-A', label: 'km-KH-Standard-A (ស្រី)' },
  { id: 'km-KH-Standard-B', label: 'km-KH-Standard-B (ប្រុស)' },
];

export default function CharactersPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [characters, setCharacters] = useState([]);
  const [forms, setForms] = useState({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);

  const loadCharacters = useCallback(async () => {
    if (!movieId) {
      setCharacters([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/characters/movie/${movieId}`);
      const list = data.data || data.characters || [];
      setCharacters(list);
      const map = {};
      list.forEach((c) => {
        map[c.id] = {
          name: c.name || '',
          gender: c.gender || 'unknown',
          voice_style: c.voice_style || 'male_deep',
          voice_provider: c.voice_provider || 'google_cloud_tts',
          voice_id: c.voice_id || 'km-KH-Standard-A',
          color: c.color || '#3b82f6',
        };
      });
      setForms(map);
    } catch {
      toast.error('មិនអាចទាញយកបញ្ជីតួអង្គបានទេ');
    } finally {
      setLoading(false);
    }
  }, [movieId]);

  useEffect(() => {
    loadCharacters();
  }, [loadCharacters]);

  const updateField = (id, field, value) => {
    setForms((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  };

  const handleSave = async (charId) => {
    setSavingId(charId);
    try {
      await api.put(`/characters/${charId}`, forms[charId]);
      toast.success('រក្សាទុកព័ត៌មានតួអង្គជោគជ័យ');
      await loadCharacters();
    } catch {
      toast.error('មិនអាចរក្សាទុកតួអង្គបានទេ');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9]">គ្រប់គ្រងតួអង្គ</h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          កំណត់ឈ្មោះ ភេទ រចនាប័ទ្មសំឡេង និងសំឡេង AI ខ្មែរសម្រាប់តួអង្គនីមួយៗ
        </p>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : characters.length === 0 ? (
        <Card className="py-12 text-center">
          <Users className="w-12 h-12 text-[#06b6d4] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            មិនទាន់មានតួអង្គត្រូវបានរកឃើញសម្រាប់ភាពយន្តនេះទេ។
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {characters.map((c) => {
            const form = forms[c.id] || {};
            return (
              <Card
                key={c.id}
                header={
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: form.color || '#3b82f6' }}
                      />
                      <span className="text-sm font-semibold text-[#f1f5f9]">
                        {c.name || `តួអង្គ #${c.id}`}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-[#94a3b8]">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {c.dialogue_count ?? 0} បន្ទាត់
                    </span>
                  </div>
                }
              >
                <div className="space-y-4">
                  <Input
                    label="ឈ្មោះតួអង្គ"
                    value={form.name || ''}
                    onChange={(e) => updateField(c.id, 'name', e.target.value)}
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                        ភេទ
                      </label>
                      <select
                        value={form.gender || 'unknown'}
                        onChange={(e) =>
                          updateField(c.id, 'gender', e.target.value)
                        }
                        className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                      >
                        <option value="male">ប្រុស (Male)</option>
                        <option value="female">ស្រី (Female)</option>
                        <option value="unknown">មិនស្គាល់ (Unknown)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                        រចនាប័ទ្មសំឡេងខ្មែរ
                      </label>
                      <select
                        value={form.voice_style || 'male_deep'}
                        onChange={(e) =>
                          updateField(c.id, 'voice_style', e.target.value)
                        }
                        className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                      >
                        {VOICE_STYLES.map((vs) => (
                          <option key={vs.id} value={vs.id}>
                            {vs.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                        TTS Provider
                      </label>
                      <select
                        value={form.voice_provider || 'google_cloud_tts'}
                        onChange={(e) =>
                          updateField(c.id, 'voice_provider', e.target.value)
                        }
                        className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                      >
                        <option value="google_cloud_tts">
                          Google Cloud TTS (✅ ខ្មែរ)
                        </option>
                        <option value="elevenlabs">
                          ElevenLabs (⚠️ កំណត់)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                        Voice ID (km-KH)
                      </label>
                      <select
                        value={form.voice_id || 'km-KH-Standard-A'}
                        onChange={(e) =>
                          updateField(c.id, 'voice_id', e.target.value)
                        }
                        className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                      >
                        {KHMER_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      size="sm"
                      loading={savingId === c.id}
                      onClick={() => handleSave(c.id)}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>រក្សាទុកតួអង្គ</span>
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
