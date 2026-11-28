import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, ImagePlus, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import type { MediaAsset } from '../../shared/types';

export default function AdminMedia() {
  const { can } = useAuth();
  const { refreshSite } = useSite();
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [altText, setAltText] = useState('');
  const [category, setCategory] = useState('Rooms');
  const [focalPoint, setFocalPoint] = useState('center');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ assets: MediaAsset[] }>('/api/admin/media');
      setAssets(res.assets);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setFeedback({ type: 'err', text: 'Select a JPG, PNG, WebP, or AVIF image file to upload.' });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('alt_text', altText.trim() || file.name);
      fd.append('category', category);
      fd.append('focal_point', focalPoint);

      await apiFetch('/api/admin/media/upload', { method: 'POST', body: fd });
      if (fileRef.current) fileRef.current.value = '';
      setAltText('');
      setFeedback({ type: 'ok', text: 'Authentic property photograph uploaded and published to gallery.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const setAsHero = async (asset: MediaAsset) => {
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          hero_media_url: asset.url,
          hero_is_placeholder: asset.is_placeholder,
        }),
      });
      setFeedback({ type: 'ok', text: `Set "${asset.alt_text}" as the homepage hero image.` });
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const copyUrl = (asset: MediaAsset) => {
    navigator.clipboard?.writeText(asset.url);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#1F2421]">Media Library</h2>
        <p className="text-xs text-[#6B706B] mt-0.5">
          Upload authentic property photography (JPG, PNG, WebP, AVIF up to 8 MB) to replace visual-reference plates across
          the public website.
        </p>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 text-xs border flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {can('media:write') && (
        <form onSubmit={handleUpload} className="bg-white border border-[#E4E6E3] p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
            <ImagePlus className="w-4 h-4 text-[#293B32]" />
            Upload Authentic Property Photo
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Image File</label>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                required
                className="w-full text-xs border border-[#D4D8D2] p-1.5 bg-[#FAFBF9]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Alt Text / Caption</label>
              <input
                type="text"
                required
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Courtyard Deluxe Suite facing Zabarwan hills"
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Gallery Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                <option value="Architecture">Architecture</option>
                <option value="Rooms">Rooms</option>
                <option value="Dining">Dining</option>
                <option value="Experiences">Experiences</option>
                <option value="Interiors">Interiors</option>
                <option value="Kashmir">Kashmir</option>
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Focal Point</label>
              <select
                value={focalPoint}
                onChange={(e) => setFocalPoint(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="h-9 px-4 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] disabled:opacity-50 cursor-pointer"
          >
            {uploading ? 'Uploading…' : 'Upload Image'}
          </button>
        </form>
      )}

      {/* Assets Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[#6B706B]">Loading media library…</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => (
            <div key={asset.id} className="bg-white border border-[#E4E6E3] overflow-hidden flex flex-col">
              <div className="aspect-[16/10] bg-[#EEE8DC] relative overflow-hidden">
                <img
                  src={asset.url}
                  alt={asset.alt_text}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: asset.focal_point || 'center' }}
                />
                <span
                  className={`absolute top-2 left-2 px-2 py-0.5 text-[10px] font-medium border ${
                    asset.is_placeholder
                      ? 'bg-white/90 text-[#6B706B] border-[#D4D8D2]'
                      : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                  }`}
                >
                  {asset.is_placeholder ? 'Visual Reference' : 'Uploaded Photo'}
                </span>
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#6B706B]">{asset.category}</div>
                  <div className="font-medium text-[#1F2421] mt-0.5 line-clamp-2">{asset.alt_text}</div>
                  <div className="font-mono text-[10px] text-[#7A7E78] mt-1 truncate">{asset.url}</div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#ECEEEB]">
                  <button
                    type="button"
                    onClick={() => copyUrl(asset)}
                    className="flex-1 h-8 px-2 border border-[#D4D8D2] hover:border-[#293B32] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedId === asset.id ? <Check className="w-3 h-3 text-[#065F46]" /> : <Copy className="w-3 h-3" />}
                    {copiedId === asset.id ? 'Copied' : 'Copy URL'}
                  </button>
                  {can('cms:write') && (
                    <button
                      type="button"
                      onClick={() => setAsHero(asset)}
                      className="flex-1 h-8 px-2 bg-[#293B32] text-white hover:bg-[#1F2E27] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Set Hero
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
