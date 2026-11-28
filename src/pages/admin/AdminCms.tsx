import React, { useEffect, useState } from 'react';
import { Check, Database, FileText, Mail, MessageSquare, Plus, Trash2, UtensilsCrossed, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import type { FaqItem, HotelSettings, WebsitePageRecord } from '../../shared/types';

interface CmsPayload {
  settings: HotelSettings;
  pages: WebsitePageRecord[];
  dining: any[];
  experiences: any[];
  faqs: FaqItem[];
  enquiries: any[];
  diningEnquiries: any[];
}

type TabKey = 'branding' | 'pages' | 'dining' | 'faqs' | 'enquiries';

export default function AdminCms() {
  const { can } = useAuth();
  const { refreshSite } = useSite();
  const [tab, setTab] = useState<TabKey>('branding');
  const [data, setData] = useState<CmsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Settings form state
  const [form, setForm] = useState<Partial<HotelSettings>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  // Page editor state
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDesc, setSeoDesc] = useState('');
  const [pageJsonText, setPageJsonText] = useState('{}');

  // Dining add state
  const [dishCategory, setDishCategory] = useState('Kashmiri Heritage');
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishPriceInr, setDishPriceInr] = useState('650');
  const [dishMeal, setDishMeal] = useState('Dinner');

  // FAQ add state
  const [faqCategory, setFaqCategory] = useState('Reservations');
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  // Demo confirmation state (no window.confirm)
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<CmsPayload>('/api/admin/cms');
      setData(res);
      setForm(res.settings);
      if (res.pages.length > 0 && !selectedSlug) {
        selectPage(res.pages[0]);
      } else if (selectedSlug) {
        const match = res.pages.find((p) => p.slug === selectedSlug);
        if (match) selectPage(match);
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectPage = (p: WebsitePageRecord) => {
    setSelectedSlug(p.slug);
    setSeoTitle(p.seo_title || '');
    setSeoDesc(p.seo_description || '');
    try {
      const parsed = JSON.parse(p.draft_json || p.published_json || '{}');
      setPageJsonText(JSON.stringify(parsed, null, 2));
    } catch {
      setPageJsonText(p.draft_json || '{}');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setFeedback({ type: 'ok', text: 'Hotel branding, contact details, and site settings updated live.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSavingSettings(false);
    }
  };

  const savePage = async (publish: boolean) => {
    try {
      const parsed = JSON.parse(pageJsonText);
      await apiFetch(`/api/admin/cms/pages/${selectedSlug}`, {
        method: 'PUT',
        body: JSON.stringify({
          seo_title: seoTitle,
          seo_description: seoDesc,
          content: parsed,
          publish,
        }),
      });
      setFeedback({
        type: 'ok',
        text: publish
          ? `Page "${selectedSlug}" published to the live website.`
          : `Draft saved for page "${selectedSlug}".`,
      });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Invalid JSON content.' });
    }
  };

  const addDish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/cms/dining', {
        method: 'POST',
        body: JSON.stringify({
          category: dishCategory.trim(),
          name: dishName.trim(),
          description: dishDesc.trim(),
          dietary_tags: [],
          price_paise: dishPriceInr ? Math.round(Number(dishPriceInr) * 100) : null,
          meal_period: dishMeal,
        }),
      });
      setDishName('');
      setDishDesc('');
      setFeedback({ type: 'ok', text: 'Dining menu item added.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const deleteDish = async (id: number) => {
    await apiFetch(`/api/admin/cms/dining/${id}`, { method: 'DELETE' });
    await load();
    await refreshSite();
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/cms/faqs', {
        method: 'POST',
        body: JSON.stringify({
          category: faqCategory.trim(),
          question: faqQuestion.trim(),
          answer: faqAnswer.trim(),
        }),
      });
      setFaqQuestion('');
      setFaqAnswer('');
      setFeedback({ type: 'ok', text: 'FAQ published.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const deleteFaq = async (id: number) => {
    await apiFetch(`/api/admin/cms/faqs/${id}`, { method: 'DELETE' });
    await load();
    await refreshSite();
  };

  const handleClearDemo = async () => {
    try {
      await apiFetch('/api/admin/cms/clear-demo', { method: 'POST' });
      setConfirmClearDemo(false);
      setFeedback({ type: 'ok', text: 'Demonstration catalog entries cleared.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleReseedDemo = async () => {
    try {
      await apiFetch('/api/admin/cms/reseed-demo', { method: 'POST' });
      setFeedback({ type: 'ok', text: 'Demonstration catalog restored.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  if (loading || !data) {
    return <div className="py-12 text-center text-xs text-[#6B706B]">Loading Website CMS…</div>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-[#1F2421]">Website & Content Management</h2>
        <p className="text-xs text-[#6B706B] mt-0.5">
          Rename the property globally, edit homepage hero messaging, manage dining menus & FAQs, and review guest enquiries.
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E4E6E3]">
        {[
          { key: 'branding', label: 'Branding & Property Settings', icon: Database },
          { key: 'pages', label: `Page Copy (${data.pages.length})`, icon: FileText },
          { key: 'dining', label: `Dining Menu (${data.dining.length})`, icon: UtensilsCrossed },
          { key: 'faqs', label: `FAQs (${data.faqs.length})`, icon: MessageSquare },
          { key: 'enquiries', label: `Enquiries (${data.enquiries.length + data.diningEnquiries.length})`, icon: Mail },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as TabKey)}
              className={`px-4 py-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                tab === t.key
                  ? 'border-[#293B32] text-[#293B32] bg-white'
                  : 'border-transparent text-[#6B706B] hover:text-[#1F2421]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BRANDING & SETTINGS */}
      {tab === 'branding' && (
        <div className="space-y-6">
          <form onSubmit={saveSettings} className="bg-white border border-[#E4E6E3] p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Hotel Brand Name (Editable Everywhere)</label>
                <input
                  type="text"
                  required
                  value={form.hotel_name || ''}
                  onChange={(e) => setForm({ ...form, hotel_name: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Tagline</label>
                <input
                  type="text"
                  value={form.tagline || ''}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Homepage Hero Headline</label>
                <input
                  type="text"
                  value={form.hero_headline || ''}
                  onChange={(e) => setForm({ ...form, hero_headline: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Hero Media URL</label>
                <input
                  type="text"
                  value={form.hero_media_url || ''}
                  onChange={(e) => setForm({ ...form, hero_media_url: e.target.value })}
                  className="w-full h-9 px-3 font-mono border border-[#D4D8D2]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#3F4541] mb-1">Homepage Hero Subheadline</label>
              <textarea
                rows={2}
                value={form.hero_subheadline || ''}
                onChange={(e) => setForm({ ...form, hero_subheadline: e.target.value })}
                className="w-full p-2.5 border border-[#D4D8D2]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#ECEEEB]">
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Location Label</label>
                <input
                  type="text"
                  value={form.location_label || ''}
                  onChange={(e) => setForm({ ...form, location_label: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Phone</label>
                <input
                  type="text"
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Reservations Email</label>
                <input
                  type="email"
                  value={form.email || ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium text-[#3F4541] mb-1">Street Address</label>
                <input
                  type="text"
                  value={form.address || ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={form.whatsapp || ''}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Check-in Time</label>
                <input
                  type="text"
                  value={form.check_in_time || ''}
                  onChange={(e) => setForm({ ...form, check_in_time: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Check-out Time</label>
                <input
                  type="text"
                  value={form.check_out_time || ''}
                  onChange={(e) => setForm({ ...form, check_out_time: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D8D2]"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.is_demo_notice_visible)}
                    onChange={(e) => setForm({ ...form, is_demo_notice_visible: e.target.checked ? 1 : 0 })}
                  />
                  <span>Show visual-reference notice on public site</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Airport Transfer Summary</label>
                <textarea
                  rows={2}
                  value={form.airport_transfer_info || ''}
                  onChange={(e) => setForm({ ...form, airport_transfer_info: e.target.value })}
                  className="w-full p-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">Footer Editorial Note</label>
                <textarea
                  rows={2}
                  value={form.footer_note || ''}
                  onChange={(e) => setForm({ ...form, footer_note: e.target.value })}
                  className="w-full p-2.5 border border-[#D4D8D2]"
                />
              </div>
            </div>

            {can('cms:write') && (
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="h-9 px-5 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingSettings ? 'Publishing…' : 'Save & Publish Property Settings'}
                </button>
              </div>
            )}
          </form>

          {/* Demo Catalog Controls */}
          {can('settings:write') && (
            <div className="bg-white border border-[#E4E6E3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2421]">Demonstration Seed Data Controls</h3>
                <p className="text-[#6B706B] mt-0.5">
                  Clear flagged sample catalog items when onboarding real property details, or restore the sample catalog.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleReseedDemo}
                  className="h-9 px-3.5 border border-[#D4D8D2] hover:border-[#293B32] text-[#3F4541] cursor-pointer"
                >
                  Reseed Sample Catalog
                </button>
                {!confirmClearDemo ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearDemo(true)}
                    className="h-9 px-3.5 border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    Clear Demo Data
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleClearDemo}
                      className="h-9 px-3.5 bg-[#991B1B] text-white font-medium cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearDemo(false)}
                      className="h-9 px-2.5 border border-[#D4D8D2] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DRAFT / PUBLISH PAGE CONTENT */}
      {tab === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <div className="bg-white border border-[#E4E6E3] divide-y divide-[#ECEEEB]">
            {data.pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => selectPage(p)}
                className={`w-full text-left px-4 py-3 text-xs transition-colors cursor-pointer ${
                  selectedSlug === p.slug ? 'bg-[#293B32] text-white' : 'hover:bg-[#FAFBF9] text-[#1F2421]'
                }`}
              >
                <div className="font-medium">{p.title}</div>
                <div className={`text-[11px] font-mono ${selectedSlug === p.slug ? 'text-white/75' : 'text-[#6B706B]'}`}>
                  /{p.slug} · {p.status}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-3 bg-white border border-[#E4E6E3] p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">SEO Title</label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#3F4541] mb-1">SEO Meta Description</label>
                <input
                  type="text"
                  value={seoDesc}
                  onChange={(e) => setSeoDesc(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#3F4541] mb-1">Structured Page Content (JSON)</label>
              <textarea
                rows={14}
                value={pageJsonText}
                onChange={(e) => setPageJsonText(e.target.value)}
                className="w-full p-3 font-mono text-[11px] border border-[#D4D8D2]"
              />
            </div>
            {can('cms:write') && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => savePage(false)}
                  className="h-9 px-4 border border-[#293B32] text-[#293B32] font-medium hover:bg-[#F2F4F1] cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => savePage(true)}
                  className="h-9 px-5 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
                >
                  Publish Live
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DINING MENU */}
      {tab === 'dining' && (
        <div className="space-y-5">
          {can('cms:write') && (
            <form onSubmit={addDish} className="bg-white border border-[#E4E6E3] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs items-end">
              <div>
                <label className="block text-[#6B706B] mb-1">Category</label>
                <input
                  type="text"
                  required
                  value={dishCategory}
                  onChange={(e) => setDishCategory(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block text-[#6B706B] mb-1">Dish Name</label>
                <input
                  type="text"
                  required
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  placeholder="Rogan Josh"
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[#6B706B] mb-1">Description</label>
                <input
                  type="text"
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  placeholder="Slow-braised with Kashmiri saffron & dry ginger"
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block text-[#6B706B] mb-1">Price (INR)</label>
                <input
                  type="number"
                  value={dishPriceInr}
                  onChange={(e) => setDishPriceInr(e.target.value)}
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Dish
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E4E6E3] divide-y divide-[#F2F4F1] text-xs">
            {data.dining.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-[#1F2421]">
                    {item.name} <span className="text-[#6B706B] font-normal">· {item.category} ({item.meal_period})</span>
                  </div>
                  <div className="text-[#6B706B] mt-0.5">{item.description}</div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-medium tabular-nums">{formatINR(item.price_paise)}</span>
                  {can('cms:write') && (
                    <button
                      type="button"
                      onClick={() => deleteDish(item.id)}
                      className="p-1 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FAQs */}
      {tab === 'faqs' && (
        <div className="space-y-5">
          {can('cms:write') && (
            <form onSubmit={addFaq} className="bg-white border border-[#E4E6E3] p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={faqCategory}
                  onChange={(e) => setFaqCategory(e.target.value)}
                  placeholder="Category"
                  className="h-9 px-2.5 border border-[#D4D8D2]"
                />
                <input
                  type="text"
                  required
                  value={faqQuestion}
                  onChange={(e) => setFaqQuestion(e.target.value)}
                  placeholder="Guest question"
                  className="sm:col-span-2 h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <textarea
                rows={2}
                required
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder="Accurate, helpful answer"
                className="w-full p-2.5 border border-[#D4D8D2]"
              />
              <button
                type="submit"
                className="h-9 px-4 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
              >
                Add FAQ
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E4E6E3] divide-y divide-[#F2F4F1] text-xs">
            {data.faqs.map((f) => (
              <div key={f.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#6B706B]">{f.category}</div>
                  <div className="font-medium text-[#1F2421] mt-0.5">{f.question}</div>
                  <div className="text-[#6B706B] mt-1 leading-relaxed">{f.answer}</div>
                </div>
                {can('cms:write') && (
                  <button
                    type="button"
                    onClick={() => deleteFaq(f.id)}
                    className="p-1 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: ENQUIRIES INBOX */}
      {tab === 'enquiries' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white border border-[#E4E6E3] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#1F2421]">Contact Enquiries ({data.enquiries.length})</h3>
            {data.enquiries.length === 0 ? (
              <p className="text-[#6B706B]">No contact form submissions yet.</p>
            ) : (
              <div className="divide-y divide-[#F2F4F1]">
                {data.enquiries.map((e) => (
                  <div key={e.id} className="py-3 space-y-1">
                    <div className="flex justify-between font-medium text-[#1F2421]">
                      <span>{e.name}</span>
                      <span className="text-[11px] text-[#6B706B]">{e.created_at}</span>
                    </div>
                    <div className="text-[#6B706B]">
                      {e.email} {e.phone ? `· ${e.phone}` : ''}
                    </div>
                    <div className="font-medium text-[#293B32]">{e.subject}</div>
                    <p className="text-[#3F4541] leading-relaxed">{e.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E4E6E3] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#1F2421]">Dining Table Requests ({data.diningEnquiries.length})</h3>
            {data.diningEnquiries.length === 0 ? (
              <p className="text-[#6B706B]">No dining reservations or private Wazwan requests yet.</p>
            ) : (
              <div className="divide-y divide-[#F2F4F1]">
                {data.diningEnquiries.map((d) => (
                  <div key={d.id} className="py-3 space-y-1">
                    <div className="flex justify-between font-medium text-[#1F2421]">
                      <span>
                        {d.guest_name} · {d.guests_count} guests
                      </span>
                      <span className="text-[11px] text-[#6B706B]">
                        {d.preferred_date} ({d.meal_period})
                      </span>
                    </div>
                    <div className="text-[#6B706B]">
                      {d.email} · {d.phone}
                    </div>
                    {d.notes && <p className="text-[#3F4541]">{d.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
