'use client';

import { useEffect, useState } from 'react';
import { Download, Film, Sparkles, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL, UPLOAD_BASE_URL } from '../../../lib/api';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Progress from '../../../components/ui/Progress';

export default function ExportCenterPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');

  const [resolution, setResolution] = useState('1080p');
  const [fps, setFps] = useState(30);
  const [codec, setCodec] = useState('h264');
  const [audioBitrate, setAudioBitrate] = useState('192k');

  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [separateSrt, setSeparateSrt] = useState(true);
  const [includeLogo, setIncludeLogo] = useState(true);
  const [includeAds, setIncludeAds] = useState(true);
  const [includeMusic, setIncludeMusic] = useState(true);
  const [includeSfx, setIncludeSfx] = useState(true);

  const [estimate, setEstimate] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [job, setJob] = useState(null);

  useEffect(() => {
    if (!movieId) {
      setEstimate(null);
      return;
    }
    const loadEstimate = async () => {
      try {
        const { data } = await api.post('/pro-export/estimate', {
          movieId: Number(movieId),
          resolution,
          fps,
          codec,
          audioBitrate,
        });
        setEstimate(data.data || data);
      } catch {
        // ignore
      }
    };
    loadEstimate();
  }, [movieId, resolution, fps, codec, audioBitrate]);

  // Poll job progress if running
  useEffect(() => {
    if (!job?.id || job.status === 'completed' || job.status === 'failed') return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get(`/pro-export/${job.id}`);
        const updated = data.data || data;
        setJob(updated);
      } catch {
        clearInterval(interval);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [job?.id, job?.status]);

  const handleStartExport = async () => {
    if (!projectId || !movieId) {
      toast.error('សូមជ្រើសរើសគម្រោង និងភាពយន្តជាមុនសិន');
      return;
    }
    setExporting(true);
    try {
      const { data } = await api.post('/pro-export', {
        projectId: Number(projectId),
        movieId: Number(movieId),
        resolution,
        fps,
        codec,
        audioBitrate,
        burnSubtitles,
        separateSrt,
        includeLogo,
        includeAds,
        includeMusic,
        includeSfx,
      });
      setJob(data.data || data.job || { id: data.jobId, status: 'queued', progress: 0 });
      toast.success('បានចាប់ផ្តើមនាំចេញភាពយន្ត!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចនាំចេញបានទេ');
    } finally {
      setExporting(false);
    }
  };

  const handleDownload = (format = 'mp4') => {
    if (!job?.id) return;
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : '';
    const fileType = format === 'srt' ? 'srt' : 'video';
    const url = `${API_BASE_URL}/pro-export/${job.id}/download?type=${fileType}${
      token ? `&token=${encodeURIComponent(token)}` : ''
    }`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <Download className="w-6 h-6 text-[#3b82f6]" />
          <span>មជ្ឈមណ្ឌលនាំចេញ (Export Studio)</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          នាំចេញភាពយន្តភាសាខ្មែរពេញលេញជាមួយ Logo, ភ្លេង, SFX, ពាណិជ្ជកម្ម និងអក្សររត់ខ្មែរ
        </p>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Settings */}
        <Card
          className="lg:col-span-7"
          header={<span className="text-sm font-semibold">ការកំណត់គុណភាពវីដេអូ</span>}
        >
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Resolution</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                >
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="2k">2K QHD</option>
                  <option value="4k">4K Ultra HD</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">FPS</label>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                >
                  <option value={24}>24 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Codec</label>
                <select
                  value={codec}
                  onChange={(e) => setCodec(e.target.value)}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                >
                  <option value="h264">H.264 (MP4)</option>
                  <option value="h265">H.265 (HEVC)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Audio Bitrate</label>
                <select
                  value={audioBitrate}
                  onChange={(e) => setAudioBitrate(e.target.value)}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                >
                  <option value="128k">128 kbps</option>
                  <option value="192k">192 kbps</option>
                  <option value="320k">320 kbps</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                ['ដុតអក្សររត់ខ្មែរ (Burn Subtitles)', burnSubtitles, setBurnSubtitles],
                ['បង្កើតឯកសារ .SRT ដាច់ដោយឡែក', separateSrt, setSeparateSrt],
                ['រួមបញ្ចូល Logo & Watermark', includeLogo, setIncludeLogo],
                ['រួមបញ្ចូលវីដេអូពាណិជ្ជកម្ម (Ads)', includeAds, setIncludeAds],
                ['រួមបញ្ចូលភ្លេងផ្ទៃក្រោយ (Music)', includeMusic, setIncludeMusic],
                ['រួមបញ្ចូល Sound Effects (SFX)', includeSfx, setIncludeSfx],
              ].map(([label, val, setter]) => (
                <label
                  key={label}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] cursor-pointer"
                >
                  <span className="text-[#cbd5e1]">{label}</span>
                  <input
                    type="checkbox"
                    checked={val}
                    onChange={(e) => setter(e.target.checked)}
                    className="accent-[#3b82f6]"
                  />
                </label>
              ))}
            </div>
          </div>
        </Card>

        {/* Summary & Progress */}
        <Card
          className="lg:col-span-5"
          header={<span className="text-sm font-semibold">សង្ខេប & ទាញយក</span>}
        >
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0d1225] border border-[#1e2d4a] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">គុណភាព៖</span>
                <span className="text-[#f1f5f9] font-semibold">
                  {resolution.toUpperCase()} • {fps}fps • {codec.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">ទំហំប៉ាន់ស្មាន៖</span>
                <span className="text-[#06b6d4] font-semibold">
                  {estimate?.estimatedMb || estimate?.estimatedSizeMb
                    ? `${estimate.estimatedMb || estimate.estimatedSizeMb} MB`
                    : '—'}
                </span>
              </div>
            </div>

            <Button
              size="lg"
              loading={exporting}
              disabled={!movieId}
              onClick={handleStartExport}
              className="w-full"
            >
              <Sparkles className="w-4 h-4" />
              <span>ចាប់ផ្តើមនាំចេញភាពយន្ត (Start Export)</span>
            </Button>

            {job && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <Progress
                  value={job.progress || 0}
                  label={`ស្ថានភាព៖ ${job.status}`}
                />
                {job.status === 'completed' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-[#10b981]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>ការនាំចេញបានបញ្ចប់ដោយជោគជ័យ!</span>
                    </div>
                    {job.output_path && (
                      <video
                        src={`${UPLOAD_BASE_URL}/${job.output_path.replace(/^\/?uploads\//, '')}`}
                        controls
                        className="w-full rounded-xl border border-[#1e2d4a]"
                      />
                    )}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => handleDownload('mp4')}
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>ទាញយក MP4</span>
                      </Button>
                      {separateSrt && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDownload('srt')}
                        >
                          <span>ទាញយក .SRT</span>
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
