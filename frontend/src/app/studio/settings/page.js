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
    description: 'High-quality Khmer (km-KH) neural & standard voice synthesis',
    badge: 'Khmer km-KH Supported',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  elevenlabs: {
    title: 'ElevenLabs Voice AI',
    description: 'AI voice generation and voice cloning',
    badge: 'Limited Khmer Support',
    badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
  openai_whisper: {
    title: 'OpenAI Whisper',
    description: 'Speech-to-text transcription with automatic language detection',
    badge: 'Transcription (Auto-Detect)',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  gemini: {
    title: 'Google Gemini API',
    description: 'Context-aware movie dialogue translation into natural Khmer',
    badge: 'Khmer Translation Supported',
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
      toast.error('Failed to load API provider settings');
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
      toast.success(nextEnabled ? 'Provider enabled' : 'Provider disabled');
    } catch {
      toast.error('Failed to update provider status');
    }
  };

  const handleSaveKey = async (providerName) => {
    const apiKey = keys[providerName];
    if (!apiKey || !apiKey.trim()) {
      toast.error('Please enter an API key');
      return;
    }

    setSaving((s) => ({ ...s, [providerName]: true }));
    try {
      await api.put(`/settings/providers/${providerName}`, {
        api_key: apiKey.trim(),
        is_enabled: true,
      });
      toast.success('API Key saved successfully');
      setKeys((k) => ({ ...k, [providerName]: '' }));
      await fetchProviders();
    } catch {
      toast.error('Failed to save API Key');
    } finally {
      setSaving((s) => ({ ...s, [providerName]: false }));
    }
  };

  const handleTest = async (providerName) => {
    setTesting((t) => ({ ...t, [providerName]: true }));
    try {
      const { data } = await api.post(`/settings/providers/${providerName}/test`);
      toast.success(data.message || 'Connection test passed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Connection test failed');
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
        <h1 className="text-2xl font-bold text-[#f1f5f9]">Settings</h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          Configure AI API keys for transcription, Khmer translation, and voice synthesis
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {providers.map((provider) => {
          const meta = PROVIDER_META[provider.provider_name] || {
            title: provider.provider_name,
            description: '',
            badge: provider.supports_khmer ? 'Khmer Supported' : 'Limited',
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
                    aria-label="Toggle provider"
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
                    <span>Configured: {provider.masked_key}</span>
                  </div>
                )}

                {!provider.has_key && (
                  <div className="flex items-center gap-2 text-xs text-[#f59e0b] bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>No API Key configured yet</span>
                  </div>
                )}

                <Input
                  type="password"
                  placeholder={
                    provider.has_key
                      ? 'Enter new API Key to replace...'
                      : 'Enter API Key...'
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
                    <span>Test</span>
                  </Button>
                  <Button
                    size="sm"
                    loading={saving[provider.provider_name]}
                    onClick={() => handleSaveKey(provider.provider_name)}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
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
