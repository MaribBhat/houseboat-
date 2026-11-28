import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';

interface GuestRow {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  country: string;
  preferences: string;
  notes: string;
  bookings_count: number;
  lifetime_value_paise: number;
  created_at: string;
}

export default function AdminGuests() {
  const { can } = useAuth();
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GuestRow | null>(null);
  const [preferences, setPreferences] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async (query = '') => {
    setLoading(true);
    try {
      const res = await apiFetch<{ guests: GuestRow[] }>(`/api/admin/guests?q=${encodeURIComponent(query)}`);
      setGuests(res.guests);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openGuest = (g: GuestRow) => {
    setSelected(g);
    setPreferences(g.preferences || '');
    setNotes(g.notes || '');
  };

  const saveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch(`/api/admin/guests/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ preferences, notes }),
      });
      setSelected(null);
      setFeedback({ type: 'ok', text: `Saved preferences for ${selected.full_name}.` });
      await load(q);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-[#1F2421]">Guest Directory</h2>
        <p className="text-xs text-[#6B706B] mt-0.5">
          Profiles built automatically from reservations, with editable hospitality preferences and staff notes.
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

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load(q);
        }}
        className="bg-white border border-[#E4E6E3] p-4 flex gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7A7E78] absolute left-3 top-2.5" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search guests by name, email, or phone…"
            className="w-full h-9 pl-9 pr-3 text-xs border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
          />
        </div>
        <button type="submit" className="h-9 px-4 bg-[#293B32] text-white text-xs font-medium cursor-pointer">
          Search
        </button>
      </form>

      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">Loading guest profiles…</div>
        ) : guests.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">No guest profiles recorded yet.</div>
        ) : (
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                <th className="py-3 px-4 font-medium">Guest</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Country</th>
                <th className="py-3 px-4 font-medium text-right">Stays</th>
                <th className="py-3 px-4 font-medium text-right">Lifetime Value</th>
                <th className="py-3 px-4 font-medium text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1]">
              {guests.map((g) => (
                <tr key={g.id} className="hover:bg-[#FAFBF9]">
                  <td className="py-3 px-4 font-medium text-[#1F2421]">{g.full_name}</td>
                  <td className="py-3 px-4 text-[#3F4541]">
                    <div>{g.email}</div>
                    <div className="text-[11px] text-[#6B706B]">{g.phone}</div>
                  </td>
                  <td className="py-3 px-4 text-[#3F4541]">{g.country}</td>
                  <td className="py-3 px-4 text-right text-[#3F4541]">{g.bookings_count}</td>
                  <td className="py-3 px-4 text-right font-medium text-[#1F2421]">
                    {formatINR(g.lifetime_value_paise)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openGuest(g)}
                      className="px-2.5 py-1 border border-[#D4D8D2] hover:border-[#293B32] text-[#293B32] cursor-pointer"
                    >
                      Notes
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelected(null)} />
          <div className="relative z-10 w-full max-w-md bg-white border border-[#E4E6E3] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ECEEEB] pb-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2421]">{selected.full_name}</h3>
                <p className="text-xs text-[#6B706B]">{selected.email}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-[#6B706B]" />
              </button>
            </div>
            <form onSubmit={saveGuest} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#6B706B] mb-1">Guest Preferences (pillow, dietary, room floor)</label>
                <textarea
                  rows={3}
                  disabled={!can('guests:write')}
                  value={preferences}
                  onChange={(e) => setPreferences(e.target.value)}
                  className="w-full p-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div>
                <label className="block text-[#6B706B] mb-1">Internal Hospitality Notes</label>
                <textarea
                  rows={3}
                  disabled={!can('guests:write')}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2.5 border border-[#D4D8D2]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="h-9 px-4 border border-[#D4D8D2] cursor-pointer"
                >
                  Close
                </button>
                {can('guests:write') && (
                  <button
                    type="submit"
                    className="h-9 px-4 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
                  >
                    Save Notes
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
