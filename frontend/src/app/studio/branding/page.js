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
import api from '../../../lib/api';
import ProjectMovieSelector from '../../../components/projects/ProjectMovieSelector';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const POSITION_PRESETS = {
  'top-left': { x: 5, y: 8, label: 'Top-Left' },
  'top-right': { x: 80, y: 8, label: 'Top-Right' },
  'bottom-left': { x: 5, y: 80, label: 'Bottom-Left' },
  'bottom-right': { x: 80, y: 80, label: 'Bottom-Right' },
  custom: { x: 50, y: 50, label: 'Custom (Drag)' },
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
  const [adLabelText, setAdLabelText] = useState('Sponsored Ad');
  const [savingAd, setSavingAd] = useState(false);

  // Promo element state
  const [promoType, setPromoType] = useState('text');
  const [promoTitle, setPromoTitle] = useState('Promo Overlay');
  const [promoContent, setPromoContent] = useState('Subscribe for more Khmer-dubbed movies!');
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
    if (!movieId) return toast.error('Please select a movie first');
    if (!logoFile) return toast.error('Please select a Logo image (PNG/JPG/SVG)');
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
      toast.success('Logo & Watermark saved!');
      setLogoFile(null);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save Logo');
    } finally {
      setSavingLogo(false);
    }
  };

  const handleUploadAd = async (e) => {
    e.preventDefault();
    if (!movieId) return toast.error('Please select a movie first');
    if (!adFile) return toast.error('Please select an advertisement video');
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
      toast.success('Advertisement video added!');
      setAdFile(null);
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add advertisement');
    } finally {
      setSavingAd(false);
    }
  };

  const handleSavePromo = async (e) => {
    e.preventDefault();
    if (!movieId) return toast.error('Please select a movie first');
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
      toast.success('Promotional overlay saved!');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save overlay');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleDeleteBranding = async (id) => {
    try {
      await api.delete(`/branding/overlay/${id}`);
      toast.success('Deleted');
      await loadData();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleDeleteAd = async (id) => {
    try {
      await api.delete(`/branding/ads/${id}`);
      toast.success('Advertisement deleted');
      await loadData();
    } catch {
      toast.error('Failed to delete advertisement');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <Award className="w-6 h-6 text-[#8b5cf6]" />
          <span>Branding & Ads</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          Add channel Logos, Watermarks, Advertisement Videos, QR Codes, and Promotional Overlays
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
          <Card className="lg:col-span-7" header={<span className="text-sm font-semibold">Logo Position Preview (Drag inside frame)</span>}>
            <div
              ref={previewRef}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
              className="relative aspect-video rounded-xl bg-gradient-to-br from-[#0a0e1a] to-[#1a2035] border border-[#1e2d4a] overflow-hidden select-none"
            >
              <div className="absolute inset-0 flex items-center justify-center text-xs text-[#64748b]">
                Video Frame (16:9) — Drag Logo to reposition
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

          <Card className="lg:col-span-5" header={<span className="text-sm font-semibold">Logo Settings</span>}>
            <form onSubmit={handleSaveLogo} className="space-y-3.5">
              <Input
                label="Logo Name"
                value={logoName}
                onChange={(e) => setLogoName(e.target.value)}
              />
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Logo Image (PNG / JPG / SVG)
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
                  <label className="block text-xs text-[#94a3b8] mb-1">Position Preset</label>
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
                    <option value="none">None</option>
                    <option value="fade">Fade In/Out</option>
                    <option value="slide">Slide</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex justify-between text-xs text-[#94a3b8]">
                    <span>Scale</span>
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
                    <span>Opacity</span>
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
                  label="Start Time (sec)"
                  value={startTime}
                  onChange={(e) => setStartTime(Number(e.target.value))}
                />
                <Input
                  type="number"
                  label="End Time (empty = full)"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>

              <Button type="submit" loading={savingLogo} className="w-full">
                <Save className="w-4 h-4" />
                <span>Save Logo & Watermark</span>
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'ads' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card header={<span className="text-sm font-semibold">Upload Advertisement Clip</span>}>
            <form onSubmit={handleUploadAd} className="space-y-4">
              <Input
                label="Ad Title"
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
              />
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Ad Video (.mp4, .mov, .webm)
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
                  <label className="block text-xs text-[#94a3b8] mb-1">Placement</label>
                  <select
                    value={adPlacement}
                    onChange={(e) => setAdPlacement(e.target.value)}
                    className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-sm outline-none"
                  >
                    <option value="start">Start (Pre-roll)</option>
                    <option value="timestamp">Mid-roll (Timestamp)</option>
                    <option value="end">End (Post-roll)</option>
                  </select>
                </div>
                {adPlacement === 'timestamp' && (
                  <Input
                    type="number"
                    label="Insert At (sec)"
                    value={adInsertAt}
                    onChange={(e) => setAdInsertAt(Number(e.target.value))}
                  />
                )}
              </div>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-xs">
                <span>Show Ad Label ({adLabelText})</span>
                <input
                  type="checkbox"
                  checked={adLabel}
                  onChange={(e) => setAdLabel(e.target.checked)}
                  className="accent-[#3b82f6]"
                />
              </label>
              <Button type="submit" loading={savingAd} className="w-full">
                <Upload className="w-4 h-4" />
                <span>Add Advertisement Clip</span>
              </Button>
            </form>
          </Card>

          <Card header={<span className="text-sm font-semibold">Advertisement Clips ({adClips.length})</span>}>
            {adClips.length === 0 ? (
              <p className="text-sm text-[#94a3b8] py-8 text-center">
                No advertisement clips added yet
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
                        Placement: {ad.placement} {ad.placement === 'timestamp' ? `@ ${ad.insert_at}s` : ''}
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
          <Card header={<span className="text-sm font-semibold">Add Promotional Element (Promo / QR / Subscribe)</span>}>
            <form onSubmit={handleSavePromo} className="space-y-4">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Element Type</label>
                <select
                  value={promoType}
                  onChange={(e) => setPromoType(e.target.value)}
                  className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="text">Text Overlay</option>
                  <option value="subscribe">Subscribe / Follow Animation</option>
                  <option value="social">Social Media Links</option>
                  <option value="url">Website URL</option>
                  <option value="qr">QR Code Overlay</option>
                </select>
              </div>
              <Input
                label="Name"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
              />
              <Input
                label="Content / URL / Text"
                icon={promoType === 'qr' ? QrCode : Type}
                value={promoContent}
                onChange={(e) => setPromoContent(e.target.value)}
              />
              <Button type="submit" loading={savingPromo} className="w-full">
                <Save className="w-4 h-4" />
                <span>Save Promotional Element</span>
              </Button>
            </form>
          </Card>

          <Card header={<span className="text-sm font-semibold">All Branding Elements ({brandingItems.length})</span>}>
            {brandingItems.length === 0 ? (
              <p className="text-sm text-[#94a3b8] py-8 text-center">
                No branding elements yet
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
