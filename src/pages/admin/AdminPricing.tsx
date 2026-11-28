import React, { useEffect, useState } from 'react';
import { Calculator, Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { addDaysClientISO, formatINR, getHotelTodayClientISO } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import type { AddOn, DailyRateRule, HotelSettings, PriceCalculationResult, RatePlan, RoomCategory } from '../../shared/types';

interface PricingPayload {
  settings: HotelSettings;
  ratePlans: RatePlan[];
  rateRules: DailyRateRule[];
  addons: AddOn[];
  categories: RoomCategory[];
}

export default function AdminPricing() {
  const { can } = useAuth();
  const { refreshSite } = useSite();
  const [data, setData] = useState<PricingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Tax & Deposit settings form
  const [taxPct, setTaxPct] = useState('12');
  const [serviceFeeInr, setServiceFeeInr] = useState('0');
  const [depositPct, setDepositPct] = useState('100');
  const [holdMins, setHoldMins] = useState('15');
  const [weekendDays, setWeekendDays] = useState('5,6');
  const [weekendSurchargePct, setWeekendSurchargePct] = useState('10');

  // New rate rule form
  const today = getHotelTodayClientISO();
  const [ruleCatId, setRuleCatId] = useState(1);
  const [ruleType, setRuleType] = useState<'seasonal' | 'date_override' | 'weekend'>('seasonal');
  const [ruleName, setRuleName] = useState('');
  const [ruleStart, setRuleStart] = useState(today);
  const [ruleEnd, setRuleEnd] = useState(addDaysClientISO(today, 30));
  const [ruleMode, setRuleMode] = useState<'percent' | 'fixed'>('percent');
  const [ruleVal, setRuleVal] = useState('15');

  // New add-on form
  const [addonCode, setAddonCode] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonInr, setAddonInr] = useState('1500');
  const [addonMode, setAddonMode] = useState<'per_stay' | 'per_night' | 'per_guest'>('per_stay');

  // Live Preview
  const [prevCatId, setPrevCatId] = useState(1);
  const [prevPlanId, setPrevPlanId] = useState(1);
  const [prevIn, setPrevIn] = useState(addDaysClientISO(today, 2));
  const [prevOut, setPrevOut] = useState(addDaysClientISO(today, 5));
  const [prevAdults, setPrevAdults] = useState(2);
  const [preview, setPreview] = useState<PriceCalculationResult | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PricingPayload>('/api/admin/pricing');
      setData(res);
      setTaxPct(String(res.settings.tax_percent_bps / 100));
      setServiceFeeInr(String(res.settings.service_fee_paise / 100));
      setDepositPct(String(res.settings.deposit_percent_bps / 100));
      setHoldMins(String(res.settings.hold_duration_minutes));
      setWeekendDays(res.settings.weekend_days);
      setWeekendSurchargePct(String(res.settings.weekend_surcharge_bps / 100));
      if (res.categories.length > 0) {
        setRuleCatId(res.categories[0].id);
        setPrevCatId(res.categories[0].id);
      }
      if (res.ratePlans.length > 0) setPrevPlanId(res.ratePlans[0].id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveTaxDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/pricing/tax-deposit', {
        method: 'PUT',
        body: JSON.stringify({
          tax_percent_bps: Math.round(Number(taxPct) * 100),
          service_fee_paise: Math.round(Number(serviceFeeInr) * 100),
          deposit_percent_bps: Math.round(Number(depositPct) * 100),
          hold_duration_minutes: Number(holdMins),
          weekend_days: weekendDays.trim(),
          weekend_surcharge_bps: Math.round(Number(weekendSurchargePct) * 100),
        }),
      });
      setFeedback({ type: 'ok', text: 'Tax, deposit, weekend surcharge, and hold duration settings updated.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/pricing/rules', {
        method: 'POST',
        body: JSON.stringify({
          room_category_id: ruleCatId,
          rule_type: ruleType,
          name: ruleName.trim(),
          start_date: ruleStart,
          end_date: ruleEnd,
          rate_paise: ruleMode === 'fixed' ? Math.round(Number(ruleVal) * 100) : null,
          adjustment_bps: ruleMode === 'percent' ? Math.round(Number(ruleVal) * 100) : null,
          priority: ruleType === 'date_override' ? 50 : 20,
        }),
      });
      setRuleName('');
      setFeedback({ type: 'ok', text: 'Rate rule created.' });
      await load();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const deleteRule = async (id: number) => {
    try {
      await apiFetch(`/api/admin/pricing/rules/${id}`, { method: 'DELETE' });
      setFeedback({ type: 'ok', text: 'Rate rule removed.' });
      await load();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const addAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/addons', {
        method: 'POST',
        body: JSON.stringify({
          code: addonCode.trim(),
          name: addonName.trim(),
          description: addonDesc.trim(),
          price_paise: Math.round(Number(addonInr) * 100),
          pricing_mode: addonMode,
        }),
      });
      setAddonCode('');
      setAddonName('');
      setAddonDesc('');
      setFeedback({ type: 'ok', text: 'Booking add-on added.' });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const runPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ preview: PriceCalculationResult }>('/api/admin/pricing/preview', {
        method: 'POST',
        body: JSON.stringify({
          roomCategoryId: prevCatId,
          ratePlanId: prevPlanId,
          checkIn: prevIn,
          checkOut: prevOut,
          roomsCount: 1,
          adults: prevAdults,
          children: 0,
        }),
      });
      setPreview(res.preview);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  if (loading || !data) {
    return <div className="py-12 text-center text-xs text-[#6B706B]">Loading pricing engine configuration…</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#1F2421]">Pricing, Taxes & Rate Rules</h2>
        <p className="text-xs text-[#6B706B] mt-0.5">
          All checkout prices are computed server-side in integer paise using these rules, rate plans, and tax settings.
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

      {/* Tax, Deposit & Weekend Rules */}
      <form onSubmit={saveTaxDeposit} className="bg-white border border-[#E4E6E3] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#1F2421]">Tax, Service Fee, Deposit & Hold Parameters</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="block text-[#6B706B] mb-1">GST / Tax (%)</label>
            <input
              type="number"
              step="0.5"
              value={taxPct}
              onChange={(e) => setTaxPct(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Service Fee (INR)</label>
            <input
              type="number"
              value={serviceFeeInr}
              onChange={(e) => setServiceFeeInr(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Deposit Due (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={depositPct}
              onChange={(e) => setDepositPct(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Hold TTL (mins)</label>
            <input
              type="number"
              min={5}
              max={60}
              value={holdMins}
              onChange={(e) => setHoldMins(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Weekend Days (0-6)</label>
            <input
              type="text"
              value={weekendDays}
              onChange={(e) => setWeekendDays(e.target.value)}
              placeholder="5,6"
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Weekend Surcharge (%)</label>
            <input
              type="number"
              value={weekendSurchargePct}
              onChange={(e) => setWeekendSurchargePct(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
        </div>
        {can('pricing:write') && (
          <button
            type="submit"
            className="h-9 px-4 bg-[#293B32] text-white text-xs font-medium hover:bg-[#1F2E27] cursor-pointer"
          >
            Save Pricing Settings
          </button>
        )}
      </form>

      {/* Seasonal / Date Override Rate Rules */}
      <div className="bg-white border border-[#E4E6E3] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#1F2421]">Seasonal & Date-Override Rate Rules</h3>
        {can('pricing:write') && (
          <form onSubmit={addRule} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 text-xs items-end">
            <div>
              <label className="block text-[#6B706B] mb-1">Category</label>
              <select
                value={ruleCatId}
                onChange={(e) => setRuleCatId(Number(e.target.value))}
                className="w-full h-9 px-2 bg-white border border-[#D4D8D2]"
              >
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Rule Type</label>
              <select
                value={ruleType}
                onChange={(e) => setRuleType(e.target.value as any)}
                className="w-full h-9 px-2 bg-white border border-[#D4D8D2]"
              >
                <option value="seasonal">Seasonal</option>
                <option value="date_override">Date Override</option>
                <option value="weekend">Weekend Rule</option>
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Rule Label</label>
              <input
                type="text"
                required
                placeholder="Tulip Festival Peak"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Start Date</label>
              <input
                type="date"
                value={ruleStart}
                onChange={(e) => setRuleStart(e.target.value)}
                className="w-full h-9 px-2 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">End Date</label>
              <input
                type="date"
                value={ruleEnd}
                onChange={(e) => setRuleEnd(e.target.value)}
                className="w-full h-9 px-2 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">
                <select
                  value={ruleMode}
                  onChange={(e) => setRuleMode(e.target.value as any)}
                  className="bg-transparent text-[#6B706B]"
                >
                  <option value="percent">Adjustment (%)</option>
                  <option value="fixed">Fixed Nightly (INR)</option>
                </select>
              </label>
              <input
                type="number"
                required
                value={ruleVal}
                onChange={(e) => setRuleVal(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-3 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Rule
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[#ECEEEB] text-[#6B706B]">
                <th className="py-2 font-medium">Rule</th>
                <th className="py-2 font-medium">Category</th>
                <th className="py-2 font-medium">Type</th>
                <th className="py-2 font-medium">Window</th>
                <th className="py-2 font-medium text-right">Effect</th>
                {can('pricing:write') && <th className="py-2 font-medium text-right">Remove</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1]">
              {data.rateRules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-5 text-center text-[#6B706B]">
                    No custom seasonal or override rate rules active. Standard base rates + weekend surcharge apply.
                  </td>
                </tr>
              ) : (
                data.rateRules.map((r) => {
                  const cat = data.categories.find((c) => c.id === r.room_category_id);
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 font-medium text-[#1F2421]">{r.name}</td>
                      <td className="py-2.5 text-[#3F4541]">{cat?.name || `#${r.room_category_id}`}</td>
                      <td className="py-2.5 capitalize text-[#6B706B]">{r.rule_type.replace('_', ' ')}</td>
                      <td className="py-2.5 text-[#3F4541]">
                        {r.start_date} → {r.end_date}
                      </td>
                      <td className="py-2.5 text-right font-medium text-[#1F2421]">
                        {r.rate_paise !== null
                          ? formatINR(r.rate_paise)
                          : `${(r.adjustment_bps || 0) >= 0 ? '+' : ''}${((r.adjustment_bps || 0) / 100).toFixed(1)}%`}
                      </td>
                      {can('pricing:write') && (
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteRule(r.id)}
                            className="p-1 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                            aria-label="Delete rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Rate Calculator Preview + Add-ons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E6E3] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#1F2421] flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#293B32]" />
            Live Stay Price Preview
          </h3>
          <form onSubmit={runPreview} className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#6B706B] mb-1">Room Category</label>
              <select
                value={prevCatId}
                onChange={(e) => setPrevCatId(Number(e.target.value))}
                className="w-full h-9 px-2 bg-white border border-[#D4D8D2]"
              >
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Rate Plan</label>
              <select
                value={prevPlanId}
                onChange={(e) => setPrevPlanId(Number(e.target.value))}
                className="w-full h-9 px-2 bg-white border border-[#D4D8D2]"
              >
                {data.ratePlans.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Check-in</label>
              <input
                type="date"
                value={prevIn}
                onChange={(e) => setPrevIn(e.target.value)}
                className="w-full h-9 px-2 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Check-out</label>
              <input
                type="date"
                value={prevOut}
                onChange={(e) => setPrevOut(e.target.value)}
                className="w-full h-9 px-2 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Adults</label>
              <input
                type="number"
                min={1}
                max={6}
                value={prevAdults}
                onChange={(e) => setPrevAdults(Number(e.target.value))}
                className="w-full h-9 px-2 border border-[#D4D8D2]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full h-9 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
              >
                Calculate Breakdown
              </button>
            </div>
          </form>

          {preview && (
            <div className="border-t border-[#ECEEEB] pt-4 text-xs space-y-2 tabular-nums">
              {preview.nightly_breakdown.map((n) => (
                <div key={n.date} className="flex justify-between text-[#3F4541]">
                  <span>
                    {n.date} ({n.rule_label})
                  </span>
                  <span>{formatINR(n.night_total_paise)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-[#ECEEEB] text-[#6B706B]">
                <span>Taxes ({(preview.tax_percent_bps / 100).toFixed(1)}%)</span>
                <span>{formatINR(preview.tax_paise)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#1F2421] text-sm">
                <span>Grand Total ({preview.nights}N)</span>
                <span>{formatINR(preview.grand_total_paise)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Add-ons Manager */}
        <div className="bg-white border border-[#E4E6E3] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#1F2421]">Booking Add-ons ({data.addons.length})</h3>
          <div className="divide-y divide-[#F2F4F1] text-xs tabular-nums">
            {data.addons.map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-[#1F2421]">
                    {a.name} <span className="font-mono text-[10px] text-[#7A7E78]">({a.code})</span>
                  </div>
                  <div className="text-[11px] text-[#6B706B]">{a.description}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-medium text-[#1F2421]">{formatINR(a.price_paise)}</div>
                  <div className="text-[10px] text-[#6B706B] capitalize">{a.pricing_mode.replace('_', ' ')}</div>
                </div>
              </div>
            ))}
          </div>

          {can('pricing:write') && (
            <form onSubmit={addAddon} className="pt-3 border-t border-[#ECEEEB] space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Code (e.g. SHIKARA)"
                  value={addonCode}
                  onChange={(e) => setAddonCode(e.target.value)}
                  className="h-8 px-2.5 border border-[#D4D8D2]"
                />
                <input
                  type="text"
                  required
                  placeholder="Display Name"
                  value={addonName}
                  onChange={(e) => setAddonName(e.target.value)}
                  className="h-8 px-2.5 border border-[#D4D8D2]"
                />
              </div>
              <input
                type="text"
                placeholder="Short description"
                value={addonDesc}
                onChange={(e) => setAddonDesc(e.target.value)}
                className="w-full h-8 px-2.5 border border-[#D4D8D2]"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="INR"
                  value={addonInr}
                  onChange={(e) => setAddonInr(e.target.value)}
                  className="h-8 px-2.5 border border-[#D4D8D2]"
                />
                <select
                  value={addonMode}
                  onChange={(e) => setAddonMode(e.target.value as any)}
                  className="h-8 px-2 bg-white border border-[#D4D8D2]"
                >
                  <option value="per_stay">Per Stay</option>
                  <option value="per_night">Per Night</option>
                  <option value="per_guest">Per Guest</option>
                </select>
                <button
                  type="submit"
                  className="h-8 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
                >
                  Add Extra
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
