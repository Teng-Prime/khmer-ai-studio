'use client';

import { useEffect, useState } from 'react';
import { KeyRound, CheckCircle2, AlertTriangle, Save, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Spinner from '../../../components/ui/Spinner';

const PROVIDER_META = {
  google_cloud_tts: {
    title: 'Google Cloud Text-to-Speech',
    description: 'បង្កើតសំឡេងនិយាយភាសាខ្មែរ (km-KH) គុណភាពខ្ពស់',
    badge: '✅ គាំទ្រភាសាខ្មែរ km-KH',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  elevenlabs: {
    title: 'ElevenLabs Voice AI',
    description: 'បង្កើតសំឡេង AI និង Voice Cloning',
    badge: '⚠️ គាំទ្រភាសាខ្មែរមានកំណត់',
    badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
  openai_whisper: {
    title: 'OpenAI Whisper',
    description: 'ចម្លងអត្ថបទពីសំឡេងភាពយន្ត (Auto-detect គ្រប់ភាសា)',
    badge: '✅ Transcription (Auto-detect)',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  gemini: {
    title: 'Google Gemini API',
    description: 'បកប្រែអត្ថបទភាពយន្តទៅជាភាសាខ្មែរធម្មជាតិ',
    badge: '✅ គាំទ្រការបកប្រែខ្មែរ',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
};

export default function SettingsPage() {
  const [providers, setProviders] = useState([]);
  const [keys, setKeys] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [testing, setTesting] = useState({});

  const fetchProviders = async () => {
    try {
      const { data } = await api.get('/settings/providers');
      setProviders(data.data || data.providers || []);
    } catch {
      toast.error('មិនអាចទាញយកការកំណត់ API បានទេ');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProviders();
  }, []);

  const handleToggle = async (provider) => {
    const nextEnabled = !provider.is_enabled;
    try {
      await api.put(`/settings/providers/${provider.provider_name}`, {
        is_enabled: nextEnabled,
      });
      setProviders((prev) =>
        prev.map((p) =>
          p.provider_name === provider.provider_name
            ? { ...p, is_enabled: nextEnabled }
            : p
        )
      );
      toast.success(nextEnabled ? 'បានបើកដំណើរការ' : 'បានបិទដំណើរការ');
    } catch {
      toast.error('មិនអាចផ្លាស់ប្តូរស្ថានភាពបានទេ');
    }
  };

  const handleSaveKey = async (providerName) => {
    const apiKey = keys[providerName];
    if (!apiKey || !apiKey.trim()) {
      toast.error('សូមបញ្ចូល API Key');
      return;
    }

    setSaving((s) => ({ ...s, [providerName]: true }));
    try {
      await api.put(`/settings/providers/${providerName}`, {
        api_key: apiKey.trim(),
        is_enabled: true,
      });
      toast.success('រក្សាទុក API Key ជោគជ័យ');
      setKeys((k) => ({ ...k, [providerName]: '' }));
      await fetchProviders();
    } catch {
      toast.error('មិនអាចរក្សាទុក API Key បានទេ');
    } finally {
      setSaving((s) => ({ ...s, [providerName]: false }));
    }
  };

  const handleTest = async (providerName) => {
    setTesting((t) => ({ ...t, [providerName]: true }));
    try {
      const { data } = await api.post(`/settings/providers/${providerName}/test`);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'ការសាកល្បងបរាជ័យ');
    } finally {
      setTesting((t) => ({ ...t, [providerName]: false }));
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9]">ការកំណត់</h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          គ្រប់គ្រង API Keys សម្រាប់សេវាកម្ម AI ចម្លងអត្ថបទ បកប្រែ និងសំឡេងខ្មែរ
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {providers.map((provider) => {
          const meta = PROVIDER_META[provider.provider_name] || {
            title: provider.provider_name,
            description: '',
            badge: provider.supports_khmer ? '✅ Khmer Supported' : '⚠️ Limited',
            badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
          };

          return (
            <Card
              key={provider.provider_name}
              header={
                <div className="flex items-center justify-between w-full gap-3">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="w-4 h-4 text-[#3b82f6]" />
                    <span className="text-sm font-semibold text-[#f1f5f9]">
                      {meta.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle(provider)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      provider.is_enabled ? 'bg-[#3b82f6]' : 'bg-[#1e2d4a]'
                    }`}
                    aria-label="បើក ឬបិទ"
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        provider.is_enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#94a3b8]">{meta.description}</p>
                  <span
                    className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${meta.badgeClass}`}
                  >
                    {meta.badge}
                  </span>
                </div>

                {provider.has_key && (
                  <div className="flex items-center gap-2 text-xs text-[#10b981] bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>មាន Key រួចហើយ៖ {provider.masked_key}</span>
                  </div>
                )}

                {!provider.has_key && (
                  <div className="flex items-center gap-2 text-xs text-[#f59e0b] bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>មិនទាន់បានកំណត់ API Key នៅឡើយទេ</span>
                  </div>
                )}

                <Input
                  type="password"
                  placeholder={
                    provider.has_key
                      ? 'បញ្ចូល API Key ថ្មីដើម្បីផ្លាស់ប្តូរ...'
                      : 'បញ្ចូល API Key...'
                  }
                  value={keys[provider.provider_name] || ''}
                  onChange={(e) =>
                    setKeys((k) => ({
                      ...k,
                      [provider.provider_name]: e.target.value,
                    }))
                  }
                />

                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={testing[provider.provider_name]}
                    onClick={() => handleTest(provider.provider_name)}
                  >
                    <Zap className="w-3.5 h-3.5 text-[#06b6d4]" />
                    <span>សាកល្បង</span>
                  </Button>
                  <Button
                    size="sm"
                    loading={saving[provider.provider_name]}
                    onClick={() => handleSaveKey(provider.provider_name)}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>រក្សាទុក</span>
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
