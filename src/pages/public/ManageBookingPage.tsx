import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Printer, Search } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useSite } from '../../context/SiteContext';
import { formatINR, formatReadableDate, getHotelTodayClientISO, usePageSeo } from '../../lib/format';
import type { BookingRecord } from '../../shared/types';

interface LookupResponse {
  booking: BookingRecord;
  payments: any[];
  cancellations: any[];
  refunds: any[];
}

export function ManageBookingPage() {
  const { data } = useSite();
  const [searchParams] = useSearchParams();
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: `Manage Booking — ${hotelName}`,
    description: `Retrieve your reservation, view payment receipt, or request a modification or cancellation at ${hotelName}.`,
  });

  const [refInput, setRefInput] = useState(searchParams.get('ref') || '');
  const [emailInput, setEmailInput] = useState(searchParams.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResponse | null>(null);

  const [cancelReason, setCancelReason] = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [showModForm, setShowModForm] = useState(false);
  const [modCheckIn, setModCheckIn] = useState('');
  const [modCheckOut, setModCheckOut] = useState('');
  const [modAdults, setModAdults] = useState(2);
  const [modChildren, setModChildren] = useState(0);
  const [modNotes, setModNotes] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const performLookup = async (ref: string, email: string) => {
    setLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      const res = await apiFetch<LookupResponse>('/api/booking/lookup', {
        method: 'POST',
        body: JSON.stringify({ bookingReference: ref, email }),
      });
      setResult(res);
      setModCheckIn(res.booking.check_in);
      setModCheckOut(res.booking.check_out);
      setModAdults(res.booking.adults);
      setModChildren(res.booking.children);
    } catch (err: any) {
      setResult(null);
      setError(err?.message || 'Reservation not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const r = searchParams.get('ref');
    const e = searchParams.get('email');
    if (r && e) performLookup(r, e);
  }, [searchParams]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(refInput, emailInput);
  };

  const handleCancelRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    setError(null);
    try {
      await apiFetch('/api/booking/request-cancellation', {
        method: 'POST',
        body: JSON.stringify({
          bookingReference: result.booking.booking_reference,
          email: result.booking.guest_email,
          reason: cancelReason,
        }),
      });
      setShowCancelForm(false);
      setCancelReason('');
      await performLookup(result.booking.booking_reference, result.booking.guest_email || '');
      setActionMsg('Your cancellation request has been recorded.');
    } catch (err: any) {
      setError(err?.message || 'Unable to process cancellation request.');
    }
  };

  const handleModRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/booking/request-modification', {
        method: 'POST',
        body: JSON.stringify({
          bookingReference: result.booking.booking_reference,
          email: result.booking.guest_email,
          requestedCheckIn: modCheckIn,
          requestedCheckOut: modCheckOut,
          requestedAdults: modAdults,
          requestedChildren: modChildren,
          notes: modNotes,
        }),
      });
      setShowModForm(false);
      setActionMsg(res.message);
      await performLookup(result.booking.booking_reference, result.booking.guest_email || '');
    } catch (err: any) {
      setError(err?.message || 'Unable to log modification request.');
    }
  };

  const today = getHotelTodayClientISO();

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC] min-h-screen">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-10">
        <div className="pb-8 border-b border-[#252724]/12">
          <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-2">Guest Self-Service</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-light text-[#123F38]">Manage Your Booking</h1>
          <p className="text-sm text-[#77746C] mt-2">
            Enter your unique booking reference and the guest email address used during checkout to inspect your itinerary or request changes.
          </p>
        </div>

        <form onSubmit={handleSearch} className="bg-[#FFFFFF] border border-[#252724]/12 p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-4">
            <label htmlFor="mb-ref" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
              Booking Reference
            </label>
            <input
              id="mb-ref"
              type="text"
              required
              placeholder="KH-261121-XXXXXX"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value.toUpperCase())}
              className="w-full h-11 px-3 text-sm font-mono uppercase bg-[#F7F3EC] border border-[#252724]/15"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="mb-email" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
              Guest Email Address
            </label>
            <input
              id="mb-email"
              type="email"
              required
              placeholder="guest@example.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.14em] uppercase flex items-center justify-center gap-2 hover:bg-[#172B3A] cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{loading ? 'Searching…' : 'Find Booking'}</span>
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="p-4 border border-[#9A3412]/30 bg-[#9A3412]/8 text-sm text-[#9A3412]">
            {error}
          </p>
        )}

        {actionMsg && (
          <p role="status" className="p-4 border border-[#123F38]/25 bg-[#123F38]/8 text-sm text-[#123F38]">
            {actionMsg}
          </p>
        )}

        {result && (
          <div className="bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#252724]/12">
              <div>
                <p className="text-xs text-[#77746C]">
                  Status: <strong className="uppercase text-[#123F38]">{result.booking.status.replace(/_/g, ' ')}</strong> · Payment:{' '}
                  <strong className="uppercase text-[#9A7D49]">{result.booking.payment_status.replace(/_/g, ' ')}</strong>
                </p>
                <h2 className="font-serif text-3xl text-[#123F38] mt-1">{result.booking.booking_reference}</h2>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 border border-[#252724]/20 text-xs tracking-[0.14em] uppercase inline-flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Guest</p>
                <p className="font-medium text-[#123F38] mt-0.5">{result.booking.guest_name}</p>
                <p className="text-xs text-[#77746C]">
                  {result.booking.guest_email} · {result.booking.guest_phone}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Accommodation</p>
                <p className="font-medium text-[#123F38] mt-0.5">{result.booking.room_category_name}</p>
                <p className="text-xs text-[#77746C]">{result.booking.rate_plan_name}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Dates &amp; Occupancy</p>
                <p className="font-medium text-[#123F38] mt-0.5">
                  {formatReadableDate(result.booking.check_in)} → {formatReadableDate(result.booking.check_out)} ({result.booking.nights} nights)
                </p>
                <p className="text-xs text-[#77746C]">
                  {result.booking.rooms_count} room(s) · {result.booking.adults} adult(s), {result.booking.children} child(ren)
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Totals</p>
                <p className="font-medium text-[#123F38] tabular-nums mt-0.5">
                  Total: {formatINR(result.booking.grand_total_paise)}
                </p>
                <p className="text-xs text-[#77746C] tabular-nums">
                  Collected: {formatINR(result.booking.amount_paid_paise)} · Balance:{' '}
                  {formatINR(Math.max(0, result.booking.grand_total_paise - result.booking.amount_paid_paise))}
                </p>
              </div>
            </div>

            {result.booking.gst_number && (
              <div className="p-3.5 bg-[#F7F3EC] text-xs text-[#252724] border border-[#252724]/10">
                GST Invoice Details: <strong>{result.booking.gst_company_name}</strong> · GSTIN:{' '}
                <span className="font-mono">{result.booking.gst_number}</span>
              </div>
            )}

            <div className="text-xs text-[#77746C] pt-3 border-t border-[#252724]/10">
              <strong className="text-[#252724]">Cancellation Policy: </strong>
              {result.booking.cancellation_policy_snapshot}
            </div>

            {!['cancelled', 'refunded', 'completed', 'no_show'].includes(result.booking.status) && (
              <div className="pt-4 border-t border-[#252724]/10 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowModForm((v) => !v);
                    setShowCancelForm(false);
                  }}
                  className="h-10 px-5 border border-[#123F38] text-[#123F38] text-xs tracking-[0.14em] uppercase hover:bg-[#123F38] hover:text-[#F7F3EC] transition-colors cursor-pointer"
                >
                  Request Modification
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelForm((v) => !v);
                    setShowModForm(false);
                  }}
                  className="h-10 px-5 border border-[#9A3412]/50 text-[#9A3412] text-xs tracking-[0.14em] uppercase hover:bg-[#9A3412] hover:text-[#F7F3EC] transition-colors cursor-pointer"
                >
                  Request Cancellation
                </button>
                <Link
                  to="/contact"
                  className="h-10 px-5 border border-[#252724]/20 text-[#252724] text-xs tracking-[0.14em] uppercase inline-flex items-center"
                >
                  Contact Reception
                </Link>
              </div>
            )}

            {showModForm && (
              <form onSubmit={handleModRequest} className="p-5 bg-[#F7F3EC] border border-[#252724]/12 space-y-4">
                <h3 className="font-serif text-2xl text-[#123F38]">Request Stay Modification</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="mod-in" className="block text-xs text-[#77746C] mb-1">New Check-in</label>
                    <input
                      id="mod-in"
                      type="date"
                      min={today}
                      required
                      value={modCheckIn}
                      onChange={(e) => setModCheckIn(e.target.value)}
                      className="w-full h-10 px-2 text-xs bg-[#FFFFFF] border border-[#252724]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="mod-out" className="block text-xs text-[#77746C] mb-1">New Check-out</label>
                    <input
                      id="mod-out"
                      type="date"
                      min={modCheckIn}
                      required
                      value={modCheckOut}
                      onChange={(e) => setModCheckOut(e.target.value)}
                      className="w-full h-10 px-2 text-xs bg-[#FFFFFF] border border-[#252724]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="mod-adults" className="block text-xs text-[#77746C] mb-1">Adults</label>
                    <input
                      id="mod-adults"
                      type="number"
                      min={1}
                      max={10}
                      value={modAdults}
                      onChange={(e) => setModAdults(Number(e.target.value))}
                      className="w-full h-10 px-2 text-xs bg-[#FFFFFF] border border-[#252724]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="mod-child" className="block text-xs text-[#77746C] mb-1">Children</label>
                    <input
                      id="mod-child"
                      type="number"
                      min={0}
                      max={10}
                      value={modChildren}
                      onChange={(e) => setModChildren(Number(e.target.value))}
                      className="w-full h-10 px-2 text-xs bg-[#FFFFFF] border border-[#252724]/15"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Optional note for reception…"
                  value={modNotes}
                  onChange={(e) => setModNotes(e.target.value)}
                  className="w-full p-2.5 text-sm bg-[#FFFFFF] border border-[#252724]/15"
                />
                <button
                  type="submit"
                  className="h-10 px-5 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase cursor-pointer"
                >
                  Submit Modification Request
                </button>
              </form>
            )}

            {showCancelForm && (
              <form onSubmit={handleCancelRequest} className="p-5 bg-[#F7F3EC] border border-[#9A3412]/25 space-y-4">
                <h3 className="font-serif text-2xl text-[#9A3412]">Request Cancellation</h3>
                <p className="text-xs text-[#77746C]">
                  Refund eligibility follows the cancellation policy above. Refunds are never marked issued until confirmed by the payment gateway.
                </p>
                <textarea
                  required
                  minLength={4}
                  rows={2}
                  placeholder="Please share your reason for cancelling…"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full p-2.5 text-sm bg-[#FFFFFF] border border-[#252724]/15"
                />
                <button
                  type="submit"
                  className="h-10 px-5 bg-[#9A3412] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase cursor-pointer"
                >
                  Confirm Cancellation Request
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
