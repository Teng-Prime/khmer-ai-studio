'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Image as ImageIcon,
  Megaphone,
  Type,
  Upload,
  Trash2,
  Save,
  QrCode,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { UPLOAD_BASE_URL } from '../../../lib/api';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const POSITION_PRESETS = {
  'top-left': { x: 5, y: 8, label: 'លើ-ឆ្វេង' },
  'top-right': { x: 80, y: 8, label: 'លើ-ស្តាំ' },
  'bottom-left': { x: 5, y: 80, label: 'ក្រោម-ឆ្វេង' },
  'bottom-right': { x: 80, y: 80, label: 'ក្រោម-ស្តាំ' },
  custom: { x: 50, y: 50, label: 'ផ្ទាល់ខ្លួន (Drag)' },
};

export default function BrandingPage() {
  const [projectId, setProjectId] = useState('');
  const [movieId, setMovieId] = useState('');
  const [tab, setTab] = useState('logo');

  const [brandingItems, setBrandingItems] = useState([]);
  const [adClips, setAdClips] = useState([]);

  // Logo & Watermark state
  const [logoFile, setLogoFile] = useState(null);
  const [logoName, setLogoName] = useState('Channel Logo');
  const [preset, setPreset] = useState('top-right');
  const [posX, setPosX] = useState(80);
  const [posY, setPosY] = useState(8);
  const [scale, setScale] = useState(1.0);
  const [opacity, setOpacity] = useState(0.9);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState('');
  const [entrance, setEntrance] = useState('fade');
  const [exitEffect, setExitEffect] = useState('fade');
  const [savingLogo, setSavingLogo] = useState(false);

  // Dragging inside preview
  const previewRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  // Ad clip state
  const [adFile, setAdFile] = useState(null);
  const [adTitle, setAdTitle] = useState('Sponsor Ad');
  const [adPlacement, setAdPlacement] = useState('start');
  const [adInsertAt, setAdInsertAt] = useState(0);
  const [adLabel, setAdLabel] = useState(true);
  const [adLabelText, setAdLabelText] = useState('ពាណិជ្ជកម្ម (Ad)');
  const [savingAd, setSavingAd] = useState(false);

  // Promo element state
  const [promoType, setPromoType] = useState('text');
  const [promoTitle, setPromoTitle] = useState('Promo Overlay');
  const [promoContent, setPromoContent] = useState('ចុច Subscribe ដើម្បីទស្សនាភាពយន្តខ្មែរថ្មីៗ!');
  const [savingPromo, setSavingPromo] = useState(false);

  const loadData = useCallback(async () => {
    if (!movieId) return;
    try {
      const { data } = await api.get(`/branding/movie/${movieId}`);
      const payload = data.data || {};
      setBrandingItems(payload.overlays || payload.items || []);
      setAdClips(payload.ads || []);
    } catch {
      // ignore
    }
  }, [movieId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePresetChange = (val) => {
    setPreset(val);
    if (POSITION_PRESETS[val]) {
      setPosX(POSITION_PRESETS[val].x);
      setPosY(POSITION_PRESETS[val].y);
    }
  };

  const handlePreviewPointerMove = (e) => {
    if (!dragging || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));
    setPreset('custom');
    setPosX(Math.round(x));
    setPosY(Math.round(y));
  };

  const handleSaveLogo = async (e) => {
    e.preventDefault();
    if (!movieId) return toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
    if (!logoFile) return toast.error('សូមជ្រើសរើសរូបភាព Logo (PNG/JPG/SVG)');
    setSavingLogo(true);
    try {
      const fd = new FormData();
      fd.append('movieId', movieId);
      fd.append('type', 'logo');
      fd.append('name', logoName);
      fd.append('position_preset', preset);
      fd.append('pos_x', String(posX));
      fd.append('pos_y', String(posY));
      fd.append('scale', String(scale));
      fd.append('opacity', String(opacity));
      fd.append('start_time', String(startTime));
      if (endTime !== '') fd.append('end_time', String(endTime));
      fd.append('entrance_effect', entrance);
      fd.append('exit_effect', exitEffect);
      fd.append('file', logoFile);

      await api.post('/branding/overlay', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('រក្សាទុក Logo & Watermark ជោគជ័យ!');
      setLogoFile(null);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចរក្សាទុក Logo បានទេ');
    } finally {
      setSavingLogo(false);
    }
  };

  const handleUploadAd = async (e) => {
    e.preventDefault();
    if (!movieId) return toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
    if (!adFile) return toast.error('សូមជ្រើសរើសវីដេអូពាណិជ្ជកម្ម');
    setSavingAd(true);
    try {
      const fd = new FormData();
      fd.append('movieId', movieId);
      fd.append('title', adTitle);
      fd.append('placement', adPlacement);
      fd.append('insert_at', String(adInsertAt));
      fd.append('show_ad_label', String(adLabel));
      fd.append('ad_label_text', adLabelText);
      fd.append('file', adFile);

      await api.post('/branding/ads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('បន្ថែមវីដេអូពាណិជ្ជកម្មជោគជ័យ!');
      setAdFile(null);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចបន្ថែមពាណិជ្ជកម្មបានទេ');
    } finally {
      setSavingAd(false);
    }
  };

  const handleSavePromo = async (e) => {
    e.preventDefault();
    if (!movieId) return toast.error('សូមជ្រើសរើសភាពយន្តជាមុនសិន');
    setSavingPromo(true);
    try {
      await api.post('/branding/overlay', {
        movieId: Number(movieId),
        type: promoType,
        name: promoTitle,
        text_content: promoContent,
        position_preset: 'bottom-left',
        pos_x: 5,
        pos_y: 82,
      });
      toast.success('រក្សាទុកធាតុផ្សព្វផ្សាយជោគជ័យ!');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'មិនអាចរក្សាទុកបានទេ');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleDeleteBranding = async (id) => {
    try {
      await api.delete(`/branding/overlay/${id}`);
      toast.success('លុបជោគជ័យ');
      await loadData();
    } catch {
      toast.error('មិនអាចលុបបានទេ');
    }
  };

  const handleDeleteAd = async (id) => {
    try {
      await api.delete(`/branding/ads/${id}`);
      toast.success('លុបពាណិជ្ជកម្មជោគជ័យ');
      await loadData();
    } catch {
      toast.error('មិនអាចលុបបានទេ');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <Award className="w-6 h-6 text-[#8b5cf6]" />
          <span>ស្លាកសញ្ញា & ពាណិជ្ជកម្ម (Branding & Ads)</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          ដាក់ Logo, Watermark, វីដេអូពាណិជ្ជកម្ម (Ad Clips), QR Code និងធាតុផ្សព្វផ្សាយលើភាពយន្ត
        </p>
      </div>

      <ProjectMovieSelector
        selectedProjectId={projectId}
        selectedMovieId={movieId}
        onSelectProject={setProjectId}
        onSelectMovie={(id) => setMovieId(id)}
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'logo', label: 'Logo & Watermark', icon: ImageIcon },
          { id: 'ads', label: 'Advertisement Video', icon: Megaphone },
          { id: 'promo', label: 'Promotional Elements', icon: Type },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                tab === t.id
                  ? 'bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-white shadow-glow'
                  : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'logo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7" header={<span className="text-sm font-semibold">កំណត់ទីតាំង Logo (Drag inside frame)</span>}>
            <div
              ref={previewRef}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
              className="relative aspect-video rounded-xl bg-gradient-to-br from-[#0a0e1a] to-[#1a2035] border border-[#1e2d4a] overflow-hidden select-none"
            >
              <div className="absolute inset-0 flex items-center justify-center text-xs text-[#64748b]">
                ផ្ទៃវីដេអូគំរូ (16:9) — អូស Logo ដើម្បីផ្លាស់ប្តូរទីតាំង
              </div>
              <div
                onPointerDown={() => setDragging(true)}
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  opacity,
                  transform: `scale(${scale})`,
                }}
                className="absolute cursor-move px-3 py-1.5 rounded-lg bg-[#3b82f6]/30 border border-[#3b82f6] text-xs font-bold text-white shadow-glow"
              >
                {logoName || 'LOGO'}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-5" header={<span className="text-sm font-semibold">ការកំណត់ Logo</span>}>
            <form onSubmit={handleSaveLogo} className="space-y-3.5">
              <Input
                label="ឈ្មោះ Logo"
                value={logoName}
                onChange={(e) => setLogoName(e.target.value)}
              />
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  រូបភាព Logo (PNG / JPG / SVG)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#94a3b8] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#3b82f6] file:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94a3b8] mb-1">ទីតាំងគំរូ</label>
                  <select
                    value={preset}
                    onChange={(e) => handlePresetChange(e.target.value)}
                    className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-xs outline-none"
                  >
                    {Object.entries(POSITION_PRESETS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94a3b8] mb-1">Animation</label>
                  <select
                    value={entrance}
                    onChange={(e) => {
                      setEntrance(e.target.value);
                      setExitEffect(e.target.value);
                    }}
                    className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-xs outline-none"
                  >
                    <option value="none">គ្មាន</option>
                    <option value="fade">Fade In/Out</option>
                    <option value="slide">Slide</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex justify-between text-xs text-[#94a3b8]">
                    <span>ទំហំ (Scale)</span>
                    <span>{scale}x</span>
                  </label>
                  <input
                    type="range"
                    min="0.3"
                    max="2.5"
                    step="0.1"
                    value={scale}
                    onChange={(e) => setScale(Number(e.target.value))}
                    className="w-full accent-[#3b82f6]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-[#94a3b8]">
                    <span>ភាពថ្លា (Opacity)</span>
                    <span>{Math.round(opacity * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-full accent-[#8b5cf6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  label="ចាប់ផ្តើម (វិនាទី)"
                  value={startTime}
                  onChange={(e) => setStartTime(Number(e.target.value))}
                />
                <Input
                  type="number"
                  label="បញ្ចប់ (ទទេ=ទាំងអស់)"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>

              <Button type="submit" loading={savingLogo} className="w-full">
                <Save className="w-4 h-4" />
                <span>រក្សាទុក Logo & Watermark</span>
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'ads' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card header={<span className="text-sm font-semibold">ផ្ទុកឡើងវីដេអូពាណិជ្ជកម្ម (Ad Clip)</span>}>
            <form onSubmit={handleUploadAd} className="space-y-4">
              <Input
                label="ចំណងជើងពាណិជ្ជកម្ម"
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
              />
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  វីដេអូពាណិជ្ជកម្ម (.mp4, .mov, .webm)
                </label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setAdFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#94a3b8] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#8b5cf6] file:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94a3b8] mb-1">ទីតាំងដាក់ (Placement)</label>
                  <select
                    value={adPlacement}
                    onChange={(e) => setAdPlacement(e.target.value)}
                    className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                  >
                    <option value="start">ដើមវីដេអូ (Start / Pre-roll)</option>
                    <option value="timestamp">កណ្តាលវីដេអូ (Timestamp)</option>
                    <option value="end">ចុងវីដេអូ (End / Post-roll)</option>
                  </select>
                </div>
                {adPlacement === 'timestamp' && (
                  <Input
                    type="number"
                    label="វិនាទី (Insert At)"
                    value={adInsertAt}
                    onChange={(e) => setAdInsertAt(Number(e.target.value))}
                  />
                )}
              </div>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-xs">
                <span>បង្ហាញស្លាកពាណិជ្ជកម្ម ({adLabelText})</span>
                <input
                  type="checkbox"
                  checked={adLabel}
                  onChange={(e) => setAdLabel(e.target.checked)}
                  className="accent-[#3b82f6]"
                />
              </label>
              <Button type="submit" loading={savingAd} className="w-full">
                <Upload className="w-4 h-4" />
                <span>បន្ថែមវីដេអូពាណិជ្ជកម្ម</span>
              </Button>
            </form>
          </Card>

          <Card header={<span className="text-sm font-semibold">បញ្ជីពាណិជ្ជកម្ម ({adClips.length})</span>}>
            {adClips.length === 0 ? (
              <p className="text-sm text-[#94a3b8] py-8 text-center">
                មិនទាន់មានវីដេអូពាណិជ្ជកម្មទេ
              </p>
            ) : (
              <div className="space-y-3">
                {adClips.map((ad) => (
                  <div
                    key={ad.id}
                    className="p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#f1f5f9]">{ad.title}</p>
                      <p className="text-xs text-[#94a3b8]">
                        ទីតាំង: {ad.placement} {ad.placement === 'timestamp' ? `@ ${ad.insert_at}s` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteAd(ad.id)}
                      className="p-2 rounded-lg text-[#94a3b8] hover:text-[#ef4444]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'promo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card header={<span className="text-sm font-semibold">បន្ថែមធាតុផ្សព្វផ្សាយ (Promo / QR / Subscribe)</span>}>
            <form onSubmit={handleSavePromo} className="space-y-4">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">ប្រភេទធាតុ</label>
                <select
                  value={promoType}
                  onChange={(e) => setPromoType(e.target.value)}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="text">អក្សរផ្សព្វផ្សាយ (Text Overlay)</option>
                  <option value="subscribe">ប៊ូតុង Subscribe / Follow</option>
                  <option value="social">តំណបណ្តាញសង្គម (Social Media)</option>
                  <option value="url">គេហទំព័រ (Website URL)</option>
                  <option value="qr">QR Code Overlay</option>
                </select>
              </div>
              <Input
                label="ឈ្មោះ"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
              />
              <Input
                label="ខ្លឹមសារ / URL / អត្ថបទ"
                icon={promoType === 'qr' ? QrCode : Type}
                value={promoContent}
                onChange={(e) => setPromoContent(e.target.value)}
              />
              <Button type="submit" loading={savingPromo} className="w-full">
                <Save className="w-4 h-4" />
                <span>រក្សាទុកធាតុផ្សព្វផ្សាយ</span>
              </Button>
            </form>
          </Card>

          <Card header={<span className="text-sm font-semibold">ធាតុ Branding ទាំងអស់ ({brandingItems.length})</span>}>
            {brandingItems.length === 0 ? (
              <p className="text-sm text-[#94a3b8] py-8 text-center">
                មិនទាន់មានធាតុ Branding ទេ
              </p>
            ) : (
              <div className="space-y-2.5">
                {brandingItems.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#f1f5f9] truncate">
                        {b.name} ({b.type})
                      </p>
                      <p className="text-xs text-[#94a3b8] truncate">
                        {b.text_content || b.position_preset}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteBranding(b.id)}
                      className="p-2 rounded-lg text-[#94a3b8] hover:text-[#ef4444]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
