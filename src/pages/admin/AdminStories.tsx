import React, { useEffect, useState } from 'react';
import { Sparkles, Plus, Trash2, Edit2, ShieldCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { CreatorStory, StoryCategory } from '../../shared/types';

export default function AdminStories() {
  const [stories, setStories] = useState<CreatorStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [creatorName, setCreatorName] = useState('');
  const [category, setCategory] = useState<StoryCategory>('Life on the Houseboat');
  const [socialPlatform, setSocialPlatform] = useState<'Instagram' | 'YouTube' | 'Facebook' | 'TikTok'>('Instagram');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('/media/houseboat-deck.jpg');
  const [postUrl, setPostUrl] = useState('');
  const [consentStatus, setConsentStatus] = useState<'approved' | 'pending' | 'revoked'>('approved');
  const [isFeatured, setIsFeatured] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  const loadStories = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ stories: CreatorStory[] }>('/api/admin/stories');
      setStories(res.stories);
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to load stories.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStories();
  }, []);

  const handleEdit = (story: CreatorStory) => {
    setEditingId(story.id);
    setCreatorName(story.creator_name);
    setCategory(story.category);
    setSocialPlatform(story.social_platform);
    setTitle(story.title);
    setCaption(story.caption);
    setMediaUrl(story.media_url);
    setPostUrl(story.post_url || '');
    setConsentStatus(story.consent_status);
    setIsFeatured(Boolean(story.is_featured));
    setSortOrder(story.sort_order);
    setFormOpen(true);
  };

  const handleCreateNew = () => {
    setEditingId(null);
    setCreatorName('');
    setCategory('Life on the Houseboat');
    setSocialPlatform('Instagram');
    setTitle('');
    setCaption('');
    setMediaUrl('/media/houseboat-deck.jpg');
    setPostUrl('');
    setConsentStatus('approved');
    setIsFeatured(true);
    setSortOrder(stories.length);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const payload = {
      creator_name: creatorName,
      category,
      social_platform: socialPlatform,
      title,
      caption,
      media_url: mediaUrl,
      media_type: 'photo',
      post_url: postUrl || null,
      consent_status: consentStatus,
      is_featured: isFeatured ? 1 : 0,
      is_published: 1,
      sort_order: sortOrder,
    };

    try {
      if (editingId) {
        await apiFetch(`/api/admin/stories/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage({ type: 'ok', text: 'Story updated successfully.' });
      } else {
        await apiFetch('/api/admin/stories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage({ type: 'ok', text: 'Story created successfully.' });
      }
      setFormOpen(false);
      loadStories();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to save story.' });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this creator story?')) return;
    try {
      await apiFetch(`/api/admin/stories/${id}`, { method: 'DELETE' });
      setMessage({ type: 'ok', text: 'Story deleted.' });
      loadStories();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to delete story.' });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#ECEEEB]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#123F38]">
            <Sparkles className="w-4 h-4 text-[#B79A65]" />
            <span>Social &amp; Creator Collaborations</span>
          </div>
          <h1 className="font-serif text-3xl font-light text-[#1F2421] mt-1">
            Guest &amp; Creator Stories
          </h1>
          <p className="text-xs text-[#7A7E78] mt-1">
            Manage authorized creator photography, reel embeds, and guest travel diaries published in the "Stories, Moments &amp; Experiences" section.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadStories}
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
            <span>Add Creator Story</span>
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
            {editingId ? 'Edit Story' : 'New Creator Collaboration Story'}
          </h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Creator Name / Handle *
                </label>
                <input
                  type="text"
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="@ayesha.travels or Ayesha Khan"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Social Platform *
                </label>
                <select
                  value={socialPlatform}
                  onChange={(e) => setSocialPlatform(e.target.value as any)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Facebook">Facebook</option>
                  <option value="TikTok">TikTok</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as StoryCategory)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                >
                  <option value="Life on the Houseboat">Life on the Houseboat</option>
                  <option value="Discover Dal Lake">Discover Dal Lake</option>
                  <option value="Creator Visits">Creator Visits</option>
                  <option value="Guest Diaries">Guest Diaries</option>
                  <option value="Behind the Experience">Behind the Experience</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Story Headline / Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="e.g. Dawn Mist on Dal Lake Deck"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Media Image URL *
                </label>
                <input
                  type="text"
                  required
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="/media/houseboat-deck.jpg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                Post Caption / Guest Diary Text *
              </label>
              <textarea
                rows={3}
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full p-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                placeholder="Write the creator's reflections or quote..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#6B706B] mb-1">
                  Original Post / Reel Link (Optional)
                </label>
                <input
                  type="url"
                  value={postUrl}
                  onChange={(e) => setPostUrl(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F7F8F7] border border-[#D5D8D3]"
                  placeholder="https://instagram.com/p/..."
                />
              </div>
              <div className="flex items-center gap-6 pt-4">
                <label className="flex items-center gap-2 text-xs text-[#1F2421] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentStatus === 'approved'}
                    onChange={(e) => setConsentStatus(e.target.checked ? 'approved' : 'pending')}
                  />
                  <span>Creator Consent Verified</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#1F2421] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  <span>Featured on Homepage</span>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                className="h-10 px-6 bg-[#123F38] text-white text-xs uppercase tracking-wider hover:bg-[#172B3A] cursor-pointer"
              >
                Save Story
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

      {/* Stories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {stories.map((story) => (
          <div
            key={story.id}
            className="bg-[#FFFFFF] border border-[#ECEEEB] shadow-sm flex flex-col justify-between overflow-hidden"
          >
            <div>
              <div className="relative aspect-[16/10] overflow-hidden bg-[#1F2421]">
                <img src={story.media_url} alt={story.title} className="w-full h-full object-cover" />
                <div className="absolute top-2 left-2 bg-[#123F38]/90 text-[#F7F3EC] px-2 py-0.5 text-[10px] tracking-wider uppercase">
                  {story.category}
                </div>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#B79A65]">
                  <span className="font-semibold">{story.creator_name}</span>
                  <span className="text-[#7A7E78]">{story.social_platform}</span>
                </div>
                <h3 className="font-serif text-base text-[#1F2421] font-medium leading-snug">{story.title}</h3>
                <p className="text-xs text-[#6B706B] line-clamp-3 leading-relaxed">{story.caption}</p>
              </div>
            </div>

            <div className="p-4 bg-[#F7F8F7] border-t border-[#ECEEEB] flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-[#123F38]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#25D366]" />
                <span className="capitalize">{story.consent_status}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleEdit(story)}
                  className="p-1.5 text-[#6B706B] hover:text-[#123F38] cursor-pointer"
                  title="Edit story"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(story.id)}
                  className="p-1.5 text-[#6B706B] hover:text-[#9A3412] cursor-pointer"
                  title="Delete story"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                {story.post_url && (
                  <a
                    href={story.post_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 text-[#6B706B] hover:text-[#123F38]"
                    title="View live post"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
