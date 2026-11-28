import React, { useEffect, useState } from 'react';
import { Share2, Plus, Trash2, Edit2, Calendar, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { SocialContentPlan } from '../../shared/types';

export default function AdminSocialPlanner() {
  const [plans, setPlans] = useState<SocialContentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<'Instagram' | 'Facebook' | 'YouTube'>('Instagram');
  const [caption, setCaption] = useState('');
  const [intendedDate, setIntendedDate] = useState(new Date().toISOString().slice(0, 10));
  const [mediaUrl, setMediaUrl] = useState('/media/houseboat-deck.jpg');
  const [category, setCategory] = useState('Reel / Video');
  const [status, setStatus] = useState<'planned' | 'in_progress' | 'ready' | 'published'>('planned');
  const [publishedUrl, setPublishedUrl] = useState('');
  const [notes, setNotes] = useState('');

  const loadPlans = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ plans: SocialContentPlan[] }>('/api/admin/social-content');
      setPlans(res.plans);
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to load social planner.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleEdit = (plan: SocialContentPlan) => {
    setEditingId(plan.id);
    setTitle(plan.title);
    setPlatform(plan.platform);
    setCaption(plan.caption || '');
    setIntendedDate(plan.intended_date || '');
    setMediaUrl(plan.media_url || '');
    setCategory(plan.category || '');
    setStatus(plan.status);
    setPublishedUrl(plan.published_url || '');
    setNotes(plan.notes || '');
    setFormOpen(true);
  };

  const handleCreateNew = () => {
    setEditingId(null);
    setTitle('');
    setPlatform('Instagram');
    setCaption('');
    setIntendedDate(new Date().toISOString().slice(0, 10));
    setMediaUrl('/media/houseboat-deck.jpg');
    setCategory('Reel / Video');
    setStatus('planned');
    setPublishedUrl('');
    setNotes('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const payload = {
      title,
      platform,
      caption,
      intended_date: intendedDate,
      media_url: mediaUrl,
      category,
      status,
      published_url: publishedUrl || null,
      notes,
    };

    try {
      if (editingId) {
        await apiFetch(`/api/admin/social-content/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage({ type: 'ok', text: 'Social plan updated.' });
      } else {
        await apiFetch('/api/admin/social-content', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage({ type: 'ok', text: 'Social content plan saved.' });
      }
      setFormOpen(false);
      loadPlans();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to save social plan.' });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this social plan?')) return;
    try {
      await apiFetch(`/api/admin/social-content/${id}`, { method: 'DELETE' });
      setMessage({ type: 'ok', text: 'Plan deleted.' });
      loadPlans();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to delete plan.' });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#ECEEEB]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#123F38]">
            <Share2 className="w-4 h-4 text-[#B79A65]" />
            <span>Digital Marketing Strategy</span>
          </div>
          <h1 className="font-serif text-3xl font-light text-[#1F2421] mt-1">
            Social Content Planner
          </h1>
          <p className="text-xs text-[#7A7E78] mt-1">
            Plan, script, and schedule cinematic Dal Lake reels, seasonal stories, and creator collaborations for Instagram and YouTube.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadPlans}
            className="h-9 px-3 border border-[#D5D8D3] text-xs font-medium text-[#1F2421] hover:bg-[#F2F4F1] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleCreateNew}
            className="h-9 px-4 bg-[#123F38] text-white text-xs uppercase tracking-wider hover:bg-[#172B3A] inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#B79A65]" />
            <span>Plan New Post</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 text-xs border ${
            message.type === 'ok'
              ? 'bg-[#123F38]/10 border-[#123F38]/30 text-[#123F38]'
              : 'bg-[#9A3412]/10 border-[#9A3412]/30 text-[#9A3412]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Editor Modal / Panel */}
      {formOpen && (
        <div className="bg-[#FFFFFF] border border-[#B79A65]/40 p-6 shadow-md space-y-4">
          <h2 className="font-serif text-xl text-[#123F38]">
            {editingId ? 'Edit Content Plan' : 'Draft New Social Post / Reel'}
          </h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Post / Reel Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="e.g. Sunrise Shikara Crossing from Dal Lake Gate No. 9"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Platform *
                </label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as any)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Facebook">Facebook</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Draft Caption / Hook
                </label>
                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full p-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="Wake up on the quiet waters. Experience Dal Lake beyond the ordinary..."
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Production Notes &amp; Concept
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="Cinematic slow pans of the Dal Lake morning mist, brass samovar pouring saffron Kahwa..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Target Publish Date
                </label>
                <input
                  type="date"
                  value={intendedDate}
                  onChange={(e) => setIntendedDate(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Content Format / Category
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="Reel / Carousel / Story"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Workflow Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                >
                  <option value="planned">Planned / Idea</option>
                  <option value="in_progress">In Progress</option>
                  <option value="ready">Ready for Publishing</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                className="h-10 px-6 bg-[#123F38] text-white text-xs uppercase tracking-wider hover:bg-[#172B3A] cursor-pointer"
              >
                Save Plan
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-10 px-4 border border-[#D5D8D3] text-xs uppercase tracking-wider hover:bg-[#F2F4F1] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Plans List */}
      <div className="space-y-4">
        {plans.map((p) => (
          <div
            key={p.id}
            className="bg-[#FFFFFF] border border-[#ECEEEB] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase font-semibold text-[#123F38]">
                  {p.platform}
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider ${
                    p.status === 'published'
                      ? 'bg-[#25D366]/15 text-[#123F38] border border-[#25D366]/40'
                      : p.status === 'ready'
                      ? 'bg-[#B79A65]/15 text-[#B79A65]'
                      : 'bg-[#F2F4F1] text-[#7A7E78]'
                  }`}
                >
                  {p.status}
                </span>
                {p.intended_date && (
                  <span className="text-xs text-[#7A7E78] flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#B79A65]" />
                    <span>{p.intended_date}</span>
                  </span>
                )}
              </div>
              <h3 className="font-serif text-lg text-[#1F2421] font-medium">{p.title}</h3>
              {p.caption && <p className="text-xs text-[#6B706B] leading-relaxed">{p.caption}</p>}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleEdit(p)}
                className="h-8 px-3 border border-[#D5D8D3] text-xs hover:bg-[#F2F4F1] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit2 className="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(p.id)}
                className="h-8 px-3 border border-[#D5D8D3] text-xs text-[#9A3412] hover:bg-[#9A3412]/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
