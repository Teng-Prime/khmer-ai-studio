'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Link2,
  Search,
  Download,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  Film,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

export default function ImportByUrlPage() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [folderName, setFolderName] = useState('Imported');
  const [inspecting, setInspecting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dubbing, setDubbing] = useState(false);

  const [inspected, setInspected] = useState(null);
  const [selectedFormat, setSelectedFormat] = useState('');
  const [inspectError, setInspectError] = useState('');
  const [importedItem, setImportedItem] = useState(null);

  const handleInspect = async (e) => {
    e.preventDefault();
    if (!url.trim()) {
      toast.error('Please enter a movie URL');
      return;
    }
    setInspecting(true);
    setInspectError('');
    setInspected(null);
    setImportedItem(null);

    try {
      const { data } = await api.post('/library/import-url/inspect', {
        url: url.trim(),
      });
      const info = data.data || data;
      setInspected(info);
      const formats = info.formats || info.availableFormats || [];
      if (formats.length > 0) {
        setSelectedFormat(formats[0].url || formats[0].format || '');
      }
      toast.success('URL inspected successfully!');
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'This URL is unsupported or not authorized for import';
      setInspectError(msg);
      toast.error(msg);
    } finally {
      setInspecting(false);
    }
  };

  const handleImport = async () => {
    if (!inspected) return;
    setImporting(true);
    try {
      const { data } = await api.post('/library/import-url', {
        url: url.trim(),
        downloadUrl: selectedFormat || inspected.downloadUrl || url.trim(),
        title: inspected.title || 'Imported Movie',
        folderName: folderName.trim() || 'Imported',
        source: inspected.source || 'direct_url',
        license: inspected.license,
        attribution: inspected.attribution,
        originalLanguage: inspected.originalLanguage || 'auto',
      });
      const item = data.data || data.libraryItem || data;
      setImportedItem(item);
      toast.success('Movie imported successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to import movie');
    } finally {
      setImporting(false);
    }
  };

  const handleStartDubbing = async () => {
    if (!importedItem?.id) return;
    setDubbing(true);
    try {
      const { data } = await api.post(
        `/library/${importedItem.id}/start-khmer-dubbing`
      );
      const projectId = data.data?.projectId || data.projectId;
      toast.success('Started Khmer dubbing pipeline!');
      if (projectId) router.push(`/studio/projects/${projectId}`);
      else router.push('/studio/library');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start dubbing');
    } finally {
      setDubbing(false);
    }
  };

  const formats = inspected?.formats || inspected?.availableFormats || [];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <Link2 className="w-6 h-6 text-[#3b82f6]" />
          <span>Import by URL</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          Paste a URL from Internet Archive, Wikimedia Commons, or a direct video link (.mp4, .mov, .mkv, .webm)
        </p>
      </div>

      <Card>
        <form onSubmit={handleInspect} className="space-y-4">
          <Input
            icon={Link2}
            label="Movie URL"
            placeholder="https://archive.org/details/... or https://example.com/movie.mp4"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
          <div className="flex justify-end">
            <Button type="submit" loading={inspecting}>
              <Search className="w-4 h-4" />
              <span>Inspect URL</span>
            </Button>
          </div>
        </form>
      </Card>

      {inspectError && (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 flex items-start gap-3 text-sm text-red-400">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to import from this URL</p>
            <p className="text-xs mt-1">{inspectError}</p>
          </div>
        </div>
      )}

      {inspected && (
        <Card
          header={
            <div className="flex items-center justify-between w-full">
              <span className="text-sm font-semibold text-[#f1f5f9]">
                URL Inspection Result
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="w-3.5 h-3.5" />
                {inspected.license || 'Authorized'}
              </span>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-24 h-16 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex items-center justify-center shrink-0 overflow-hidden">
                {inspected.posterUrl || inspected.thumbnail ? (
                  <img
                    src={inspected.posterUrl || inspected.thumbnail}
                    alt={inspected.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Film className="w-6 h-6 text-[#3b82f6]" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[#f1f5f9]">
                  {inspected.title || 'Untitled Video'}
                </h3>
                <p className="text-xs text-[#94a3b8] mt-1">
                  Source: {inspected.source || 'direct_url'}
                </p>
                {inspected.attribution && (
                  <p className="text-xs text-[#64748b] mt-1">
                    Attribution: {inspected.attribution}
                  </p>
                )}
              </div>
            </div>

            {formats.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                  Select Video Format (MP4 / MOV / MKV / WEBM)
                </label>
                <select
                  value={selectedFormat}
                  onChange={(e) => setSelectedFormat(e.target.value)}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
                >
                  {formats.map((f, idx) => (
                    <option key={idx} value={f.url || f.format}>
                      {f.label || f.format || f.url}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Input
              label="Library Folder"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g. Action, Korean, Public Domain"
            />

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {!importedItem ? (
                <Button loading={importing} onClick={handleImport}>
                  <Download className="w-4 h-4" />
                  <span>Import Movie</span>
                </Button>
              ) : (
                <Button loading={dubbing} onClick={handleStartDubbing}>
                  <Sparkles className="w-4 h-4" />
                  <span>Start Khmer Dubbing</span>
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
