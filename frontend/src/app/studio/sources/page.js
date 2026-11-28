'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Globe,
  Plus,
  Zap,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Modal from '../../../components/ui/Modal';
import Spinner from '../../../components/ui/Spinner';

export default function WebsiteSourcesPage() {
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState(null);
  const [addOpen, setAddOpen] = useState(false);

  // Add Source Form
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [sourceType, setSourceType] = useState('public_domain');
  const [apiKey, setApiKey] = useState('');
  const [permitsImport, setPermitsImport] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSources = useCallback(async () => {
    try {
      const { data } = await api.get('/sources');
      setSources(data.data || data.sources || []);
    } catch {
      toast.error('មិនអាចទាញយកបញ្ជីប្រភពគេហទំព័របានទេ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const handleToggle = async (source) => {
    try {
      await api.post(`/sources/${source.id}/toggle`);
      setSources((prev) =>
        prev.map((s) =>
          s.id === source.id ? { ...s, is_enabled: !s.is_enabled } : s
        )
      );
      toast.success(
        source.is_enabled ? 'បានបិទប្រភព' : 'បានបើកដំណើរការប្រភព'
      );
    } catch {
      toast.error('មិនអាចផ្លាស់ប្តូរស្ថានភាពបានទេ');
    }
  };

  const handleTest = async (id) => {
    setTestingId(id);
    try {
      const { data } = await api.post(`/sources/${id}/test`);
      toast.success(data.message || 'ការតភ្ជាប់ជោគជ័យ!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'ការសាកល្បងបរាជ័យ');
    } finally {
      setTestingId(null);
    }
  };

  const handleAddSource = async (e) => {
    e.preventDefault();
    if (!name.trim() || !baseUrl.trim()) {
      toast.error('សូមបញ្ចូលឈ្មោះ និង URL');
      return;
    }
    setSaving(true);
    try {
      await api.post('/sources', {
        name: name.trim(),
        display_name: name.trim(),
        base_url: baseUrl.trim(),
        source_type: sourceType,
        api_key: apiKey.trim() || undefined,
        permits_import: permitsImport,
      });
      toast.success('បន្ថែមប្រភពថ្មីជោគជ័យ!');
      setAddOpen(false);
      setName('');
      setBaseUrl('');
      setApiKey('');
      await loadSources();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចបន្ថែមប្រភពបានទេ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
            <Globe className="w-6 h-6 text-[#06b6d4]" />
            <span>ប្រភពគេហទំព័រ (Website Sources)</span>
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            គ្រប់គ្រងគេហទំព័រ និង API ដែលបានភ្ជាប់សម្រាប់ស្វែងរក និងនាំចូលភាពយន្តស្របច្បាប់
          </p>
        </div>

        <Button onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>បន្ថែមប្រភពថ្មី</span>
        </Button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {sources.map((src) => (
            <Card
              key={src.id}
              header={
                <div className="flex items-center justify-between w-full gap-3">
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-[#06b6d4]" />
                    <span className="text-sm font-semibold text-[#f1f5f9]">
                      {src.display_name || src.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle(src)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      src.is_enabled ? 'bg-[#3b82f6]' : 'bg-[#1e2d4a]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        src.is_enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              }
            >
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-[#cbd5e1]">
                    ប្រភេទ៖ {src.source_type}
                  </span>
                  {src.permits_import ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      អនុញ្ញាតនាំចូល (Authorized)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Metadata Only
                    </span>
                  )}
                </div>

                {src.base_url && (
                  <p className="text-[#94a3b8] truncate">URL: {src.base_url}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                  <span className="inline-flex items-center gap-1.5 text-[#94a3b8]">
                    <KeyRound className="w-3.5 h-3.5" />
                    {src.masked_api_key ||
                      src.masked_key ||
                      (src.has_api_key || src.has_key ? '••••••••' : 'មិនត្រូវការ Key')}
                  </span>

                  <Button
                    size="sm"
                    variant="secondary"
                    loading={testingId === src.id}
                    onClick={() => handleTest(src.id)}
                  >
                    <Zap className="w-3.5 h-3.5 text-[#06b6d4]" />
                    <span>Test Connection</span>
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="បន្ថែមប្រភពគេហទំព័រថ្មី"
      >
        <form onSubmit={handleAddSource} className="space-y-4">
          <Input
            label="ឈ្មោះប្រភព *"
            placeholder="ឧ. Open Video Archive"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Base URL *"
            placeholder="https://example.org"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            required
          />
          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
              ប្រភេទប្រភព
            </label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
            >
              <option value="public_domain">Public Domain</option>
              <option value="creative_commons">Creative Commons</option>
              <option value="direct_url">Direct URL</option>
              <option value="metadata_api">Metadata API</option>
            </select>
          </div>
          <Input
            type="password"
            label="API Key (ប្រសិនបើមាន)"
            placeholder="••••••••"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <label className="flex items-center justify-between p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] cursor-pointer">
            <span className="text-sm text-[#f1f5f9]">
              អនុញ្ញាតនាំចូលវីដេអូ (Permits Import)
            </span>
            <input
              type="checkbox"
              checked={permitsImport}
              onChange={(e) => setPermitsImport(e.target.checked)}
              className="w-4 h-4 accent-[#3b82f6]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              បោះបង់
            </Button>
            <Button type="submit" loading={saving}>
              រក្សាទុកប្រភព
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
