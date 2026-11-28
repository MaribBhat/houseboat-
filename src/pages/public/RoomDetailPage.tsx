import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Maximize2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiFetch } from '../../lib/api';
import { addDaysClientISO, formatINR, getHotelTodayClientISO, usePageSeo } from '../../lib/format';
import { Lightbox, type LightboxImage } from '../../components/common/Lightbox';
import { WhatsAppButton } from '../../components/common/WhatsAppButton';
import type { PriceCalculationResult, RatePlan, RoomCategory } from '../../shared/types';

export function RoomDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data } = useSite();

  const [room, setRoom] = useState<RoomCategory | null>(null);
  const [ratePlans, setRatePlans] = useState<RatePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const today = getHotelTodayClientISO();
  const [checkIn, setCheckIn] = useState(addDaysClientISO(today, 2));
  const [checkOut, setCheckOut] = useState(addDaysClientISO(today, 4));
  const [adults, setAdults] = useState(2);
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [liveQuote, setLiveQuote] = useState<PriceCalculationResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ room: RoomCategory; ratePlans: RatePlan[] }>(`/api/public/rooms/${slug}`)
      .then((res) => {
        if (!active) return;
        setRoom(res.room);
        setRatePlans(res.ratePlans);
        if (res.ratePlans[0]) setSelectedPlanId(res.ratePlans[0].id);
      })
      .catch(() => {
        if (active) setRoom(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  // Fetch live server-calculated quote whenever stay dates or rate plan change
  useEffect(() => {
    if (!room || !selectedPlanId || checkOut <= checkIn) return;
    let active = true;
    setQuoteError(null);
    apiFetch<{ pricing: PriceCalculationResult }>('/api/booking/quote', {
      method: 'POST',
      body: JSON.stringify({
        roomCategoryId: room.id,
        ratePlanId: selectedPlanId,
        checkIn,
        checkOut,
        roomsCount: 1,
        adults,
        children: 0,
      }),
    })
      .then((res) => {
        if (active) setLiveQuote(res.pricing);
      })
      .catch((err: any) => {
        if (active) {
          setLiveQuote(null);
          setQuoteError(err?.message || 'Unable to price these dates.');
        }
      });
    return () => {
      active = false;
    };
  }, [room, selectedPlanId, checkIn, checkOut, adults]);

  usePageSeo({
    title: room ? `${room.name} — ${data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats'}` : 'Room Details',
    description: room?.short_description || 'Inspect cedarwood houseboat specifications, gallery, meal plans, and live direct rates.',
  });

  if (loading) {
    return (
      <div className="pt-32 pb-24 max-w-[1380px] mx-auto px-5 sm:px-8 text-center text-[#77746C]">
        Loading room details…
      </div>
    );
  }

  if (!room) {
    return (
      <div className="pt-32 pb-24 max-w-xl mx-auto px-5 text-center space-y-4">
        <h1 className="font-serif text-4xl text-[#123F38]">Room category not found.</h1>
        <Link to="/rooms" className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#123F38] underline">
          Return to Rooms &amp; Suites
        </Link>
      </div>
    );
  }

  const galleryList: LightboxImage[] = (room.gallery_urls.length > 0 ? room.gallery_urls : [room.main_image_url]).map(
    (url, i) => ({
      url,
      alt: `${room.name} — Perspective ${i + 1}`,
      caption: `${room.name} · Perspective ${i + 1}`,
      isPlaceholder: Boolean(room.is_demo),
    })
  );

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#77746C] hover:text-[#123F38] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Rooms &amp; Suites</span>
        </Link>

        {/* Title & Key Metadata */}
        <div className="pb-8 border-b border-[#252724]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs text-[#9A7D49]">
              {room.category_type} · {room.size_sqm} m² · Up to {room.max_guests} guests · {room.bed_configuration}
            </p>
            <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.06]">{room.name}</h1>
          </div>
          {Boolean(room.is_demo) && (
            <p className="text-xs text-[#9A7D49] italic">
              Demonstration room record — specifications, photography, and rates are editable in Admin → Rooms.
            </p>
          )}
        </div>

        {/* Gallery + Live Pricing Panel */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Gallery & Editorial Specifications */}
          <div className="lg:col-span-7 space-y-10">
            <div>
              <div className="relative bg-[#172B3A]/10 overflow-hidden group">
                <img
                  src={galleryList[activePhotoIdx]?.url || room.main_image_url}
                  alt={galleryList[activePhotoIdx]?.alt || room.name}
                  className="w-full aspect-[4/3] object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Open fullscreen room gallery"
                  className="absolute bottom-4 right-4 h-10 px-4 bg-[#172B3A]/85 text-[#F7F3EC] text-xs tracking-[0.14em] uppercase inline-flex items-center gap-2 hover:bg-[#123F38] cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </button>
              </div>
              {galleryList.length > 1 && (
                <div className="mt-3 flex gap-3 overflow-x-auto">
                  {galleryList.map((img, i) => (
                    <button
                      key={`${img.url}-${i}`}
                      type="button"
                      onClick={() => setActivePhotoIdx(i)}
                      aria-label={`Select photo ${i + 1}`}
                      className={`h-18 w-24 shrink-0 overflow-hidden border transition-opacity cursor-pointer ${
                        i === activePhotoIdx ? 'border-[#123F38] opacity-100' : 'border-transparent opacity-60 hover:opacity-90'
                      }`}
                    >
                      <img src={img.url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="font-serif text-3xl text-[#123F38]">Overview</h2>
              <p className="text-base text-[#252724]/80 leading-[1.8]">{room.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-y border-[#252724]/12 text-sm">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#77746C] mb-1">Room Size &amp; Bedding</p>
                <p className="text-[#252724]">{room.size_sqm} m² · {room.bed_configuration}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#77746C] mb-1">Occupancy</p>
                <p className="text-[#252724]">
                  Base {room.base_occupancy} · Max {room.max_adults} adults, {room.max_children} children (total {room.max_guests})
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#77746C] mb-1">Bathroom</p>
                <p className="text-[#252724]">{room.bathroom_info}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#77746C] mb-1">Available Views</p>
                <p className="text-[#252724]">{room.view_label || 'Subject to room allocation'}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-serif text-3xl text-[#123F38]">Room Facilities</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#252724]/85">
                {room.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[#B79A65] shrink-0" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 bg-[#EDE6DA]/65 p-6 border border-[#252724]/10">
              <h2 className="font-serif text-2xl text-[#123F38]">Room Policies</h2>
              <p className="text-sm text-[#252724]/80 leading-relaxed">{room.policies}</p>
            </div>
          </div>

          {/* Right: Live Rate Estimator & Direct Reservation Panel */}
          <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-6">
            <div className="pb-4 border-b border-[#252724]/10">
              <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49] mb-1">Live Pricing &amp; Availability</p>
              <p className="font-serif text-3xl text-[#123F38] tabular-nums">
                {room.base_rate_paise > 0 ? (
                  <>
                    {formatINR(room.base_rate_paise)}
                    <span className="font-sans text-xs text-[#77746C]"> / night base</span>
                  </>
                ) : (
                  'Rate on request'
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rd-in" className="block text-[11px] uppercase tracking-wider text-[#77746C] mb-1">
                  Check-in
                </label>
                <input
                  id="rd-in"
                  type="date"
                  min={today}
                  value={checkIn}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    if (checkOut <= e.target.value) setCheckOut(addDaysClientISO(e.target.value, 1));
                  }}
                  className="w-full h-10 px-2.5 text-sm tabular-nums bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
              <div>
                <label htmlFor="rd-out" className="block text-[11px] uppercase tracking-wider text-[#77746C] mb-1">
                  Check-out
                </label>
                <input
                  id="rd-out"
                  type="date"
                  min={addDaysClientISO(checkIn, 1)}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full h-10 px-2.5 text-sm tabular-nums bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rd-adults" className="block text-[11px] uppercase tracking-wider text-[#77746C] mb-1">
                Adults
              </label>
              <select
                id="rd-adults"
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
              >
                {Array.from({ length: room.max_adults }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} Adult{n > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] uppercase tracking-wider text-[#77746C]">Meal &amp; Rate Plans</p>
              {ratePlans.map((plan) => (
                <label
                  key={plan.id}
                  className={`block p-3.5 border transition-colors cursor-pointer ${
                    selectedPlanId === plan.id ? 'border-[#123F38] bg-[#F7F3EC]' : 'border-[#252724]/12 hover:border-[#123F38]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-medium text-[#123F38]">
                      <input
                        type="radio"
                        name="ratePlan"
                        checked={selectedPlanId === plan.id}
                        onChange={() => setSelectedPlanId(plan.id)}
                      />
                      {plan.name}
                    </span>
                    <span className="text-xs tabular-nums text-[#9A7D49]">
                      {plan.price_delta_paise > 0 ? `+${formatINR(plan.price_delta_paise)}/nt` : 'Included'}
                    </span>
                  </div>
                  <p className="text-xs text-[#77746C] mt-1 pl-5">{plan.cancellation_policy}</p>
                </label>
              ))}
            </div>

            {liveQuote && (
              <div className="bg-[#F7F3EC] p-4 space-y-2 text-sm border border-[#252724]/10">
                <div className="flex justify-between">
                  <span className="text-[#77746C]">Room Charges ({liveQuote.nights} nights)</span>
                  <span className="tabular-nums">{formatINR(liveQuote.room_subtotal_paise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77746C]">Taxes ({(liveQuote.tax_percent_bps / 100).toFixed(1)}%)</span>
                  <span className="tabular-nums">{formatINR(liveQuote.tax_paise)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#252724]/12 font-medium text-[#123F38]">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">{formatINR(liveQuote.grand_total_paise)}</span>
                </div>
              </div>
            )}

            {quoteError && <p className="text-xs text-[#9A3412]">{quoteError}</p>}

            <button
              type="button"
              onClick={() => {
                const qs = new URLSearchParams({
                  checkIn,
                  checkOut,
                  adults: String(adults),
                  children: '0',
                  rooms: '1',
                  room: String(room.id),
                  ...(selectedPlanId ? { plan: String(selectedPlanId) } : {}),
                });
                navigate(`/book?${qs.toString()}`);
              }}
              className="w-full h-12 bg-[#123F38] text-[#F7F3EC] text-xs font-semibold tracking-[0.16em] uppercase flex items-center justify-center gap-2 hover:bg-[#172B3A] transition-colors cursor-pointer"
            >
              <span>Check Availability &amp; Reserve</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <WhatsAppButton
              variant="button"
              className="w-full"
              label="Enquire for this Suite on WhatsApp"
              customMessage={`Hello! I am interested in reserving the ${room.name} at ${data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats'}, Ghat No. 9, Dal Lake (${checkIn} to ${checkOut}).`}
            />
          </aside>
        </div>
      </div>

      {lightboxOpen && (
        <Lightbox
          images={galleryList}
          index={activePhotoIdx}
          onClose={() => setLightboxOpen(false)}
          onChange={setActivePhotoIdx}
        />
      )}
    </div>
  );
}
