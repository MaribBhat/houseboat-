import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import type { Promotion } from '../../shared/types';

export default function AdminOffers() {
  const { can } = useAuth();
  const { refreshSite } = useSite();
  const [offers, setOffers] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create state
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [offerType, setOfferType] = useState('Seasonal Escape');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent_bps' | 'fixed_paise'>('percent_bps');
  const [discountInput, setDiscountInput] = useState('10');
  const [minNights, setMinNights] = useState(2);
  const [usageLimit, setUsageLimit] = useState('');
  const [terms, setTerms] = useState('Valid on direct website bookings only.');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ offers: Promotion[] }>('/api/admin/offers');
      setOffers(res.offers);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleActive = async (id: number) => {
    try {
      await apiFetch(`/api/admin/offers/${id}/toggle`, { method: 'PATCH' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const createOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/offers', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          offer_type: offerType.trim(),
          description: description.trim(),
          discount_type: discountType,
          discount_value: Math.round(Number(discountInput) * 100),
          min_nights: minNights,
          usage_limit: usageLimit ? Number(usageLimit) : null,
          terms: terms.trim(),
          is_public: 1,
          is_active: 1,
        }),
      });
      setShowCreate(false);
      setCode('');
      setTitle('');
      setDescription('');
      setFeedback({ type: 'ok', text: 'Promotional offer created and live in booking engine.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2421]">Offers & Promotional Codes</h2>
          <p className="text-xs text-[#6B706B] mt-0.5">
            Direct booking discounts validated server-side during quote calculation and checkout.
          </p>
        </div>
        {can('offers:write') && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-[#293B32] hover:bg-[#1F2E27] text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Offer / Coupon
          </button>
        )}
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

      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">Loading offers…</div>
        ) : (
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                <th className="py-3 px-4 font-medium">Promo Code</th>
                <th className="py-3 px-4 font-medium">Title & Type</th>
                <th className="py-3 px-4 font-medium">Discount</th>
                <th className="py-3 px-4 font-medium">Min Nights</th>
                <th className="py-3 px-4 font-medium">Usage</th>
                <th className="py-3 px-4 font-medium">Status</th>
                {can('offers:write') && <th className="py-3 px-4 font-medium text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1]">
              {offers.map((o) => (
                <tr key={o.id} className="hover:bg-[#FAFBF9]">
                  <td className="py-3 px-4 font-mono font-semibold text-[#293B32]">{o.code}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#1F2421]">{o.title}</div>
                    <div className="text-[11px] text-[#6B706B]">{o.offer_type}</div>
                  </td>
                  <td className="py-3 px-4 font-medium text-[#1F2421]">
                    {o.discount_type === 'percent_bps'
                      ? `${(o.discount_value / 100).toFixed(0)}% off`
                      : `${formatINR(o.discount_value)} off`}
                  </td>
                  <td className="py-3 px-4 text-[#3F4541]">{o.min_nights}N</td>
                  <td className="py-3 px-4 text-[#3F4541]">
                    {o.usage_count} / {o.usage_limit ?? '∞'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[11px] border ${
                        o.is_active
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]'
                      }`}
                    >
                      {o.is_active ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  {can('offers:write') && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(o.id)}
                        className="px-2.5 py-1 border border-[#D4D8D2] hover:border-[#293B32] text-[#293B32] cursor-pointer"
                      >
                        {o.is_active ? 'Pause' : 'Activate'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40" onClick={() => setShowCreate(false)} />
          <div className="relative z-10 w-full max-w-lg bg-white border border-[#E4E6E3] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ECEEEB] pb-3 mb-4">
              <h3 className="text-sm font-semibold text-[#1F2421]">Create Promotional Code</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-[#6B706B]" />
              </button>
            </div>
            <form onSubmit={createOffer} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#6B706B] mb-1">Coupon Code</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="AUTUMN15"
                    className="w-full h-9 px-2.5 font-mono uppercase border border-[#D4D8D2]"
                  />
                </div>
                <div>
                  <label className="block text-[#6B706B] mb-1">Category</label>
                  <input
                    type="text"
                    value={offerType}
                    onChange={(e) => setOfferType(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[#6B706B] mb-1">Offer Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Chinar Autumn Direct Privilege"
                  className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block text-[#6B706B] mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#6B706B] mb-1">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full h-9 px-2 bg-white border border-[#D4D8D2]"
                  >
                    <option value="percent_bps">Percentage (%)</option>
                    <option value="fixed_paise">Flat Amount (INR)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#6B706B] mb-1">
                    {discountType === 'percent_bps' ? 'Percent (%)' : 'Amount (INR)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
                <div>
                  <label className="block text-[#6B706B] mb-1">Min Nights</label>
                  <input
                    type="number"
                    min={1}
                    value={minNights}
                    onChange={(e) => setMinNights(Number(e.target.value))}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#6B706B] mb-1">Usage Limit (blank = unlimited)</label>
                  <input
                    type="number"
                    min={1}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
                <div>
                  <label className="block text-[#6B706B] mb-1">Terms</label>
                  <input
                    type="text"
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="h-9 px-4 border border-[#D4D8D2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
                >
                  Create Offer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
