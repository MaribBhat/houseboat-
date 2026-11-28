import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { addDaysClientISO, getHotelTodayClientISO } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import type { DailyInventoryRecord } from '../../shared/types';

interface MatrixResponse {
  startDate: string;
  dates: string[];
  matrix: Array<{
    categoryId: number;
    categoryName: string;
    days: DailyInventoryRecord[];
  }>;
}

export default function AdminInventory() {
  const { can } = useAuth();
  const [startDate, setStartDate] = useState(getHotelTodayClientISO());
  const [data, setData] = useState<MatrixResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingCell, setEditingCell] = useState<{
    categoryId: number;
    categoryName: string;
    record: DailyInventoryRecord;
  } | null>(null);
  const [blockedCount, setBlockedCount] = useState(0);
  const [maintenanceCount, setMaintenanceCount] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async (from: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<MatrixResponse>(`/api/admin/inventory?startDate=${from}&days=14`);
      setData(res);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(startDate);
  }, [startDate]);

  const openEditor = (categoryId: number, categoryName: string, record: DailyInventoryRecord) => {
    if (!can('inventory:write')) return;
    setEditingCell({ categoryId, categoryName, record });
    setBlockedCount(record.blocked_count);
    setMaintenanceCount(record.maintenance_count);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          roomCategoryId: editingCell.categoryId,
          date: editingCell.record.date,
          blockedCount,
          maintenanceCount,
        }),
      });
      setFeedback({
        type: 'ok',
        text: `Updated ${editingCell.categoryName} inventory for ${editingCell.record.date}.`,
      });
      setEditingCell(null);
      await load(startDate);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2421]">Inventory Calendar</h2>
          <p className="text-xs text-[#6B706B] mt-0.5">
            14-day live room allocation per category. Click any cell to block or mark maintenance; confirmed reservations
            are conflict-protected.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setStartDate(addDaysClientISO(startDate, -7))}
            className="h-9 px-2.5 bg-white border border-[#D4D8D2] hover:border-[#293B32] cursor-pointer"
            aria-label="Previous week"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-2.5 bg-white border border-[#D4D8D2]"
          />
          <button
            type="button"
            onClick={() => setStartDate(addDaysClientISO(startDate, 7))}
            className="h-9 px-2.5 bg-white border border-[#D4D8D2] hover:border-[#293B32] cursor-pointer"
            aria-label="Next week"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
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

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-[11px] text-[#6B706B]">
        <span>Format: <strong className="text-[#1F2421]">Avail / Total</strong></span>
        <span>C = Confirmed</span>
        <span>H = Active Hold</span>
        <span>B = Blocked</span>
        <span>M = Maintenance</span>
      </div>

      {/* Matrix Table */}
      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading || !data ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">Loading inventory calendar…</div>
        ) : (
          <table className="w-full text-left text-xs border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                <th className="py-3 px-4 font-medium sticky left-0 bg-[#FAFBF9] z-10 min-w-[180px] border-r border-[#ECEEEB]">
                  Room Category
                </th>
                {data.dates.map((d) => (
                  <th key={d} className="py-2.5 px-2 font-medium text-center min-w-[74px] border-r border-[#F2F4F1]">
                    <div className="text-[11px] text-[#1F2421]">{d.slice(5)}</div>
                    <div className="text-[10px] text-[#8C8A81]">
                      {new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEEB]">
              {data.matrix.map((row) => (
                <tr key={row.categoryId}>
                  <td className="py-3 px-4 font-medium text-[#1F2421] sticky left-0 bg-white z-10 border-r border-[#ECEEEB]">
                    {row.categoryName}
                  </td>
                  {row.days.map((rec) => {
                    const avail = rec.available_count;
                    const cellTone =
                      avail === 0
                        ? 'bg-[#FEF2F2] text-[#991B1B]'
                        : avail <= 1
                        ? 'bg-[#FFFBEB] text-[#92400E]'
                        : 'bg-white text-[#1F2421]';
                    return (
                      <td
                        key={rec.date}
                        onClick={() => openEditor(row.categoryId, row.categoryName, rec)}
                        className={`p-2 text-center border-r border-[#F2F4F1] transition-colors ${cellTone} ${
                          can('inventory:write') ? 'cursor-pointer hover:ring-1 hover:ring-inset hover:ring-[#293B32]' : ''
                        }`}
                      >
                        <div className="font-semibold text-xs">
                          {avail}/{rec.total_capacity}
                        </div>
                        <div className="text-[10px] text-[#6B706B] mt-0.5 space-x-1">
                          {rec.confirmed_count > 0 && <span>C{rec.confirmed_count}</span>}
                          {rec.held_count > 0 && <span>H{rec.held_count}</span>}
                          {rec.blocked_count > 0 && <span>B{rec.blocked_count}</span>}
                          {rec.maintenance_count > 0 && <span>M{rec.maintenance_count}</span>}
                          {rec.confirmed_count === 0 &&
                            rec.held_count === 0 &&
                            rec.blocked_count === 0 &&
                            rec.maintenance_count === 0 && <span>Open</span>}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Adjust Inventory Modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40" onClick={() => setEditingCell(null)} />
          <div className="relative z-10 w-full max-w-md bg-white border border-[#E4E6E3] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ECEEEB] pb-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2421]">{editingCell.categoryName}</h3>
                <p className="text-xs text-[#6B706B]">{editingCell.record.date}</p>
              </div>
              <button type="button" onClick={() => setEditingCell(null)} className="p-1 text-[#6B706B] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs bg-[#FAFBF9] border border-[#ECEEEB] p-3 mb-4 tabular-nums">
              <div>
                <div className="text-[#6B706B]">Total Pool</div>
                <div className="font-semibold text-[#1F2421]">{editingCell.record.total_capacity}</div>
              </div>
              <div>
                <div className="text-[#6B706B]">Confirmed</div>
                <div className="font-semibold text-[#1F2421]">{editingCell.record.confirmed_count}</div>
              </div>
              <div>
                <div className="text-[#6B706B]">Active Holds</div>
                <div className="font-semibold text-[#1F2421]">{editingCell.record.held_count}</div>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#6B706B] mb-1">Blocked Rooms</label>
                  <input
                    type="number"
                    min={0}
                    max={editingCell.record.total_capacity}
                    value={blockedCount}
                    onChange={(e) => setBlockedCount(Number(e.target.value))}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
                <div>
                  <label className="block text-[#6B706B] mb-1">Maintenance Rooms</label>
                  <input
                    type="number"
                    min={0}
                    max={editingCell.record.total_capacity}
                    value={maintenanceCount}
                    onChange={(e) => setMaintenanceCount(Number(e.target.value))}
                    className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#6B706B]">
                Server validation prevents blocking rooms already committed to confirmed reservations or active checkout
                holds.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="h-9 px-4 border border-[#D4D8D2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Updating…' : 'Save Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
