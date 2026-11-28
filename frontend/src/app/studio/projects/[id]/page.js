'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Upload,
  AudioLines,
  FileText,
  Languages,
  Users,
  Mic,
  Sliders,
  Download,
  CheckCircle2,
  Film,
  Globe,
  Clock,
  Play,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL, UPLOAD_BASE_URL } from '../../../../lib/api';
import { PROCESSING_STEPS, TRANSLATION_STYLES } from '../../../../lib/constants';
import Card from '../../../../components/ui/Card';
import Badge from '../../../../components/ui/Badge';
import Button from '../../../../components/ui/Button';
import Spinner from '../../../../components/ui/Spinner';
import Progress from '../../../../components/ui/Progress';
import Modal from '../../../../components/ui/Modal';
import MovieUploader from '../../../../components/upload/MovieUploader';

const STEP_ICONS = {
  upload: Upload,
  extract: AudioLines,
  transcribe: FileText,
  translate: Languages,
  characters: Users,
  voice: Mic,
  sync: Sliders,
  export: Download,
};

const STATUS_STEP_INDEX = {
  uploaded: 1,
  extracting: 1,
  transcribing: 2,
  translating: 3,
  generating_tts: 5,
  mixing: 6,
  exporting: 7,
  completed: 8,
};

export default function ProjectDetailPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState([]);
  const [liveProgress, setLiveProgress] = useState(null);
  const [triggeringStep, setTriggeringStep] = useState('');
  const [translationStyle, setTranslationStyle] = useState('natural');

  // Export Modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportResolution, setExportResolution] = useState('original');
  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [exportFormat, setExportFormat] = useState('mp4');
  const [exporting, setExporting] = useState(false);
  const [exportJob, setExportJob] = useState(null);

  const loadProject = useCallback(async () => {
    try {
      const { data } = await api.get(`/projects/${id}`);
      setProject(data.project);
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចទាញយកគម្រោងបានទេ');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadProject();
  }, [id, loadProject]);

  const primaryMovie = project?.movies?.[0] || null;

  // Connect SSE stream for live progress
  useEffect(() => {
    if (!primaryMovie?.id) return;
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : '';
    const streamUrl = `${API_BASE_URL}/movies/${primaryMovie.id}/stream${
      token ? `?token=${encodeURIComponent(token)}` : ''
    }`;

    const es = new EventSource(streamUrl);
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.jobs) setJobs(payload.jobs);
        if (typeof payload.progress === 'number') {
          setLiveProgress({
            progress: payload.progress,
            step: payload.jobType || payload.status,
            message: payload.message || '',
          });
        }
        if (payload.status === 'completed' || payload.status === 'error') {
          loadProject();
        }
      } catch {
        // ignore malformed SSE
      }
    };
    es.onerror = () => {
      es.close();
    };

    return () => es.close();
  }, [primaryMovie?.id, loadProject]);

  const runPipelineStep = async (endpoint, label, body = {}) => {
    if (!primaryMovie?.id) {
      toast.error('សូមផ្ទុកឡើងភាពយន្តជាមុនសិន');
      return;
    }
    setTriggeringStep(endpoint);
    try {
      await api.post(`/movies/${primaryMovie.id}/${endpoint}`, body);
      toast.success(`បានចាប់ផ្តើម៖ ${label}`);
      await loadProject();
    } catch (err) {
      toast.error(err.response?.data?.message || `បរាជ័យក្នុងការចាប់ផ្តើម ${label}`);
    } finally {
      setTriggeringStep('');
    }
  };

  const handleStartExport = async () => {
    if (!primaryMovie?.id) return;
    setExporting(true);
    try {
      const { data } = await api.post('/export', {
        projectId: project.id,
        movieId: primaryMovie.id,
        options: {
          resolution: exportResolution,
          burnSubtitles,
          format: exportFormat,
        },
      });
      setExportJob(
        data.data ||
          data.exportJob ||
          data.job || { id: data.jobId, status: 'queued' }
      );
      toast.success('បានដាក់សំណើនាំចេញភាពយន្ត!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចនាំចេញបានទេ');
    } finally {
      setExporting(false);
    }
  };

  const handleDownload = (jobId, format) => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : '';
    const url = `${API_BASE_URL}/export/${jobId}/download?format=${format}${
      token ? `&token=${encodeURIComponent(token)}` : ''
    }`;
    window.open(url, '_blank');
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Spinner size="lg" />
        <p className="text-sm text-[#94a3b8]">កំពុងផ្ទុកព័ត៌មានគម្រោង...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <Card className="text-center py-12">
        <p className="text-[#f1f5f9] font-semibold mb-3">រកមិនឃើញគម្រោងទេ</p>
        <Link href="/studio/projects">
          <Button variant="secondary">ត្រឡប់ទៅបញ្ជីគម្រោង</Button>
        </Link>
      </Card>
    );
  }

  const activeStepIndex = primaryMovie
    ? STATUS_STEP_INDEX[primaryMovie.status] ?? 1
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/studio/projects">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>ត្រឡប់</span>
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-[#f1f5f9]">
                {project.name}
              </h1>
              <Badge status={project.status} />
            </div>
            {project.description && (
              <p className="text-xs text-[#94a3b8] mt-1">{project.description}</p>
            )}
          </div>
        </div>

        {primaryMovie && (
          <Button onClick={() => setExportOpen(true)}>
            <Download className="w-4 h-4" />
            <span>នាំចេញភាពយន្តខ្មែរ</span>
          </Button>
        )}
      </div>

      {/* 8-Step Pipeline */}
      <Card
        header={
          <div className="flex items-center justify-between w-full">
            <span className="text-sm font-semibold text-[#f1f5f9]">
              ដំណើរការបញ្ចូលសំឡេង AI ខ្មែរ (8 ជំហាន)
            </span>
            {liveProgress && (
              <span className="text-xs text-[#06b6d4]">
                {liveProgress.message || `${liveProgress.step}: ${liveProgress.progress}%`}
              </span>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {PROCESSING_STEPS.map((step, index) => {
              const Icon = STEP_ICONS[step.id] || Film;
              const isCompleted = index < activeStepIndex;
              const isCurrent = index === activeStepIndex;
              return (
                <div
                  key={step.id}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    isCompleted
                      ? 'bg-[#10b981]/10 border-[#10b981]/40'
                      : isCurrent
                      ? 'bg-[#3b82f6]/15 border-[#3b82f6]/50 shadow-glow'
                      : 'bg-[#0d1225] border-[#1e2d4a]'
                  }`}
                >
                  <div className="flex justify-center mb-2">
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-[#10b981]" />
                    ) : (
                      <Icon
                        className={`w-5 h-5 ${
                          isCurrent ? 'text-[#3b82f6]' : 'text-[#64748b]'
                        }`}
                      />
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#f1f5f9] leading-snug">
                    {step.label}
                  </p>
                  <div className="mt-2 flex justify-center">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isCompleted
                          ? 'bg-[#10b981]'
                          : isCurrent
                          ? 'bg-[#3b82f6] animate-pulse'
                          : 'bg-[#334155]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {liveProgress && (
            <Progress
              value={liveProgress.progress}
              label={`កំពុងដំណើរការ (${liveProgress.step})`}
            />
          )}
        </div>
      </Card>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-2"
          header={
            <span className="text-sm font-semibold text-[#f1f5f9]">
              {primaryMovie ? 'ការមើលភាពយន្តជាមុន' : 'ផ្ទុកឡើងភាពយន្ត'}
            </span>
          }
        >
          {primaryMovie ? (
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden bg-black border border-[#1e2d4a]">
                <video
                  src={`${UPLOAD_BASE_URL}/movies/${primaryMovie.stored_filename}`}
                  controls
                  className="w-full max-h-[420px]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8]">
                <span>ឯកសារ៖ {primaryMovie.original_filename}</span>
                <Badge status={primaryMovie.status} />
              </div>

              {/* Pipeline Action Controls */}
              <div className="pt-3 border-t border-white/[0.06] space-y-3">
                <p className="text-xs font-semibold text-[#cbd5e1]">
                  បញ្ជាដំណើរការ AI តាមជំហាន៖
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={triggeringStep === 'extract'}
                    onClick={() => runPipelineStep('extract', 'ដកស្រង់សំឡេង')}
                  >
                    <AudioLines className="w-3.5 h-3.5 text-[#06b6d4]" />
                    <span>១. ដកស្រង់សំឡេង</span>
                  </Button>

                  <Button
                    size="sm"
                    variant="secondary"
                    loading={triggeringStep === 'transcribe'}
                    onClick={() => runPipelineStep('transcribe', 'ចម្លងអត្ថបទ (Whisper)')}
                  >
                    <FileText className="w-3.5 h-3.5 text-[#3b82f6]" />
                    <span>២. ចម្លងអត្ថបទ</span>
                  </Button>

                  <select
                    value={translationStyle}
                    onChange={(e) => setTranslationStyle(e.target.value)}
                    className="rounded-lg bg-[#0d1225] border border-[#1e2d4a] text-xs text-[#f1f5f9] px-2.5 py-1.5 outline-none"
                  >
                    {TRANSLATION_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>

                  <Button
                    size="sm"
                    variant="secondary"
                    loading={triggeringStep === 'translate'}
                    onClick={() =>
                      runPipelineStep('translate', 'បកប្រែជាភាសាខ្មែរ', {
                        style: translationStyle,
                      })
                    }
                  >
                    <Languages className="w-3.5 h-3.5 text-[#8b5cf6]" />
                    <span>៣. បកប្រែជាខ្មែរ</span>
                  </Button>

                  <Button
                    size="sm"
                    loading={triggeringStep === 'tts'}
                    onClick={() => runPipelineStep('tts', 'បង្កើតសំឡេង AI ខ្មែរ')}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>៤. បង្កើតសំឡេងខ្មែរ</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <MovieUploader
              projectId={project.id}
              onUploadSuccess={() => loadProject()}
            />
          )}
        </Card>

        <div className="space-y-6">
          <Card
            header={
              <span className="text-sm font-semibold text-[#f1f5f9]">
                ស្ថិតិរហ័ស
              </span>
            }
          >
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-[#94a3b8] inline-flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#06b6d4]" />
                  ភាសាដើម
                </span>
                <span className="text-[#f1f5f9] font-medium">
                  {project.source_language || 'auto'} → ខ្មែរ
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <span className="text-[#94a3b8] inline-flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#3b82f6]" />
                  បន្ទាត់សន្ទនា
                </span>
                <span className="text-[#f1f5f9] font-medium">
                  {project.translated_dialogues || 0} /{' '}
                  {project.total_dialogues || 0}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#94a3b8] inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#8b5cf6]" />
                  ទំហំឯកសារ
                </span>
                <span className="text-[#f1f5f9] font-medium">
                  {primaryMovie?.file_size
                    ? `${(primaryMovie.file_size / (1024 * 1024)).toFixed(2)} MB`
                    : '—'}
                </span>
              </div>
            </div>
          </Card>

          <Card
            header={
              <span className="text-sm font-semibold text-[#f1f5f9]">
                ឧបករណ៍កែសម្រួលលម្អិត
              </span>
            }
          >
            <div className="space-y-2.5">
              <Link href={`/studio/translate?movieId=${primaryMovie?.id || ''}`} className="block">
                <Button variant="secondary" className="w-full justify-start">
                  <Languages className="w-4 h-4 text-[#3b82f6]" />
                  <span>បកប្រែជាភាសាខ្មែរ</span>
                </Button>
              </Link>
              <Link href={`/studio/characters?movieId=${primaryMovie?.id || ''}`} className="block">
                <Button variant="secondary" className="w-full justify-start">
                  <Users className="w-4 h-4 text-[#8b5cf6]" />
                  <span>គ្រប់គ្រងតួអង្គ និងសំឡេង</span>
                </Button>
              </Link>
              <Link href={`/studio/voice-studio?movieId=${primaryMovie?.id || ''}`} className="block">
                <Button variant="secondary" className="w-full justify-start">
                  <Mic className="w-4 h-4 text-[#06b6d4]" />
                  <span>ស្ទូឌីយោសំឡេង AI</span>
                </Button>
              </Link>
              <Link href={`/studio/subtitles?movieId=${primaryMovie?.id || ''}`} className="block">
                <Button variant="secondary" className="w-full justify-start">
                  <FileText className="w-4 h-4 text-[#10b981]" />
                  <span>កែសម្រួល Subtitle</span>
                </Button>
              </Link>
              <Link href={`/studio/timeline?movieId=${primaryMovie?.id || ''}`} className="block">
                <Button variant="secondary" className="w-full justify-start">
                  <Sliders className="w-4 h-4 text-[#f59e0b]" />
                  <span>Audio Timeline</span>
                </Button>
              </Link>
            </div>
          </Card>

          {jobs.length > 0 && (
            <Card
              header={
                <span className="text-sm font-semibold text-[#f1f5f9]">
                  កំណត់ត្រាដំណើរការ
                </span>
              }
            >
              <div className="space-y-2 text-xs">
                {jobs.slice(0, 5).map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between py-1.5 border-b border-white/[0.05] last:border-none"
                  >
                    <span className="text-[#cbd5e1]">{j.job_type}</span>
                    <Badge status={j.status === 'failed' ? 'error' : j.status === 'running' ? 'processing' : j.status} />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Export Modal */}
      <Modal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        title="នាំចេញភាពយន្តភាសាខ្មែរ"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
              គុណភាពវីដេអូ (Resolution)
            </label>
            <select
              value={exportResolution}
              onChange={(e) => setExportResolution(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
            >
              <option value="original">ដើម (Original)</option>
              <option value="720p">HD 720p</option>
              <option value="1080p">Full HD 1080p</option>
              <option value="4k">Ultra HD 4K</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
              ប្រភេទឯកសារនាំចេញ
            </label>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value)}
              className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
            >
              <option value="mp4">វីដេអូ MP4 (សំឡេងខ្មែរ)</option>
              <option value="mp3">តែសំឡេងខ្មែរ (Khmer Voice Only MP3)</option>
              <option value="srt">អក្សររត់ខ្មែរ (SRT)</option>
              <option value="vtt">អក្សររត់ខ្មែរ (VTT)</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] cursor-pointer">
            <span className="text-sm text-[#f1f5f9]">
              ដុតអក្សររត់ខ្មែរចូលវីដេអូ (Burn Khmer Subtitles)
            </span>
            <input
              type="checkbox"
              checked={burnSubtitles}
              onChange={(e) => setBurnSubtitles(e.target.checked)}
              className="w-4 h-4 accent-[#3b82f6]"
            />
          </label>

          {exportJob && (
            <div className="p-3.5 rounded-xl bg-[#10b981]/10 border border-[#10b981]/30 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#34d399] font-medium">
                  ស្ថានភាព៖ {exportJob.status}
                </span>
                <Sparkles className="w-4 h-4 text-[#34d399]" />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {['mp4', 'srt', 'vtt', 'mp3'].map((fmt) => (
                  <Button
                    key={fmt}
                    size="sm"
                    variant="secondary"
                    onClick={() => handleDownload(exportJob.id, fmt)}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{fmt.toUpperCase()}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setExportOpen(false)}>
              បិទ
            </Button>
            <Button loading={exporting} onClick={handleStartExport}>
              <Download className="w-4 h-4" />
              <span>ចាប់ផ្តើមនាំចេញ</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
