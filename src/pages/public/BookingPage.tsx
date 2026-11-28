import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  CreditCard,
  Printer,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiFetch } from '../../lib/api';
import {
  addDaysClientISO,
  formatINR,
  formatReadableDate,
  getHotelTodayClientISO,
  usePageSeo,
} from '../../lib/format';
import { BookingWidget } from '../../components/common/BookingWidget';
import { WhatsAppButton } from '../../components/common/WhatsAppButton';
import type {
  BookingRecord,
  PriceCalculationResult,
  RatePlan,
  RoomCategory,
} from '../../shared/types';

interface SearchOption {
  category: RoomCategory;
  minAvailableRooms: number;
  canAccommodate: boolean;
  occupancyReason?: string;
  ratePlans: Array<{
    plan: RatePlan;
    pricing: PriceCalculationResult | null;
    pricingError?: string;
  }>;
}

interface SearchResponse {
  checkIn: string;
  checkOut: string;
  nights: number;
  roomsCount: number;
  adults: number;
  children: number;
  options: SearchOption[];
}

type BookingStage = 'select' | 'extras_guest' | 'payment' | 'confirmation';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

export function BookingPage() {
  const { data } = useSite();
  const [searchParams] = useSearchParams();
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: `Book Your Stay — ${hotelName}`,
    description: `Check live nightly room availability, transparent pricing, and reserve directly with ${hotelName} in Srinagar.`,
  });

  const today = getHotelTodayClientISO();
  const [query, setQuery] = useState({
    checkIn: searchParams.get('checkIn') || addDaysClientISO(today, 2),
    checkOut: searchParams.get('checkOut') || addDaysClientISO(today, 4),
    adults: Math.max(1, Number(searchParams.get('adults')) || 2),
    children: Math.max(0, Number(searchParams.get('children')) || 0),
    roomsCount: Math.max(1, Number(searchParams.get('rooms')) || 1),
  });

  const [stage, setStage] = useState<BookingStage>('select');
  const [searching, setSearching] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<SearchResponse | null>(null);

  const [selectedRoom, setSelectedRoom] = useState<RoomCategory | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<RatePlan | null>(null);
  const [addonQtys, setAddonQtys] = useState<Record<number, number>>({});
  const [promoInput, setPromoInput] = useState(searchParams.get('promo') || '');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(searchParams.get('promo') || null);
  const [promoMsg, setPromoMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [quote, setQuote] = useState<PriceCalculationResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Guest info & requests
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('India');
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [wantGst, setWantGst] = useState(false);
  const [gstCompanyName, setGstCompanyName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [occasion, setOccasion] = useState('');
  const [dietary, setDietary] = useState('');
  const [accessibility, setAccessibility] = useState('');
  const [arrivalTime, setArrivalTime] = useState('12:00 - 15:00');
  const [earlyCheckIn, setEarlyCheckIn] = useState(false);
  const [airportTransfer, setAirportTransfer] = useState(false);
  const [guestNotes, setGuestNotes] = useState('');

  // Hold, checkout, payment, confirmation
  const [holdId, setHoldId] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [honestPaymentNote, setHonestPaymentNote] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<{ status: string; detail: string } | null>(null);

  const runSearch = useCallback(
    async (params: typeof query) => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await apiFetch<SearchResponse>('/api/booking/search', {
          method: 'POST',
          body: JSON.stringify({ ...params, promoCode: appliedPromo }),
        });
        setAvailability(res);
      } catch (err: any) {
        setSearchError(err?.message || 'Unable to query availability.');
        setAvailability(null);
      } finally {
        setSearching(false);
      }
    },
    [appliedPromo]
  );

  useEffect(() => {
    runSearch(query);
  }, [query, runSearch]);

  // Live quote recalculation when addons or promo change in Step 2
  const refreshQuote = useCallback(
    async (room: RoomCategory, plan: RatePlan, qtys: Record<number, number>, promo: string | null) => {
      setQuoteLoading(true);
      try {
        const addons = Object.entries(qtys)
          .filter(([, q]) => q > 0)
          .map(([id, quantity]) => ({ addonId: Number(id), quantity }));
        const res = await apiFetch<{ pricing: PriceCalculationResult }>('/api/booking/quote', {
          method: 'POST',
          body: JSON.stringify({
            roomCategoryId: room.id,
            ratePlanId: plan.id,
            checkIn: query.checkIn,
            checkOut: query.checkOut,
            roomsCount: query.roomsCount,
            adults: query.adults,
            children: query.children,
            promoCode: promo,
            addons,
          }),
        });
        setQuote(res.pricing);
      } catch (err: any) {
        if (promo) {
          setPromoMsg({ type: 'err', text: err?.message || 'Promotional code is not eligible.' });
          setAppliedPromo(null);
        }
      } finally {
        setQuoteLoading(false);
      }
    },
    [query]
  );

  useEffect(() => {
    if (stage === 'extras_guest' && selectedRoom && selectedPlan) {
      refreshQuote(selectedRoom, selectedPlan, addonQtys, appliedPromo);
    }
  }, [stage, selectedRoom, selectedPlan, addonQtys, appliedPromo, refreshQuote]);

  // Live countdown timer for temporary hold
  useEffect(() => {
    if (!holdExpiresAt || stage === 'confirmation') return;
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(diff);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt, stage]);

  const handleSelectRoomPlan = (room: RoomCategory, plan: RatePlan, pricing: PriceCalculationResult) => {
    setSelectedRoom(room);
    setSelectedPlan(plan);
    setQuote(pricing);
    setStage('extras_guest');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyPromo = async () => {
    if (!selectedRoom || !selectedPlan || !quote) return;
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      setPromoMsg(null);
      return;
    }
    setPromoMsg(null);
    try {
      const res = await apiFetch<{ valid: boolean; code: string; title: string; discountPaise: number }>(
        '/api/booking/validate-promo',
        {
          method: 'POST',
          body: JSON.stringify({
            code,
            roomCategoryId: selectedRoom.id,
            ratePlanId: selectedPlan.id,
            checkIn: query.checkIn,
            checkOut: query.checkOut,
            nights: quote.nights,
            roomSubtotalPaise: quote.room_subtotal_paise,
          }),
        }
      );
      setAppliedPromo(res.code);
      setPromoMsg({ type: 'ok', text: `${res.title} applied (−${formatINR(res.discountPaise)}).` });
    } catch (err: any) {
      setAppliedPromo(null);
      setPromoMsg({ type: 'err', text: err?.message || 'Invalid promotional code.' });
    }
  };

  // Step 6 -> 7 -> 8: Atomically place inventory hold + create pending_payment booking
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !selectedPlan) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const addons = Object.entries(addonQtys)
        .filter(([, q]) => q > 0)
        .map(([id, quantity]) => ({ addonId: Number(id), quantity }));

      const holdRes = await apiFetch<{
        holdId: string;
        expiresAt: string;
        pricing: PriceCalculationResult;
      }>('/api/booking/hold', {
        method: 'POST',
        body: JSON.stringify({
          roomCategoryId: selectedRoom.id,
          ratePlanId: selectedPlan.id,
          checkIn: query.checkIn,
          checkOut: query.checkOut,
          roomsCount: query.roomsCount,
          adults: query.adults,
          children: query.children,
          promoCode: appliedPromo,
          addons,
        }),
      });

      setHoldId(holdRes.holdId);
      setHoldExpiresAt(holdRes.expiresAt);
      setQuote(holdRes.pricing);

      const checkoutRes = await apiFetch<{ booking: BookingRecord }>('/api/booking/checkout', {
        method: 'POST',
        body: JSON.stringify({
          holdId: holdRes.holdId,
          guest: { fullName, email, phone, country, consentMarketing },
          specialRequests: {
            occasion,
            dietary,
            accessibility,
            arrivalTime,
            earlyCheckIn,
            airportTransfer,
            notes: guestNotes,
          },
          gstCompanyName: wantGst ? gstCompanyName : null,
          gstNumber: wantGst ? gstNumber : null,
        }),
      });

      setBooking(checkoutRes.booking);
      setStage('payment');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setActionError(err?.message || 'Unable to lock room inventory for checkout.');
    } finally {
      setActionLoading(false);
    }
  };

  // Real Razorpay Checkout flow (when server credentials are configured)
  const handleRazorpayPayment = async () => {
    if (!booking) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const order = await apiFetch<{
        orderId: string;
        amountPaise: number;
        currency: string;
        mode: string;
        keyIdPublic: string | null;
      }>('/api/booking/payment/order', {
        method: 'POST',
        body: JSON.stringify({ bookingId: booking.id }),
      });

      if (!order.keyIdPublic) {
        setActionError(
          'Razorpay live credentials are not configured on the server. Use "Submit Reservation Hold (Pay at Property / Front Desk Link)" below.'
        );
        setActionLoading(false);
        return;
      }

      // Load official Razorpay checkout script on demand
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Could not load Razorpay Checkout script.'));
          document.body.appendChild(script);
        });
      }

      const rzp = new window.Razorpay({
        key: order.keyIdPublic,
        amount: order.amountPaise,
        currency: order.currency,
        name: hotelName,
        description: `Reservation ${booking.booking_reference}`,
        order_id: order.orderId,
        prefill: { name: fullName, email, contact: phone },
        theme: { color: '#123F38' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await apiFetch<{
              booking: BookingRecord;
              notification: { status: string; detail: string };
            }>('/api/booking/payment/verify', {
              method: 'POST',
              body: JSON.stringify({
                bookingId: booking.id,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            setBooking(verifyRes.booking);
            setNotifStatus(verifyRes.notification);
            setStage('confirmation');
          } catch (err: any) {
            setActionError(err?.message || 'Payment signature verification failed.');
          }
        },
      });
      rzp.open();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to initiate Razorpay payment order.');
    } finally {
      setActionLoading(false);
    }
  };

  // Honest unpaid reservation request when gateway is unconfigured (never fakes paid status)
  const handleSubmitUnpaidHold = async () => {
    if (!booking) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await apiFetch<{
        booking: BookingRecord;
        notification: { status: string; detail: string };
        honestPaymentNote?: string;
      }>('/api/booking/submit-unpaid-request', {
        method: 'POST',
        body: JSON.stringify({ bookingId: booking.id }),
      });
      setBooking(res.booking);
      setNotifStatus(res.notification);
      setHonestPaymentNote(res.honestPaymentNote || null);
      setStage('confirmation');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setActionError(err?.message || 'Could not finalize reservation request.');
    } finally {
      setActionLoading(false);
    }
  };

  const gw = data?.paymentGateway;
  const preferredRoomId = Number(searchParams.get('room')) || null;

  const steps = [
    { key: 'select', label: '01. Availability & Room' },
    { key: 'extras_guest', label: '02. Extras & Guest Details' },
    { key: 'payment', label: '03. Summary & Payment' },
    { key: 'confirmation', label: '04. Confirmation' },
  ];

  return (
    <div className="pt-24 lg:pt-28 pb-24 bg-[#F7F3EC] min-h-screen">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
        {/* Header & Progress Bar */}
        <div className="pb-8 border-b border-[#252724]/12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-2">Direct Reservation Engine</p>
              <h1 className="font-serif text-4xl sm:text-5xl font-light text-[#123F38]">Book Your Stay</h1>
            </div>
            {holdId && stage !== 'confirmation' && (
              <div className="flex items-center gap-2 text-xs bg-[#EDE6DA] border border-[#B79A65]/40 px-4 py-2 text-[#123F38] tabular-nums">
                <Clock className="w-4 h-4 text-[#B79A65]" />
                <span>
                  Inventory Hold <strong className="font-mono">{holdId}</strong> ·{' '}
                  {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')} remaining
                </span>
              </div>
            )}
          </div>

          <ol className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {steps.map((st, idx) => {
              const currentIdx = steps.findIndex((x) => x.key === stage);
              const isDone = idx < currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <li
                  key={st.key}
                  className={`py-2.5 px-3 border-b-2 transition-colors ${
                    isCurrent
                      ? 'border-[#123F38] text-[#123F38] font-medium'
                      : isDone
                        ? 'border-[#B79A65] text-[#9A7D49]'
                        : 'border-[#252724]/12 text-[#77746C]'
                  }`}
                >
                  {st.label}
                </li>
              );
            })}
          </ol>
        </div>

        {/* STAGE 1: SEARCH & LIVE AVAILABILITY */}
        {stage === 'select' && (
          <div className="mt-8 space-y-10">
            <BookingWidget
              variant="surface"
              initialCheckIn={query.checkIn}
              initialCheckOut={query.checkOut}
              initialAdults={query.adults}
              initialChildren={query.children}
              initialRooms={query.roomsCount}
              onSearchSubmit={(next) => setQuery(next)}
            />

            {searching && (
              <div className="py-12 text-center text-sm text-[#77746C]">
                Checking real-time nightly inventory across all room categories…
              </div>
            )}

            {searchError && (
              <div role="alert" className="p-5 border border-[#9A3412]/30 bg-[#9A3412]/8 text-sm text-[#9A3412] flex items-center gap-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{searchError}</span>
              </div>
            )}

            {!searching && availability && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#77746C]">
                  <span>
                    Showing live availability for <strong className="text-[#252724]">{formatReadableDate(availability.checkIn)}</strong> to{' '}
                    <strong className="text-[#252724]">{formatReadableDate(availability.checkOut)}</strong> ({availability.nights} night
                    {availability.nights > 1 ? 's' : ''}) · {availability.roomsCount} room(s) · {availability.adults} adult(s)
                    {availability.children > 0 ? `, ${availability.children} child(ren)` : ''}
                  </span>
                  {appliedPromo && (
                    <span className="font-mono text-[#123F38]">Active Promo: {appliedPromo}</span>
                  )}
                </div>

                {availability.options.length === 0 ? (
                  <div className="p-10 bg-[#FFFFFF] border border-[#252724]/12 text-center space-y-2">
                    <h2 className="font-serif text-3xl text-[#123F38]">No room categories configured yet.</h2>
                    <p className="text-sm text-[#77746C]">Please contact reception directly for stay enquiries.</p>
                  </div>
                ) : (
                  availability.options
                    .slice()
                    .sort((a, b) => (b.category.id === preferredRoomId ? 1 : 0) - (a.category.id === preferredRoomId ? 1 : 0))
                    .map((opt) => {
                      const availableEnough = opt.minAvailableRooms >= query.roomsCount && opt.canAccommodate;
                      return (
                        <div
                          key={opt.category.id}
                          className={`bg-[#FFFFFF] border p-6 sm:p-8 ${
                            opt.category.id === preferredRoomId ? 'border-[#123F38]' : 'border-[#252724]/12'
                          }`}
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                            <div className="lg:col-span-4 space-y-3">
                              <img
                                src={opt.category.main_image_url}
                                alt={opt.category.name}
                                className="w-full aspect-[4/3] object-cover bg-[#172B3A]/10"
                              />
                              <p className="text-xs text-[#77746C]">
                                {opt.category.size_sqm} m² · {opt.category.bed_configuration} · Max {opt.category.max_guests} guests
                              </p>
                              <p className="text-xs text-[#123F38] font-medium tabular-nums">
                                {opt.minAvailableRooms > 0
                                  ? `${opt.minAvailableRooms} room${opt.minAvailableRooms > 1 ? 's' : ''} available across all nights`
                                  : 'Sold out for selected dates'}
                              </p>
                            </div>

                            <div className="lg:col-span-8 space-y-5">
                              <div>
                                <h2 className="font-serif text-3xl text-[#123F38]">{opt.category.name}</h2>
                                <p className="text-sm text-[#252724]/75 mt-1 leading-relaxed">{opt.category.short_description}</p>
                                <p className="text-xs text-[#77746C] mt-2">{opt.category.amenities.join(' · ')}</p>
                              </div>

                              {!availableEnough ? (
                                <div className="p-4 bg-[#EDE6DA]/70 border border-[#252724]/12 text-sm text-[#9A7D49]">
                                  {opt.occupancyReason ||
                                    `Only ${opt.minAvailableRooms} room(s) available for your dates (requested ${query.roomsCount}). Try adjusting dates or room count.`}
                                </div>
                              ) : (
                                <div className="divide-y divide-[#252724]/12 border-t border-[#252724]/12">
                                  {opt.ratePlans.map(({ plan, pricing, pricingError }) => (
                                    <div
                                      key={plan.id}
                                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                    >
                                      <div className="space-y-1 max-w-md">
                                        <p className="text-sm font-medium text-[#123F38]">
                                          {plan.name}{' '}
                                          <span className="font-normal text-xs text-[#9A7D49]">· {plan.meal_inclusion}</span>
                                        </p>
                                        <p className="text-xs text-[#77746C]">{plan.cancellation_policy}</p>
                                        {pricingError && <p className="text-xs text-[#9A3412]">{pricingError}</p>}
                                      </div>

                                      {pricing ? (
                                        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                                          <div className="text-right">
                                            <p className="font-serif text-2xl text-[#123F38] tabular-nums">
                                              {formatINR(pricing.grand_total_paise)}
                                            </p>
                                            <p className="text-[11px] text-[#77746C] tabular-nums">
                                              Total incl. taxes ({pricing.nights} nt{pricing.nights > 1 ? 's' : ''})
                                            </p>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => handleSelectRoomPlan(opt.category, plan, pricing)}
                                            className="h-10 px-5 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase hover:bg-[#172B3A] whitespace-nowrap cursor-pointer"
                                          >
                                            Select
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="text-xs text-[#77746C]">Unavailable</span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            )}
          </div>
        )}

        {/* STAGE 2: EXTRAS, PROMO CODE, GUEST DETAILS & SPECIAL REQUESTS */}
        {stage === 'extras_guest' && selectedRoom && selectedPlan && quote && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <form onSubmit={handleProceedToPayment} className="lg:col-span-7 space-y-10">
              <button
                type="button"
                onClick={() => setStage('select')}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#77746C] hover:text-[#123F38] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Change Room or Dates</span>
              </button>

              {/* Step 5: Eligible Add-ons */}
              {(data?.addons ?? []).length > 0 && (
                <section className="bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-4">
                  <div>
                    <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Optional Services</p>
                    <h2 className="font-serif text-3xl text-[#123F38]">Enhance Your Stay</h2>
                  </div>
                  <div className="divide-y divide-[#252724]/10">
                    {(data?.addons ?? []).map((addon) => {
                      const qty = addonQtys[addon.id] || 0;
                      return (
                        <div key={addon.id} className="py-4 flex items-center justify-between gap-4">
                          <div className="space-y-0.5">
                            <p className="text-sm font-medium text-[#123F38]">{addon.name}</p>
                            <p className="text-xs text-[#77746C]">{addon.description}</p>
                            <p className="text-xs text-[#9A7D49] tabular-nums">
                              {formatINR(addon.price_paise)} · {addon.pricing_mode.replace('_', ' ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              aria-label={`Remove ${addon.name}`}
                              onClick={() => setAddonQtys((p) => ({ ...p, [addon.id]: Math.max(0, (p[addon.id] || 0) - 1) }))}
                              className="h-9 w-9 border border-[#252724]/20 flex items-center justify-center cursor-pointer"
                            >
                              −
                            </button>
                            <span className="w-6 text-center text-sm tabular-nums">{qty}</span>
                            <button
                              type="button"
                              aria-label={`Add ${addon.name}`}
                              onClick={() => setAddonQtys((p) => ({ ...p, [addon.id]: Math.min(5, (p[addon.id] || 0) + 1) }))}
                              className="h-9 w-9 border border-[#252724]/20 flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Promo Code */}
              <section className="bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-3">
                <label htmlFor="bk-promo" className="flex items-center gap-2 text-xs tracking-[0.18em] uppercase text-[#9A7D49]">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Promotional Code</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="bk-promo"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="e.g. DIRECT10 or LONGERSTAY15"
                    className="flex-1 h-11 px-3 text-sm font-mono uppercase bg-[#F7F3EC] border border-[#252724]/15"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="h-11 px-5 border border-[#123F38] text-[#123F38] text-xs tracking-[0.14em] uppercase hover:bg-[#123F38] hover:text-[#F7F3EC] transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoMsg && (
                  <p className={`text-xs ${promoMsg.type === 'ok' ? 'text-[#123F38]' : 'text-[#9A3412]'}`}>
                    {promoMsg.text}
                  </p>
                )}
              </section>

              {/* Step 6: Guest Information */}
              <section className="bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-5">
                <div>
                  <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Guest Information</p>
                  <h2 className="font-serif text-3xl text-[#123F38]">Primary Guest Details</h2>
                  <p className="text-xs text-[#77746C] mt-1">
                    No account is required. You will retrieve this reservation using your booking reference and email.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-name" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                      Full Name *
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-email" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                      Email Address *
                    </label>
                    <input
                      id="bk-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-phone" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                      Telephone (with country code) *
                    </label>
                    <input
                      id="bk-phone"
                      type="tel"
                      required
                      minLength={7}
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-country" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                      Country of Residence *
                    </label>
                    <input
                      id="bk-country"
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                    />
                  </div>
                </div>

                {/* Optional GST Invoice Details */}
                <div className="pt-2 border-t border-[#252724]/10 space-y-3">
                  <label className="flex items-center gap-2.5 text-sm text-[#252724] cursor-pointer">
                    <input type="checkbox" checked={wantGst} onChange={(e) => setWantGst(e.target.checked)} />
                    <span>Require Corporate GST Invoice Details (Optional)</span>
                  </label>
                  {wantGst && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label htmlFor="bk-gst-co" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                          Company Name
                        </label>
                        <input
                          id="bk-gst-co"
                          type="text"
                          value={gstCompanyName}
                          onChange={(e) => setGstCompanyName(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                        />
                      </div>
                      <div>
                        <label htmlFor="bk-gst-num" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                          GSTIN
                        </label>
                        <input
                          id="bk-gst-num"
                          type="text"
                          value={gstNumber}
                          onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                          className="w-full h-10 px-3 text-sm font-mono uppercase bg-[#F7F3EC] border border-[#252724]/15"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Structured Special Requests (Explicitly labelled requests, not guaranteed) */}
                <div className="pt-4 border-t border-[#252724]/10 space-y-4">
                  <div>
                    <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Special Requests</p>
                    <p className="text-xs text-[#77746C] mt-0.5">
                      Special requests are noted for our hospitality team and remain subject to availability and confirmation.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-occ" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                        Occasion Request
                      </label>
                      <select
                        id="bk-occ"
                        value={occasion}
                        onChange={(e) => setOccasion(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                      >
                        <option value="">None</option>
                        <option value="Honeymoon Arrangement Request">Honeymoon Arrangement Request</option>
                        <option value="Anniversary Arrangement Request">Anniversary Arrangement Request</option>
                        <option value="Birthday Arrangement Request">Birthday Arrangement Request</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bk-arr" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                        Estimated Arrival Window
                      </label>
                      <select
                        id="bk-arr"
                        value={arrivalTime}
                        onChange={(e) => setArrivalTime(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                      >
                        <option value="Before 12:00 PM (Early Check-in Request)">Before 12:00 PM (Early Check-in Request)</option>
                        <option value="12:00 - 15:00">12:00 – 15:00 IST</option>
                        <option value="15:00 - 19:00">15:00 – 19:00 IST</option>
                        <option value="After 19:00 (Evening Shikara Crossing)">After 19:00 (Evening Shikara Crossing)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-diet" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                        Dietary Request
                      </label>
                      <input
                        id="bk-diet"
                        type="text"
                        placeholder="Vegetarian, Jain, allergies…"
                        value={dietary}
                        onChange={(e) => setDietary(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="bk-acc" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                        Accessibility Request
                      </label>
                      <input
                        id="bk-acc"
                        type="text"
                        placeholder="Lower floor preference, mobility notes…"
                        value={accessibility}
                        onChange={(e) => setAccessibility(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-5 text-sm">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={earlyCheckIn} onChange={(e) => setEarlyCheckIn(e.target.checked)} />
                      <span>Request early check-in</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={airportTransfer} onChange={(e) => setAirportTransfer(e.target.checked)} />
                      <span>Request airport transfer quote</span>
                    </label>
                  </div>

                  <div>
                    <label htmlFor="bk-notes" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                      Additional Notes
                    </label>
                    <textarea
                      id="bk-notes"
                      rows={3}
                      value={guestNotes}
                      onChange={(e) => setGuestNotes(e.target.value)}
                      className="w-full p-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#77746C] cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={consentMarketing}
                    onChange={(e) => setConsentMarketing(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I would like to receive occasional seasonal stay notes from {hotelName}. Required booking updates are sent separately.
                  </span>
                </label>

                {actionError && (
                  <p role="alert" className="p-3.5 border border-[#9A3412]/30 bg-[#9A3412]/8 text-xs text-[#9A3412]">
                    {actionError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-full h-12 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase flex items-center justify-center gap-2 hover:bg-[#172B3A] disabled:opacity-60 cursor-pointer"
                >
                  <span>{actionLoading ? 'Placing Atomic Room Hold…' : 'Hold Rooms & Review Payment'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </section>
            </form>

            {/* Step 7: Itemized Live Summary Sidebar */}
            <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-5">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Stay Summary</p>
                <h2 className="font-serif text-3xl text-[#123F38] mt-1">{selectedRoom.name}</h2>
                <p className="text-xs text-[#77746C] mt-1">
                  {selectedPlan.name} · {selectedPlan.meal_inclusion}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 py-4 border-y border-[#252724]/10 text-xs">
                <div>
                  <span className="text-[#77746C] block">Check-in</span>
                  <span className="font-medium text-[#252724]">{formatReadableDate(quote.check_in)}</span>
                </div>
                <div>
                  <span className="text-[#77746C] block">Check-out</span>
                  <span className="font-medium text-[#252724]">{formatReadableDate(quote.check_out)}</span>
                </div>
                <div>
                  <span className="text-[#77746C] block">Duration</span>
                  <span className="tabular-nums">{quote.nights} night(s) · {quote.rooms_requested} room(s)</span>
                </div>
                <div>
                  <span className="text-[#77746C] block">Guests</span>
                  <span className="tabular-nums">{quote.adults} adult(s){quote.children > 0 ? `, ${quote.children} child(ren)` : ''}</span>
                </div>
              </div>

              {/* Nightly Breakdown */}
              <div className="space-y-1.5 text-xs">
                <p className="uppercase tracking-wider text-[#77746C]">Nightly Breakdown</p>
                {quote.nightly_breakdown.map((n) => (
                  <div key={n.date} className="flex justify-between gap-2 text-[#252724]/80">
                    <span className="tabular-nums">
                      {n.date} <span className="text-[#77746C]">({n.rule_label})</span>
                    </span>
                    <span className="tabular-nums">{formatINR(n.night_total_paise)}</span>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#252724]/12 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#77746C]">Room Charges</span>
                  <span className="tabular-nums">{formatINR(quote.room_subtotal_paise)}</span>
                </div>
                {quote.addons_subtotal_paise > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#77746C]">Add-on Services</span>
                    <span className="tabular-nums">{formatINR(quote.addons_subtotal_paise)}</span>
                  </div>
                )}
                {quote.discount_paise > 0 && (
                  <div className="flex justify-between text-[#123F38]">
                    <span>Promotion ({quote.applied_promo_code})</span>
                    <span className="tabular-nums">−{formatINR(quote.discount_paise)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#77746C]">Taxes ({(quote.tax_percent_bps / 100).toFixed(1)}%)</span>
                  <span className="tabular-nums">{formatINR(quote.tax_paise)}</span>
                </div>
                {quote.service_fee_paise > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#77746C]">Service Fee</span>
                    <span className="tabular-nums">{formatINR(quote.service_fee_paise)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-[#252724]/15 text-base font-medium text-[#123F38]">
                  <span>Total Stay Amount</span>
                  <span className="tabular-nums">{quoteLoading ? '…' : formatINR(quote.grand_total_paise)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#9A7D49]">
                  <span>Advance Payable Now ({(quote.deposit_percent_bps / 100).toFixed(0)}%)</span>
                  <span className="tabular-nums font-medium">{formatINR(quote.deposit_due_paise)}</span>
                </div>
                {quote.remaining_due_paise > 0 && (
                  <div className="flex justify-between text-xs text-[#77746C]">
                    <span>Balance at Property</span>
                    <span className="tabular-nums">{formatINR(quote.remaining_due_paise)}</span>
                  </div>
                )}
              </div>

              <div className="bg-[#F7F3EC] p-3.5 text-xs text-[#77746C] leading-relaxed border border-[#252724]/10">
                <strong className="text-[#252724] block mb-0.5">Cancellation Policy</strong>
                {selectedPlan.cancellation_policy}
              </div>
            </aside>
          </div>
        )}

        {/* STAGE 3: PAYMENT (REAL RAZORPAY OR HONEST UNCONFIGURED HOLD) */}
        {stage === 'payment' && booking && quote && (
          <div className="mt-10 max-w-3xl mx-auto bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-10 space-y-6">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#252724]/12">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Step 8 · Payment Verification</p>
                <h2 className="font-serif text-3xl text-[#123F38] mt-1">Complete Your Reservation</h2>
                <p className="text-xs text-[#77746C] mt-1">
                  Reference <strong className="font-mono text-[#252724]">{booking.booking_reference}</strong> · Inventory held securely on server.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#77746C]">Payable Now</p>
                <p className="font-serif text-3xl text-[#123F38] tabular-nums">{formatINR(booking.deposit_due_paise)}</p>
              </div>
            </div>

            <div className="p-4 bg-[#F7F3EC] border border-[#252724]/10 text-xs text-[#252724]/80 space-y-1.5">
              <div className="flex items-center gap-2 font-medium text-[#123F38]">
                <ShieldCheck className="w-4 h-4 text-[#B79A65]" />
                <span>Payment Gateway Status: {gw?.configured ? `Razorpay (${gw.mode.toUpperCase()})` : 'Razorpay Onboarding Pending'}</span>
              </div>
              <p className="leading-relaxed text-[#77746C]">{gw?.message}</p>
            </div>

            {actionError && (
              <p role="alert" className="p-3.5 border border-[#9A3412]/30 bg-[#9A3412]/8 text-xs text-[#9A3412]">
                {actionError}
              </p>
            )}

            <div className="space-y-3 pt-2">
              {gw?.configured ? (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleRazorpayPayment}
                  className="w-full h-12 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase flex items-center justify-center gap-2 hover:bg-[#172B3A] cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 text-[#B79A65]" />
                  <span>{actionLoading ? 'Connecting to Razorpay…' : `Pay ${formatINR(booking.deposit_due_paise)} via Razorpay (UPI / Card)`}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleSubmitUnpaidHold}
                    className="w-full h-12 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase flex items-center justify-center gap-2 hover:bg-[#172B3A] cursor-pointer"
                  >
                    <span>
                      {actionLoading
                        ? 'Saving Reservation Reference…'
                        : 'Save Reservation Hold (Front Desk Payment Verification)'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-[#77746C] text-center">
                    Online payment is not simulated. Your reservation is persisted honestly as <span className="font-mono">pending_payment / unpaid</span> until Razorpay credentials are connected or staff confirms settlement in Admin.
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* STAGE 4: CONFIRMATION / RESERVATION RECEIPT */}
        {stage === 'confirmation' && booking && (
          <div className="mt-10 max-w-3xl mx-auto bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#252724]/12">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs tracking-[0.18em] uppercase text-[#123F38]">
                  <Check className="w-4 h-4 text-[#B79A65]" />
                  <span>
                    {booking.status === 'confirmed'
                      ? 'Reservation Confirmed'
                      : 'Reservation Recorded — Awaiting Payment Verification'}
                  </span>
                </div>
                <h2 className="font-serif text-4xl text-[#123F38]">{booking.booking_reference}</h2>
                <p className="text-sm text-[#77746C]">
                  Guest: {booking.guest_name} ({booking.guest_email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 border border-[#252724]/20 text-xs tracking-[0.14em] uppercase inline-flex items-center gap-2 hover:border-[#123F38] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Summary</span>
              </button>
            </div>

            {honestPaymentNote && (
              <div className="p-4 bg-[#EDE6DA] border border-[#B79A65]/45 text-xs text-[#252724] leading-relaxed">
                <strong>Payment Status Notice:</strong> {honestPaymentNote}
              </div>
            )}

            {notifStatus && (
              <div className="p-3.5 bg-[#F7F3EC] border border-[#252724]/10 text-xs text-[#77746C]">
                <strong>Email Dispatch Status ({notifStatus.status}):</strong> {notifStatus.detail}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-4 border-y border-[#252724]/10 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Room &amp; Rate Plan</p>
                <p className="font-medium text-[#123F38] mt-0.5">{booking.room_category_name}</p>
                <p className="text-xs text-[#77746C]">{booking.rate_plan_name}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Stay Dates</p>
                <p className="font-medium text-[#123F38] mt-0.5">
                  {formatReadableDate(booking.check_in)} → {formatReadableDate(booking.check_out)} ({booking.nights} nights)
                </p>
                <p className="text-xs text-[#77746C]">
                  {booking.rooms_count} room(s) · {booking.adults} adult(s)
                  {booking.children > 0 ? `, ${booking.children} child(ren)` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Financial Summary</p>
                <p className="font-medium text-[#123F38] tabular-nums mt-0.5">
                  Total: {formatINR(booking.grand_total_paise)}
                </p>
                <p className="text-xs text-[#77746C] tabular-nums">
                  Paid: {formatINR(booking.amount_paid_paise)} · Status: {booking.payment_status}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#77746C]">Property Contact</p>
                <p className="text-sm text-[#252724] mt-0.5">{data?.settings.phone}</p>
                <p className="text-xs text-[#77746C]">{data?.settings.email}</p>
              </div>
            </div>

            <div className="text-xs text-[#77746C] leading-relaxed">
              <strong className="text-[#252724]">Cancellation Policy: </strong>
              {booking.cancellation_policy_snapshot}
            </div>

            <div className="p-4 bg-[#EDE6DA]/60 border border-[#B79A65]/35 text-xs text-[#252724] space-y-2">
              <p className="font-serif text-base text-[#123F38] font-medium">Ghat No. 9, Dal Lake Arrival Notice</p>
              <p className="leading-relaxed">
                Your stay at <strong>{hotelName}</strong> checks in at 12:00 PM IST from Boulevard Road, Ghat No. 9 (opposite New Park Hotel). Please message our houseboat caretaker on WhatsApp prior to arrival for luggage assistance and private Shikara boarding to our carved verandah.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap gap-3 items-center">
              <WhatsAppButton
                variant="button"
                label="Message Houseboat Team on WhatsApp"
                customMessage={`Hello! I have created reservation reference ${booking.booking_reference} for ${booking.room_category_name} (${booking.check_in} to ${booking.check_out}) for ${booking.guest_name}. Please coordinate my arrival at Ghat No. 9, Dal Lake.`}
              />
              <Link
                to={`/manage-booking?ref=${encodeURIComponent(booking.booking_reference)}&email=${encodeURIComponent(booking.guest_email || '')}`}
                className="h-11 px-6 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase inline-flex items-center hover:bg-[#172B3A] transition-colors"
              >
                Open in Manage Booking
              </Link>
              <Link
                to="/"
                className="h-11 px-6 border border-[#252724]/20 text-[#252724] text-xs tracking-[0.16em] uppercase inline-flex items-center hover:bg-[#EDE6DA] transition-colors"
              >
                Return Home
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
