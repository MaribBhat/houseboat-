import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { addDaysClientISO, formatINR, formatReadableDate, getHotelTodayClientISO } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { PERMITTED_BOOKING_TRANSITIONS, type BookingRecord, type BookingStatus, type RatePlan, type RoomCategory } from '../../shared/types';
import { StatusChip } from './AdminOverview';

interface ReservationDetailPayload {
  booking: BookingRecord;
  payments: any[];
  refunds: any[];
  cancellations: any[];
  notifications: any[];
  audits: any[];
}

export default function AdminReservations() {
  const { can } = useAuth();
  const [reservations, setReservations] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ReservationDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmRowDeleteId, setConfirmRowDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Manual booking modal state
  const [showManual, setShowManual] = useState(false);
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [ratePlans, setRatePlans] = useState<RatePlan[]>([]);

  const loadList = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (paymentFilter !== 'all') params.set('paymentStatus', paymentFilter);
      const res = await apiFetch<{ reservations: BookingRecord[] }>(`/api/admin/reservations?${params.toString()}`);
      setReservations(res.reservations);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, [statusFilter, paymentFilter]);

  const openDetail = async (id: number) => {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const res = await apiFetch<ReservationDetailPayload>(`/api/admin/reservations/${id}`);
      setDetail(res);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteReservation = async (id: number, reference: string) => {
    setDeletingId(id);
    try {
      await apiFetch(`/api/admin/reservations/${id}`, { method: 'DELETE' });
      setConfirmRowDeleteId(null);
      if (selectedId === id) {
        setSelectedId(null);
        setDetail(null);
      }
      setFeedback({ type: 'ok', text: `Reservation ${reference} removed permanently and inventory released.` });
      await loadList();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setDeletingId(null);
    }
  };

  const openManualModal = async () => {
    setShowManual(true);
    if (categories.length === 0) {
      try {
        const res = await apiFetch<{ categories: RoomCategory[]; ratePlans: RatePlan[] }>('/api/admin/pricing');
        setCategories(res.categories);
        setRatePlans(res.ratePlans);
      } catch {
        // Fallback if pricing:read not allowed for receptionist
        const pub = await apiFetch<{ rooms: RoomCategory[]; ratePlans: RatePlan[] }>('/api/public/bootstrap');
        setCategories(pub.rooms);
        setRatePlans(pub.ratePlans);
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2421]">Reservations</h2>
          <p className="text-xs text-[#6B706B] mt-0.5">
            View, confirm, modify, cancel, and reconcile direct website and front-desk reservations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadList}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs bg-white border border-[#D4D8D2] hover:border-[#293B32] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {can('reservations:write') && (
            <button
              type="button"
              onClick={openManualModal}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-[#293B32] hover:bg-[#1F2E27] text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Manual Booking
            </button>
          )}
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
          <button type="button" onClick={() => setFeedback(null)} className="ml-4 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadList();
        }}
        className="bg-white border border-[#E4E6E3] p-4 flex flex-col md:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7A7E78] absolute left-3 top-2.5" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by booking reference, guest name, or email…"
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
        >
          <option value="all">All Booking Statuses</option>
          <option value="pending_payment">Pending Payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="partially_paid">Partially Paid</option>
          <option value="cancellation_requested">Cancellation Requested</option>
          <option value="cancelled">Cancelled</option>
          <option value="refund_pending">Refund Pending</option>
          <option value="completed">Completed</option>
          <option value="no_show">No Show</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#D4D8D2] focus:border-[#293B32] focus:outline-none"
        >
          <option value="all">All Payment Statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="captured">Captured</option>
          <option value="partially_paid">Partially Paid</option>
          <option value="refund_pending">Refund Pending</option>
          <option value="refunded">Refunded</option>
        </select>
        <button
          type="submit"
          className="h-9 px-4 bg-[#293B32] text-white text-xs font-medium hover:bg-[#1F2E27] cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Reservations Table */}
      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">Loading reservations…</div>
        ) : reservations.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">
            No reservations match the current filters.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                <th className="py-3 px-4 font-medium">Reference</th>
                <th className="py-3 px-4 font-medium">Guest</th>
                <th className="py-3 px-4 font-medium">Room & Plan</th>
                <th className="py-3 px-4 font-medium">Stay Dates</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium text-right">Total / Paid</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1] tabular-nums">
              {reservations.map((b) => (
                <tr key={b.id} className="hover:bg-[#FAFBF9]">
                  <td className="py-3 px-4 font-mono text-[11px] font-medium text-[#293B32]">
                    {b.booking_reference}
                    <div className="font-sans text-[10px] text-[#7A7E78] capitalize">{b.channel.replace('_', ' ')}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#1F2421]">{b.guest_name}</div>
                    <div className="text-[11px] text-[#6B706B]">{b.guest_email}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-[#1F2421]">
                      {b.room_category_name} ×{b.rooms_count}
                    </div>
                    <div className="text-[11px] text-[#6B706B]">{b.rate_plan_name}</div>
                  </td>
                  <td className="py-3 px-4 text-[#3F4541]">
                    <div>
                      {formatReadableDate(b.check_in)} → {formatReadableDate(b.check_out)}
                    </div>
                    <div className="text-[11px] text-[#6B706B]">
                      {b.nights}N · {b.adults}A{b.children > 0 ? `, ${b.children}C` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusChip status={b.status} />
                  </td>
                  <td className="py-3 px-4 capitalize text-[#3F4541]">{b.payment_status.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="font-medium text-[#1F2421]">{formatINR(b.grand_total_paise)}</div>
                    <div className="text-[11px] text-[#6B706B]">Paid {formatINR(b.amount_paid_paise)}</div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => openDetail(b.id)}
                      className="px-2.5 py-1 text-xs border border-[#D4D8D2] hover:border-[#293B32] text-[#293B32] cursor-pointer"
                    >
                      Inspect
                    </button>
                    {can('reservations:refund') && (
                      confirmRowDeleteId === b.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === b.id}
                            onClick={() => handleDeleteReservation(b.id, b.booking_reference)}
                            className="px-2 py-1 text-[11px] bg-[#991B1B] text-white hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === b.id ? 'Removing…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRowDeleteId(null)}
                            className="px-2 py-1 text-[11px] border border-[#D4D8D2] text-[#6B706B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRowDeleteId(b.id)}
                          className="px-2.5 py-1 text-xs border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] inline-flex items-center gap-1 cursor-pointer"
                          title="Remove reservation"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Reservation Detail Drawer */}
      {selectedId !== null && (
        <ReservationDetailDrawer
          detail={detail}
          loading={detailLoading}
          canWrite={can('reservations:write')}
          canRefund={can('reservations:refund')}
          onClose={() => {
            setSelectedId(null);
            setDetail(null);
          }}
          onUpdated={async (msg) => {
            setFeedback({ type: 'ok', text: msg });
            await loadList();
            await openDetail(selectedId);
          }}
          onDeleted={async (id, ref) => handleDeleteReservation(id, ref)}
          onError={(msg) => setFeedback({ type: 'err', text: msg })}
        />
      )}

      {/* Manual Reservation Modal */}
      {showManual && (
        <ManualBookingModal
          categories={categories}
          ratePlans={ratePlans}
          onClose={() => setShowManual(false)}
          onCreated={async (ref) => {
            setShowManual(false);
            setFeedback({ type: 'ok', text: `Manual reservation ${ref} created.` });
            await loadList();
          }}
        />
      )}
    </div>
  );
}

function ReservationDetailDrawer({
  detail,
  loading,
  canWrite,
  canRefund,
  onClose,
  onUpdated,
  onDeleted,
  onError,
}: {
  detail: ReservationDetailPayload | null;
  loading: boolean;
  canWrite: boolean;
  canRefund: boolean;
  onClose: () => void;
  onUpdated: (msg: string) => Promise<void>;
  onDeleted: (id: number, ref: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const b = detail?.booking;
  const [nextStatus, setNextStatus] = useState<string>('');
  const [offlineInr, setOfflineInr] = useState<string>('0');
  const [reason, setReason] = useState('');
  const [staffNotes, setStaffNotes] = useState('');
  const [modCheckIn, setModCheckIn] = useState('');
  const [modCheckOut, setModCheckOut] = useState('');
  const [modRooms, setModRooms] = useState(1);
  const [modAdults, setModAdults] = useState(2);
  const [modChildren, setModChildren] = useState(0);
  const [refundInr, setRefundInr] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (b) {
      setNextStatus('');
      setOfflineInr(String(Math.round((b.grand_total_paise - b.amount_paid_paise) / 100)));
      setReason('');
      setStaffNotes(b.staff_notes || '');
      setModCheckIn(b.check_in);
      setModCheckOut(b.check_out);
      setModRooms(b.rooms_count);
      setModAdults(b.adults);
      setModChildren(b.children);
      setRefundInr(String(Math.round(b.amount_paid_paise / 100)));
      setRefundReason('');
    }
  }, [b?.id, b?.updated_at]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!b) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/reservations/${b.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: (nextStatus || undefined) as BookingStatus | undefined,
          reason: reason.trim() || undefined,
          staffNotes,
          recordOfflinePaymentPaise:
            nextStatus === 'confirmed' ? Math.max(0, Math.round(Number(offlineInr || 0) * 100)) : undefined,
        }),
      });
      await onUpdated(`Reservation ${b.booking_reference} updated.`);
    } catch (err: any) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!b) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/reservations/${b.id}/modify`, {
        method: 'PATCH',
        body: JSON.stringify({
          checkIn: modCheckIn,
          checkOut: modCheckOut,
          roomsCount: modRooms,
          adults: modAdults,
          children: modChildren,
        }),
      });
      await onUpdated(`Reservation ${b.booking_reference} stay dates/occupancy modified and inventory revalidated.`);
    } catch (err: any) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!b) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/reservations/${b.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          amountPaise: Math.round(Number(refundInr || 0) * 100),
          reason: refundReason.trim(),
        }),
      });
      await onUpdated(res.message);
    } catch (err: any) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const allowedTransitions = b ? PERMITTED_BOOKING_TRANSITIONS[b.status] || [] : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white h-full overflow-y-auto shadow-xl border-l border-[#E4E6E3] p-6 space-y-6">
        <div className="flex items-start justify-between border-b border-[#ECEEEB] pb-4">
          <div>
            <div className="font-mono text-xs text-[#293B32] font-semibold">{b?.booking_reference || 'Loading…'}</div>
            <h3 className="text-lg font-semibold text-[#1F2421] mt-0.5">{b?.guest_name || 'Reservation Detail'}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#6B706B] hover:text-[#1F2421] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading || !b || !detail ? (
          <div className="py-12 text-center text-xs text-[#6B706B]">Loading reservation dossier…</div>
        ) : (
          <>
            {/* Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-[#FAFBF9] border border-[#ECEEEB] p-4 text-xs tabular-nums">
              <div>
                <div className="text-[#6B706B]">Status</div>
                <div className="mt-1">
                  <StatusChip status={b.status} />
                </div>
              </div>
              <div>
                <div className="text-[#6B706B]">Payment Status</div>
                <div className="mt-1 font-medium capitalize text-[#1F2421]">{b.payment_status.replace(/_/g, ' ')}</div>
              </div>
              <div>
                <div className="text-[#6B706B]">Channel</div>
                <div className="mt-1 font-medium capitalize text-[#1F2421]">{b.channel.replace('_', ' ')}</div>
              </div>
              <div>
                <div className="text-[#6B706B]">Stay</div>
                <div className="mt-1 font-medium text-[#1F2421]">
                  {b.check_in} → {b.check_out} ({b.nights}N)
                </div>
              </div>
              <div>
                <div className="text-[#6B706B]">Room</div>
                <div className="mt-1 font-medium text-[#1F2421]">
                  {b.room_category_name} ×{b.rooms_count}
                </div>
              </div>
              <div>
                <div className="text-[#6B706B]">Financials</div>
                <div className="mt-1 font-medium text-[#1F2421]">
                  Total {formatINR(b.grand_total_paise)} · Paid {formatINR(b.amount_paid_paise)}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-3 pt-2 border-t border-[#ECEEEB]">
                <div className="text-[#6B706B]">Guest Contact</div>
                <div className="mt-0.5 text-[#1F2421]">
                  {b.guest_email} · {b.guest_phone} · {b.guest_country}
                </div>
              </div>
            </div>

            {/* Status & Notes Form */}
            {canWrite && (
              <form onSubmit={handleStatusUpdate} className="border border-[#E4E6E3] p-4 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#293B32]">
                  Status Transition & Staff Notes
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#6B706B] mb-1">Transition Status</label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs bg-white border border-[#D4D8D2]"
                    >
                      <option value="">Keep current ({b.status.replace(/_/g, ' ')})</option>
                      {allowedTransitions.map((st) => (
                        <option key={st} value={st}>
                          → {st.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                  {nextStatus === 'confirmed' &&
                    (b.status === 'pending_payment' || b.status === 'payment_processing') && (
                      <div>
                        <label className="block text-xs text-[#6B706B] mb-1">Offline Payment Collected (INR)</label>
                        <input
                          type="number"
                          min={0}
                          value={offlineInr}
                          onChange={(e) => setOfflineInr(e.target.value)}
                          className="w-full h-9 px-2.5 text-xs border border-[#D4D8D2]"
                        />
                      </div>
                    )}
                </div>
                <div>
                  <label className="block text-xs text-[#6B706B] mb-1">Transition Reason (optional)</label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Settled via UPI at front desk / Guest requested cancellation"
                    className="w-full h-9 px-2.5 text-xs border border-[#D4D8D2]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B706B] mb-1">Internal Staff Notes</label>
                  <textarea
                    rows={2}
                    value={staffNotes}
                    onChange={(e) => setStaffNotes(e.target.value)}
                    className="w-full p-2.5 text-xs border border-[#D4D8D2]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 px-4 bg-[#293B32] text-white text-xs font-medium hover:bg-[#1F2E27] disabled:opacity-50 cursor-pointer"
                >
                  Save Status & Notes
                </button>
              </form>
            )}

            {/* Modify Stay Dates */}
            {canWrite && ['confirmed', 'partially_paid', 'pending_payment'].includes(b.status) && (
              <form onSubmit={handleModify} className="border border-[#E4E6E3] p-4 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#293B32]">
                  Modify Stay Dates & Occupancy (Revalidates Inventory)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[#6B706B] mb-1">Check-in</label>
                    <input
                      type="date"
                      value={modCheckIn}
                      onChange={(e) => setModCheckIn(e.target.value)}
                      className="w-full h-9 px-2 border border-[#D4D8D2]"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[#6B706B] mb-1">Check-out</label>
                    <input
                      type="date"
                      value={modCheckOut}
                      onChange={(e) => setModCheckOut(e.target.value)}
                      className="w-full h-9 px-2 border border-[#D4D8D2]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#6B706B] mb-1">Rooms</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={modRooms}
                      onChange={(e) => setModRooms(Number(e.target.value))}
                      className="w-full h-9 px-2 border border-[#D4D8D2]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#6B706B] mb-1">Adults</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={modAdults}
                      onChange={(e) => setModAdults(Number(e.target.value))}
                      className="w-full h-9 px-2 border border-[#D4D8D2]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#6B706B] mb-1">Children</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={modChildren}
                      onChange={(e) => setModChildren(Number(e.target.value))}
                      className="w-full h-9 px-2 border border-[#D4D8D2]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-8 px-3.5 bg-white border border-[#293B32] text-[#293B32] text-xs font-medium hover:bg-[#F2F4F1] disabled:opacity-50 cursor-pointer"
                >
                  Apply Modification
                </button>
              </form>
            )}

            {/* Refund Workflow */}
            {canRefund && b.amount_paid_paise > 0 && (
              <form onSubmit={handleRefund} className="border border-[#E4E6E3] p-4 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#991B1B]">
                  Initiate Refund (Max {formatINR(b.amount_paid_paise)})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[#6B706B] mb-1">Refund Amount (INR)</label>
                    <input
                      type="number"
                      min={1}
                      max={Math.round(b.amount_paid_paise / 100)}
                      value={refundInr}
                      onChange={(e) => setRefundInr(e.target.value)}
                      required
                      className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[#6B706B] mb-1">Reason</label>
                    <input
                      type="text"
                      required
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="Policy-eligible cancellation refund"
                      className="w-full h-9 px-2.5 border border-[#D4D8D2]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-8 px-3.5 bg-[#991B1B] text-white text-xs font-medium hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                >
                  Log Pending Refund
                </button>
              </form>
            )}

            {/* History Logs */}
            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-semibold text-[#1F2421] mb-2">Payments ({detail.payments.length})</h4>
                {detail.payments.length === 0 ? (
                  <p className="text-[#6B706B]">No payment transactions recorded.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detail.payments.map((p) => (
                      <div key={p.id} className="p-2.5 bg-[#FAFBF9] border border-[#ECEEEB] flex justify-between">
                        <span>
                          {p.provider} ({p.mode}) · {p.status}
                        </span>
                        <span className="font-mono">{formatINR(p.amount_paise)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold text-[#1F2421] mb-2">Notification Logs ({detail.notifications.length})</h4>
                {detail.notifications.length === 0 ? (
                  <p className="text-[#6B706B]">No notifications dispatched yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detail.notifications.map((n) => (
                      <div key={n.id} className="p-2.5 bg-[#FAFBF9] border border-[#ECEEEB] flex justify-between gap-2">
                        <span className="truncate">
                          {n.channel.toUpperCase()} · {n.template_name} → {n.recipient}
                        </span>
                        <span className="text-[#6B706B] shrink-0">{n.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold text-[#1F2421] mb-2">Audit Trail ({detail.audits.length})</h4>
                {detail.audits.length === 0 ? (
                  <p className="text-[#6B706B]">No audit entries yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detail.audits.map((a) => (
                      <div key={a.id} className="p-2 bg-[#FAFBF9] border border-[#ECEEEB] flex justify-between gap-2">
                        <span className="font-mono text-[11px]">{a.action}</span>
                        <span className="text-[#6B706B]">
                          {a.actor_email || a.actor_type} · {a.created_at}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {canRefund && (
              <div className="border border-[#FECACA] bg-[#FEF2F2]/60 p-4 space-y-2.5 text-xs">
                <div className="font-semibold uppercase tracking-[0.12em] text-[#991B1B]">
                  Remove Reservation
                </div>
                <p className="text-[#6B706B] leading-relaxed">
                  Permanently deletes this reservation record (and linked payment/notification logs) while releasing any held or confirmed room nights back into live inventory.
                </p>
                {confirmDelete ? (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onDeleted(b.id, b.booking_reference);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="h-8 px-3.5 bg-[#991B1B] text-white font-medium hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                    >
                      {busy ? 'Removing…' : 'Confirm Permanent Removal'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 px-3 border border-[#D4D8D2] bg-white text-[#3F4541] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="h-8 px-3.5 border border-[#991B1B] text-[#991B1B] font-medium hover:bg-[#991B1B] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Reservation Permanently
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ManualBookingModal({
  categories,
  ratePlans,
  onClose,
  onCreated,
}: {
  categories: RoomCategory[];
  ratePlans: RatePlan[];
  onClose: () => void;
  onCreated: (ref: string) => Promise<void>;
}) {
  const today = getHotelTodayClientISO();
  const [roomCategoryId, setRoomCategoryId] = useState<number>(categories[0]?.id || 1);
  const [ratePlanId, setRatePlanId] = useState<number>(ratePlans[0]?.id || 1);
  const [checkIn, setCheckIn] = useState(addDaysClientISO(today, 1));
  const [checkOut, setCheckOut] = useState(addDaysClientISO(today, 3));
  const [roomsCount, setRoomsCount] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('India');
  const [channel, setChannel] = useState('front_desk');
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [amountPaidInr, setAmountPaidInr] = useState('0');
  const [staffNotes, setStaffNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === roomCategoryId)) {
      setRoomCategoryId(categories[0].id);
    }
    if (ratePlans.length > 0 && !ratePlans.some((r) => r.id === ratePlanId)) {
      setRatePlanId(ratePlans[0].id);
    }
  }, [categories, ratePlans]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ booking: BookingRecord }>('/api/admin/reservations/manual', {
        method: 'POST',
        body: JSON.stringify({
          roomCategoryId,
          ratePlanId,
          checkIn,
          checkOut,
          roomsCount,
          adults,
          children,
          guest: { fullName, email, phone, country },
          channel,
          confirmImmediately,
          amountPaidPaise: Math.max(0, Math.round(Number(amountPaidInr || 0) * 100)),
          staffNotes,
        }),
      });
      await onCreated(res.booking.booking_reference);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl bg-white border border-[#E4E6E3] p-6 max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between border-b border-[#ECEEEB] pb-3 mb-4">
          <h3 className="text-base font-semibold text-[#1F2421]">Create Manual / Front-Desk Reservation</h3>
          <button type="button" onClick={onClose} className="p-1 text-[#6B706B] hover:text-[#1F2421] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">{error}</div>}

        <form onSubmit={submit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Room Category</label>
              <select
                value={roomCategoryId}
                onChange={(e) => setRoomCategoryId(Number(e.target.value))}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Rate Plan</label>
              <select
                value={ratePlanId}
                onChange={(e) => setRatePlanId(Number(e.target.value))}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                {ratePlans.map((r) => (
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
                required
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Check-out</label>
              <input
                type="date"
                required
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Rooms</label>
              <input
                type="number"
                min={1}
                max={10}
                value={roomsCount}
                onChange={(e) => setRoomsCount(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Adults</label>
              <input
                type="number"
                min={1}
                max={20}
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Children</label>
              <input
                type="number"
                min={0}
                max={10}
                value={children}
                onChange={(e) => setChildren(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#ECEEEB]">
            <div>
              <label className="block text-[#6B706B] mb-1">Guest Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Guest Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Phone</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#ECEEEB]">
            <div>
              <label className="block text-[#6B706B] mb-1">Source Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                <option value="front_desk">Front Desk / Walk-in</option>
                <option value="phone">Telephone</option>
                <option value="corporate">Corporate</option>
                <option value="travel_partner">Travel Partner</option>
              </select>
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Advance Paid (INR)</label>
              <input
                type="number"
                min={0}
                value={amountPaidInr}
                onChange={(e) => setAmountPaidInr(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmImmediately}
                  onChange={(e) => setConfirmImmediately(e.target.checked)}
                />
                <span>Confirm immediately</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[#6B706B] mb-1">Staff Notes</label>
            <input
              type="text"
              value={staffNotes}
              onChange={(e) => setStaffNotes(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 border border-[#D4D8D2] text-[#3F4541] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-5 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Creating…' : 'Create Reservation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
