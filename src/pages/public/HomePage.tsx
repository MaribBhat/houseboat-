import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Anchor,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Instagram,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Moon,
  Waves,
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { BookingWidget } from '../../components/common/BookingWidget';
import { KhatambandDivider, OrganicEditorialCurve } from '../../components/common/KhatambandDivider';
import { Lightbox, type LightboxImage } from '../../components/common/Lightbox';
import { WhatsAppButton } from '../../components/common/WhatsAppButton';
import {
  HouseboatHotspots,
  ParallaxPlate,
  RevealHeading,
  type HotspotItem,
} from '../../components/common/LuxuryInteractions';
import { formatINR, usePageSeo } from '../../lib/format';
import type { CreatorStory } from '../../shared/types';

const ARCHITECTURE_HOTSPOTS: HotspotItem[] = [
  {
    id: 'pinjrakari',
    title: 'Carved Deodar Pinjrakari Lattice',
    tag: 'Traditional Woodcraft',
    detail:
      'Hand-carved Himalayan cedarwood arches and openwork latticework framing the houseboat entrance colonnade.',
    xPercent: 25,
    yPercent: 18,
  },
  {
    id: 'porch',
    title: 'Front Verandah Sun Deck & Porch',
    tag: '24-Hour Lakeside Seating',
    detail:
      'Cushioned wooden deck benches overlooking Dal Lake where guests enjoy morning tea, fresh air, and unhurried sunset views.',
    xPercent: 16,
    yPercent: 66,
  },
  {
    id: 'salon',
    title: 'Heritage Living Salon & Kashmiri Rugs',
    tag: 'Common Area Sanctuary',
    detail:
      'Step through glass-paneled doors into the ornate common sitting lounge furnished with hand-knotted carpets and carved furniture.',
    xPercent: 50,
    yPercent: 54,
  },
  {
    id: 'hospitality',
    title: '24-Hour Caretaker & Cozy Warmth',
    tag: 'Year-Round Comfort',
    detail:
      'Supported by power backup, Wi-Fi, electric winter blankets, hot geyser water, and homemade Halal/Kosher Kashmiri meals.',
    xPercent: 80,
    yPercent: 22,
  },
];

const ARRIVAL_STEPS = [
  {
    step: '01',
    title: 'Srinagar Airport / Railway Arrival',
    distance: '14 km from SXR · 15 km from Station',
    detail:
      'Arrive at Sheikh ul-Alam International Airport or Srinagar Railway Station. Reception can coordinate paid private taxi or luxury car pickups on request.',
    image: '/media/mmt-view-2.jpg',
  },
  {
    step: '02',
    title: 'Boulevard Road & Ghat No. 9',
    distance: '2.4 km from TRC Bus Station',
    detail:
      'Head along scenic Boulevard Road on the shoreline of Dal Lake directly to Ghat No. 9 (opposite New Park Hotel). Paid parking is available nearby.',
    image: '/media/mmt-facade-2.jpg',
  },
  {
    step: '03',
    title: 'Shikara Crossing & Luggage Care',
    distance: '5 Minutes Across Calm Water',
    detail:
      'Our multilingual caretaker staff greets you at the ghat, handles luggage, and escorts you aboard a traditional wooden Shikara.',
    image: '/media/mmt-facade-3.jpg',
  },
  {
    step: '04',
    title: 'Step Onto the Cedar Verandah',
    distance: 'Check-In 12:00 PM IST',
    detail:
      'Welcome to New Bombay Heritage Group Of HouseBoats. Freshen up with continuous hot water and enjoy home-cooked Kashmiri hospitality.',
    image: '/media/mmt-common-salon.jpg',
  },
];

export function HomePage() {
  const { data, loading } = useSite();
  const [heroMood, setHeroMood] = useState<'dawn' | 'twilight'>('dawn');
  const [activeRoomIdx, setActiveRoomIdx] = useState(0);
  const [previewPlanDeltaIdx, setPreviewPlanDeltaIdx] = useState(0);
  const [activeArrivalIdx, setActiveArrivalIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [activeGalleryTab, setActiveGalleryTab] = useState<string>('all');

  const s = data?.settings;
  const rooms = data?.rooms ?? [];
  const ratePlans = data?.ratePlans ?? [];
  const experiences = data?.experiences ?? [];
  const testimonials = data?.testimonials ?? [];
  const media = data?.media ?? [];
  const stories: CreatorStory[] = data?.stories ?? [];

  const hotelJsonLd = useMemo(() => {
    if (!s) return null;
    const activeRates = rooms.map((r) => r.base_rate_paise).filter((p) => p > 0);
    return {
      '@context': 'https://schema.org',
      '@type': 'LodgingBusiness',
      name: s.hotel_name || 'New Bombay Heritage Group Of HouseBoats',
      description:
        s.hero_subheadline ||
        'Traditional Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake, Srinagar.',
      address: {
        '@type': 'PostalAddress',
        streetAddress: s.address || 'Ghat No. 9, Boulevard Road, Dal Lake',
        addressLocality: s.city || 'Srinagar',
        addressRegion: s.region || 'Jammu & Kashmir',
        postalCode: '190001',
        addressCountry: 'IN',
      },
      telephone: s.phone || '+91 94190 63612',
      email: s.email || 'book@youngbombayhouseboats.com',
      checkinTime: s.check_in_time || '12:00',
      checkoutTime: s.check_out_time || '12:00',
      ...(activeRates.length > 0
        ? {
            priceRange: `${formatINR(Math.min(...activeRates))} – ${formatINR(Math.max(...activeRates))}`,
          }
        : {}),
    };
  }, [s, rooms]);

  usePageSeo({
    title:
      data?.pages?.home?.seo_title ||
      `${s?.hotel_name || 'New Bombay Heritage Group Of HouseBoats'} — Ghat No. 9, Dal Lake, Srinagar`,
    description:
      data?.pages?.home?.seo_description ||
      'Stay aboard New Bombay Heritage Group Of HouseBoats at Ghat No. 9, Dal Lake, Srinagar. Cedarwood rooms, 24-hour dining and sun deck, Shikara transfers, and commission-free direct booking.',
    jsonLd: hotelJsonLd,
  });

  const featuredRoom = rooms[activeRoomIdx] ?? rooms[0] ?? null;
  const selectedPlan = ratePlans[previewPlanDeltaIdx] ?? ratePlans[0] ?? null;
  const effectiveRoomNightlyPaise = featuredRoom
    ? featuredRoom.base_rate_paise + (selectedPlan?.price_delta_paise ?? 0)
    : 0;

  // Dynamically derive available categories from MakeMyTrip media assets
  const galleryCategories = useMemo(
    () => ['all', ...Array.from(new Set(media.map((m) => m.category)))],
    [media]
  );

  const filteredMedia = useMemo(() => {
    if (activeGalleryTab === 'all') return media;
    return media.filter((m) => m.category?.toLowerCase() === activeGalleryTab.toLowerCase());
  }, [media, activeGalleryTab]);

  const galleryPreview: LightboxImage[] = filteredMedia.slice(0, 12).map((m) => ({
    url: m.url,
    alt: m.alt_text,
    caption: `${m.category} · ${m.alt_text}`,
    isPlaceholder: Boolean(m.is_placeholder),
  }));

  const heroImageUrl =
    heroMood === 'dawn'
      ? s?.hero_media_url || '/media/mmt-facade-3.jpg'
      : '/media/mmt-hero-lake.jpg';

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#123F38] flex items-center justify-center text-[#F7F3EC]">
        <div className="text-center space-y-3">
          <Waves className="w-8 h-8 text-[#B79A65] mx-auto animate-pulse" />
          <p className="font-serif text-2xl tracking-[0.14em]">Preparing your arrival at Ghat No. 9…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-clip bg-[#F7F3EC] text-[#252724]">
      {/* SECTION 1: CINEMATIC HERO WITH DAWN / TWILIGHT ATMOSPHERE SWITCHER */}
      <section className="relative min-h-[84vh] lg:min-h-[88vh] bg-[#123F38] text-[#F7F3EC] flex flex-col justify-between pt-24 pb-24 md:pb-14">
        <div className="absolute inset-0 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.img
              key={heroImageUrl}
              src={heroImageUrl}
              alt={`${s?.hotel_name || 'New Bombay Heritage Group Of HouseBoats'} moored on Dal Lake`}
              initial={{ opacity: 0.2, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.2 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full object-cover"
            />
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-b from-[#123F38]/82 via-[#172B3A]/48 to-[#123F38]/92" />
        </div>

        {/* Hero Top Bar: Location Pill + Interactive Atmosphere Toggle */}
        <div className="relative z-10 max-w-[1380px] w-full mx-auto px-5 sm:px-8 pt-2 flex flex-wrap items-center justify-between gap-3">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#123F38]/75 backdrop-blur-md border border-[#B79A65]/45 text-[#B79A65] text-[11px] tracking-[0.22em] uppercase"
          >
            <Anchor className="w-3.5 h-3.5" />
            <span>GHAT NO. 9 · DAL LAKE · SRINAGAR</span>
          </motion.div>

          {/* Interactive Atmosphere Switcher */}
          <div
            role="group"
            aria-label="Dal Lake lighting atmosphere"
            className="inline-flex items-center p-1 rounded-full bg-[#123F38]/80 backdrop-blur-md border border-[#EDE6DA]/25 text-[11px] uppercase tracking-[0.14em]"
          >
            <button
              type="button"
              onClick={() => setHeroMood('dawn')}
              className={`px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                heroMood === 'dawn'
                  ? 'bg-[#B79A65] text-[#172B3A] font-semibold shadow-sm'
                  : 'text-[#F7F3EC]/80 hover:text-white'
              }`}
            >
              <Sun className="w-3 h-3" />
              <span>Dawn Waters</span>
            </button>
            <button
              type="button"
              onClick={() => setHeroMood('twilight')}
              className={`px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                heroMood === 'twilight'
                  ? 'bg-[#B79A65] text-[#172B3A] font-semibold shadow-sm'
                  : 'text-[#F7F3EC]/80 hover:text-white'
              }`}
            >
              <Moon className="w-3 h-3" />
              <span>Twilight Lanterns</span>
            </button>
          </div>
        </div>

        {/* Center Editorial Headline & CTAs */}
        <div className="relative z-10 max-w-[1380px] w-full mx-auto px-5 sm:px-8 flex-1 flex flex-col items-center justify-center text-center py-10 sm:py-16">
          <RevealHeading
            as="h1"
            className="font-serif font-light text-4xl sm:text-6xl lg:text-[4.85rem] leading-[1.04] tracking-[0.01em] max-w-4xl text-[#F7F3EC]"
          >
            {s?.hero_headline || 'Experience Kashmir, Beyond the Ordinary.'}
          </RevealHeading>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.2 }}
            className="mt-5 text-sm sm:text-lg text-[#F7F3EC]/90 max-w-2xl leading-relaxed font-light"
          >
            {s?.hero_subheadline ||
              'Traditional Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake—featuring a 24-hour dining room, carved verandah sun deck, and serene Himalayan lake views.'}
          </motion.p>

          {/* Source-attributed verified MakeMyTrip score pill */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.28 }}
            className="mt-5 inline-flex items-center gap-2 text-xs text-[#EDE6DA]/90 bg-[#172B3A]/65 backdrop-blur-sm px-4 py-1.5 rounded-full border border-[#EDE6DA]/20"
          >
            <Star className="w-3.5 h-3.5 text-[#B79A65] fill-[#B79A65]" />
            <span>Rated 4.4 / 5 Excellent across 613 guest ratings · Verified on MakeMyTrip</span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.36 }}
            className="mt-7 flex flex-wrap items-center justify-center gap-4"
          >
            <Link
              to="/book"
              data-cursor="Reserve"
              className="h-12 px-8 bg-[#B79A65] text-[#172B3A] text-xs font-semibold tracking-[0.18em] uppercase inline-flex items-center gap-2 hover:bg-[#d0b47e] transition-colors shadow-xl"
            >
              <span>BOOK YOUR STAY</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#houseboat-intro"
              data-cursor="Explore"
              className="h-12 px-8 bg-transparent border border-[#F7F3EC]/45 text-[#F7F3EC] text-xs font-medium tracking-[0.18em] uppercase inline-flex items-center hover:bg-[#F7F3EC]/10 transition-colors"
            >
              EXPLORE THE HOUSEBOAT
            </a>
          </motion.div>
        </div>

        {/* Integrated Booking Bar */}
        <div className="relative z-10 max-w-[1060px] w-full mx-auto px-5 sm:px-8 space-y-3">
          <BookingWidget variant="hero" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#F7F3EC]/80 px-1">
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#B79A65]" />
              Complimentary INR 100 houseboat food credit &amp; direct booking with zero OTA commissions.
            </span>
            <div className="flex items-center gap-3">
              <span>Check-in {s?.check_in_time || '12:00'} PM · Check-out {s?.check_out_time || '12:00'} PM</span>
              <span className="text-[#B79A65]">·</span>
              <a href="#ghat-journey" className="hover:text-[#B79A65] underline underline-offset-2">
                Ghat No. 9 Directions
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: EDITORIAL HERITAGE + INTERACTIVE ARCHITECTURE HOTSPOT EXPLORER */}
      <section id="houseboat-intro" className="relative py-20 lg:py-28 bg-[#F7F3EC]">
        <OrganicEditorialCurve className="absolute top-12 inset-x-0 w-full h-48 opacity-45" />
        <div className="relative max-w-[1380px] mx-auto px-5 sm:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] font-semibold">
                Step Aboard · Ghat No. 9
              </p>
              <RevealHeading className="font-serif text-3xl sm:text-5xl font-light leading-[1.1] text-[#123F38]">
                A Heritage Floating Sanctuary on Dal Lake.
              </RevealHeading>
              <p className="text-base text-[#252724]/85 leading-[1.8]">
                Moored at Ghat No. 9 on Boulevard Road, <strong>New Bombay Heritage Group Of HouseBoats</strong> blends
                centuries-old Kashmiri cedarwood craft with attentive 24-hour caretaker warmth. From hand-carved
                pinjrakari deck arches and antique carpets to modern comfort—Wi-Fi, power backup, electric blankets,
                bathtubs, and continuous hot water—every detail is designed for serene lakefront stays.
              </p>

              {/* Key Property Highlights Strip */}
              <div className="grid grid-cols-2 gap-4 pt-2 border-y border-[#252724]/12 py-5 text-xs">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#77746C]">Guest Care</p>
                  <p className="font-medium text-[#123F38] mt-1">24-Hr Caretaker &amp; Staff</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#77746C]">Dining Options</p>
                  <p className="font-medium text-[#123F38] mt-1">Homemade · Halal &amp; Kosher</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#77746C]">Winter Comfort</p>
                  <p className="font-medium text-[#123F38] mt-1">Electric Blankets &amp; Geyser</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#77746C]">Transit Proximity</p>
                  <p className="font-medium text-[#123F38] mt-1">5 Min Walk · 14 km Airport</p>
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-5">
                <Link
                  to="/story"
                  className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#123F38] border-b-2 border-[#123F38] pb-1 hover:text-[#B79A65] hover:border-[#B79A65] transition-colors"
                >
                  <span>Read Property Story</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <WhatsAppButton
                  variant="pill"
                  label="Ask Owner on WhatsApp"
                  customMessage="Hello! I would like to ask about staying at New Bombay Heritage Group Of HouseBoats (Ghat No. 9, Dal Lake)."
                />
              </div>
            </div>

            {/* Interactive Hotspots Architecture Explorer */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#77746C]">
                <span className="uppercase tracking-[0.18em] font-medium text-[#123F38]">
                  Interactive Deck &amp; Salon Walkthrough
                </span>
                <span>Tap or hover pins 01–04 to inspect craftsmanship</span>
              </div>
              <HouseboatHotspots
                imageUrl="/media/mmt-common-salon.jpg"
                imageAlt="Carved wooden verandah arches opening into the New Bombay Heritage sitting salon"
                hotspots={ARCHITECTURE_HOTSPOTS}
              />
            </div>
          </div>

          {/* Secondary Parallax Spread of the Grand Salon & Kashmiri Tea */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pt-4">
            <div className="lg:col-span-7">
              <ParallaxPlate
                src="/media/mmt-room-5.jpg"
                alt="Grand houseboat sitting salon with Khatamband ceiling, chandelier and afternoon tea"
                aspectClass="aspect-[16/10]"
                caption="Grand Khatamband Sitting Salon · Chandelier, Kashmiri carpets & freshly poured tea"
                cursorLabel="Inspect"
                onClick={() => setLightboxIdx(3)}
              />
            </div>
            <div className="lg:col-span-5 space-y-5 bg-[#EDE6DA]/55 border border-[#B79A65]/30 p-7 sm:p-9">
              <p className="text-xs tracking-[0.22em] uppercase text-[#B79A65] font-semibold">
                The Living Salon &amp; Dining
              </p>
              <h3 className="font-serif text-3xl font-light text-[#123F38] leading-snug">
                Carved Walnut Joinery &amp; Homemade Kashmiri Hospitality.
              </h3>
              <p className="text-sm text-[#252724]/85 leading-relaxed">
                Unwind inside our ornate central salon beneath geometric Khatamband cedar ceilings, or enjoy fresh
                home-cooked breakfasts, dinners, and room service prepared in our in-house kitchen featuring Halal,
                Kosher, and kid-friendly dining choices.
              </p>
              <Link
                to="/dining"
                className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#123F38] hover:text-[#B79A65] transition-colors"
              >
                <span>Explore Dining &amp; Kitchen</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE ROOMS & MEAL-PLAN SHOWCASE */}
      <section className="relative py-20 lg:py-28 bg-[#123F38] text-[#F7F3EC] overflow-hidden">
        <OrganicEditorialCurve dark className="absolute bottom-8 inset-x-0 w-full h-56 opacity-45" />
        <div className="relative max-w-[1380px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[#EDE6DA]/15">
            <div>
              <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] mb-2 font-medium">
                Accommodations &amp; Direct Tariffs
              </p>
              <RevealHeading className="font-serif text-3xl sm:text-5xl font-light text-[#F7F3EC]">
                Rooms &amp; Heritage Cabins
              </RevealHeading>
            </div>
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#F7F3EC]/85 hover:text-[#B79A65] transition-colors"
            >
              <span>Compare All Categories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {featuredRoom ? (
            <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              {/* Left Suite Photograph */}
              <div className="lg:col-span-7 flex flex-col justify-between">
                <div
                  data-cursor="View Suite"
                  className="relative overflow-hidden bg-[#172B3A] shadow-2xl group cursor-pointer"
                  onClick={() => {
                    const matchIdx = filteredMedia.findIndex((m) => m.url === featuredRoom.main_image_url);
                    setLightboxIdx(matchIdx >= 0 ? matchIdx : 0);
                  }}
                >
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={featuredRoom.main_image_url}
                      src={featuredRoom.main_image_url}
                      alt={featuredRoom.name}
                      initial={{ opacity: 0.4, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.4 }}
                      transition={{ duration: 0.45 }}
                      className="w-full aspect-[16/10] object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </AnimatePresence>
                  <div className="absolute top-4 left-4 bg-[#123F38]/90 backdrop-blur-md px-3.5 py-1 text-xs text-[#B79A65] border border-[#B79A65]/35">
                    {featuredRoom.view_label || 'Lake View'}
                  </div>
                </div>

                {/* Switcher Tabs + Prev/Next */}
                <div className="mt-6 flex items-center justify-between text-xs text-[#F7F3EC]/80">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveRoomIdx((i) => (i - 1 + rooms.length) % rooms.length)}
                      aria-label="Previous room category"
                      className="h-10 w-10 border border-[#EDE6DA]/20 flex items-center justify-center hover:border-[#B79A65] hover:text-[#B79A65] transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono tabular-nums tracking-widest text-[#B79A65]">
                      {String(activeRoomIdx + 1).padStart(2, '0')} / {String(rooms.length).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveRoomIdx((i) => (i + 1) % rooms.length)}
                      aria-label="Next room category"
                      className="h-10 w-10 border border-[#EDE6DA]/20 flex items-center justify-center hover:border-[#B79A65] hover:text-[#B79A65] transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="hidden sm:flex items-center gap-4 flex-wrap justify-end">
                    {rooms.map((r, i) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setActiveRoomIdx(i)}
                        className={`text-xs tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                          i === activeRoomIdx
                            ? 'text-[#B79A65] border-b-2 border-[#B79A65] pb-0.5 font-medium'
                            : 'text-[#F7F3EC]/60 hover:text-[#F7F3EC]'
                        }`}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Room Specs + Quick-Peek Meal Plan Switcher */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#B79A65]">
                    <span>{featuredRoom.category_type}</span>
                    <span>·</span>
                    <span>{featuredRoom.size_sqm} m² ({Math.round(featuredRoom.size_sqm * 10.76)} sq.ft approx.)</span>
                  </div>
                  <h3 className="font-serif text-3xl sm:text-4xl font-light leading-[1.1] text-[#F7F3EC]">
                    {featuredRoom.name}
                  </h3>
                  <p className="text-sm text-[#F7F3EC]/85 leading-relaxed">{featuredRoom.short_description}</p>
                </div>

                {/* Live Meal Plan Toggle */}
                {ratePlans.length > 0 && (
                  <div className="space-y-2 bg-[#172B3A]/75 border border-[#B79A65]/30 p-4">
                    <p className="text-[11px] tracking-[0.18em] uppercase text-[#B79A65]">
                      Select Meal Plan Preview
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {ratePlans.slice(0, 3).map((plan, idx) => (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setPreviewPlanDeltaIdx(idx)}
                          className={`px-3 py-2 text-left text-xs border transition-all cursor-pointer ${
                            idx === previewPlanDeltaIdx
                              ? 'bg-[#B79A65] text-[#172B3A] border-[#B79A65] font-semibold'
                              : 'bg-[#123F38]/70 text-[#F7F3EC]/85 border-[#EDE6DA]/20 hover:border-[#B79A65]/60'
                          }`}
                        >
                          <span className="block truncate">{plan.meal_inclusion}</span>
                          <span className="text-[10px] opacity-80 tabular-nums">
                            {plan.price_delta_paise > 0 ? `+${formatINR(plan.price_delta_paise)}/nt` : 'Base'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Specs Table */}
                <div className="border-t border-[#EDE6DA]/15 pt-4 space-y-2.5 text-xs tracking-[0.08em] uppercase text-[#F7F3EC]/85">
                  <div className="flex justify-between gap-4 py-1 border-b border-[#EDE6DA]/10">
                    <span className="text-[#F7F3EC]/60">Bedding &amp; Guests</span>
                    <span>{featuredRoom.bed_configuration} · Max {featuredRoom.max_guests}</span>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[#EDE6DA]/10">
                    <span className="text-[#F7F3EC]/60">Bath &amp; Heating</span>
                    <span>Bathtub · Geyser · Electric Blankets</span>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-[#EDE6DA]/10">
                    <span className="text-[#F7F3EC]/60">Direct Rack Estimate</span>
                    <span className="tabular-nums text-[#B79A65] font-semibold text-sm">
                      {effectiveRoomNightlyPaise > 0
                        ? `${formatINR(effectiveRoomNightlyPaise)} / night`
                        : 'Contact for dates'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={`/book?room=${featuredRoom.id}${selectedPlan ? `&plan=${selectedPlan.id}` : ''}`}
                    className="h-11 px-7 bg-[#B79A65] text-[#172B3A] text-xs font-semibold tracking-[0.16em] uppercase inline-flex items-center gap-2 hover:bg-[#d0b47e] transition-colors"
                  >
                    <span>Book Direct</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to={`/rooms/${featuredRoom.slug}`}
                    className="h-11 px-6 border border-[#EDE6DA]/35 text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase inline-flex items-center hover:border-[#F7F3EC] transition-colors"
                  >
                    Inspect Room
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center py-12 text-[#F7F3EC]/70">Room suites are loading.</p>
          )}
        </div>
      </section>

      {/* SECTION 4: INTERACTIVE HORIZONTAL LOOKBOOK & CATEGORIZED GALLERY */}
      <section className="py-20 lg:py-28 bg-[#F7F3EC]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] mb-2 font-semibold">
                Authentic Photography Archive
              </p>
              <RevealHeading className="font-serif text-3xl sm:text-5xl font-light text-[#123F38]">
                Inside New Bombay Heritage
              </RevealHeading>
            </div>
            <Link
              to="/gallery"
              className="text-xs font-semibold tracking-[0.16em] uppercase text-[#123F38] hover:text-[#B79A65] transition-colors"
            >
              Open Full Gallery →
            </Link>
          </div>

          {/* Dynamic Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 mb-8 text-xs uppercase tracking-[0.12em]">
            {galleryCategories.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveGalleryTab(tab)}
                className={`px-3.5 py-2 border transition-colors cursor-pointer ${
                  activeGalleryTab === tab
                    ? 'bg-[#123F38] text-[#F7F3EC] border-[#123F38]'
                    : 'bg-[#EDE6DA]/50 text-[#252724] border-[#EDE6DA] hover:border-[#123F38]'
                }`}
              >
                {tab === 'all' ? `All Perspectives (${media.length})` : tab}
              </button>
            ))}
          </div>

          {/* Smooth Responsive Gallery Grid with Hover Reveal & Lightbox */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {galleryPreview.slice(0, 8).map((img, i) => (
              <div
                key={`${img.url}-${i}`}
                data-cursor="Expand"
                onClick={() => setLightboxIdx(i)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setLightboxIdx(i);
                  }
                }}
                className="group relative overflow-hidden bg-[#172B3A]/10 border border-[#EDE6DA] cursor-pointer"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={img.url}
                    alt={img.alt}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-3.5 bg-[#F7F3EC]">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#B79A65] font-semibold">
                    {filteredMedia[i]?.category}
                  </p>
                  <p className="text-xs text-[#252724]/85 line-clamp-1 mt-0.5">{img.alt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: VERIFIED EXPERIENCES AROUND GHAT NO. 9 */}
      <section className="py-20 bg-[#EDE6DA]/45 border-y border-[#EDE6DA]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-xl space-y-2">
              <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] font-semibold">
                Dal Lake &amp; Srinagar
              </p>
              <RevealHeading className="font-serif text-3xl sm:text-5xl font-light text-[#123F38]">
                Craft, Waters &amp; Local Trails
              </RevealHeading>
            </div>
            <Link
              to="/experiences"
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#123F38] border-b-2 border-[#123F38] pb-1 hover:text-[#B79A65] hover:border-[#B79A65] transition-colors"
            >
              <span>All Experiences &amp; Distances</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {experiences.slice(0, 3).map((exp) => (
              <div
                key={exp.id}
                data-cursor="Explore"
                className="bg-[#F7F3EC] border border-[#252724]/10 p-5 flex flex-col justify-between group hover:border-[#B79A65] transition-colors shadow-xs"
              >
                <div>
                  <div className="overflow-hidden aspect-[16/10] mb-4 bg-[#172B3A]">
                    <img
                      src={exp.image_url}
                      alt={exp.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                  <p className="text-[11px] tracking-[0.16em] uppercase text-[#B79A65] font-medium mb-1">
                    {exp.category} · {exp.duration}
                  </p>
                  <h3 className="font-serif text-2xl text-[#123F38] mb-2">{exp.title}</h3>
                  <p className="text-sm text-[#252724]/80 leading-relaxed">{exp.summary}</p>
                </div>
                <div className="pt-4 mt-4 border-t border-[#EDE6DA]">
                  <Link
                    to="/experiences"
                    className="text-xs font-semibold tracking-[0.14em] uppercase text-[#123F38] group-hover:text-[#B79A65] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Explore Itinerary</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 6: INTERACTIVE 4-STEP ARRIVAL JOURNEY TO GHAT NO. 9 */}
      <section id="ghat-journey" className="py-20 lg:py-28 bg-[#F7F3EC]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] font-semibold mb-2">
                  Seamless Arrival Journey
                </p>
                <RevealHeading className="font-serif text-3xl sm:text-5xl font-light text-[#123F38]">
                  Arriving at Ghat No. 9, Dal Lake
                </RevealHeading>
              </div>

              <div className="space-y-3">
                {ARRIVAL_STEPS.map((st, idx) => {
                  const isActive = idx === activeArrivalIdx;
                  return (
                    <button
                      key={st.step}
                      type="button"
                      onClick={() => setActiveArrivalIdx(idx)}
                      className={`w-full text-left p-4 border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#123F38] text-[#F7F3EC] border-[#B79A65] shadow-md'
                          : 'bg-[#EDE6DA]/45 text-[#252724] border-[#252724]/10 hover:border-[#123F38]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2.5 font-serif text-xl font-light">
                          <span className="font-mono text-xs text-[#B79A65]">{st.step}</span>
                          <span>{st.title}</span>
                        </span>
                        <span
                          className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            isActive ? 'bg-[#B79A65] text-[#172B3A] font-semibold' : 'bg-black/8 text-[#77746C]'
                          }`}
                        >
                          {st.distance}
                        </span>
                      </div>
                      {isActive && (
                        <p className="mt-2 text-xs text-[#F7F3EC]/85 leading-relaxed">{st.detail}</p>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/contact"
                  className="h-11 px-6 bg-[#123F38] text-[#F7F3EC] text-xs font-semibold tracking-[0.14em] uppercase inline-flex items-center gap-2 hover:bg-[#172B3A] transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#B79A65]" />
                  <span>Full Location &amp; Rules</span>
                </Link>
                <WhatsAppButton
                  variant="pill"
                  label="Coordinate Ghat 9 Pickup"
                  customMessage="Hello! I need arrival guidance / taxi transfer details to Ghat No. 9 for New Bombay Heritage Group Of HouseBoats."
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div className="overflow-hidden border border-[#B79A65]/35 bg-[#172B3A] shadow-xl">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={ARRIVAL_STEPS[activeArrivalIdx].image}
                    src={ARRIVAL_STEPS[activeArrivalIdx].image}
                    alt={ARRIVAL_STEPS[activeArrivalIdx].title}
                    initial={{ opacity: 0.25 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.25 }}
                    transition={{ duration: 0.35 }}
                    className="w-full aspect-[4/3] object-cover"
                  />
                </AnimatePresence>
              </div>

              {/* House Rules Summary Card (Verified from MakeMyTrip) */}
              <div className="bg-[#EDE6DA]/60 border border-[#252724]/12 p-5 text-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-wider text-[#123F38] flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#B79A65]" />
                    <span>Essential Stay &amp; Check-In Rules</span>
                  </span>
                  <Link to="/policies/terms" className="text-[#123F38] underline hover:text-[#B79A65]">
                    All Rules
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#252724]/85">
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#B79A65] shrink-0 mt-0.5" />
                    Check-in 12:00 PM · Check-out 12:00 PM
                  </span>
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#B79A65] shrink-0 mt-0.5" />
                    Passport, Aadhaar or Govt ID (no local IDs)
                  </span>
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#B79A65] shrink-0 mt-0.5" />
                    Families &amp; male-only groups welcome
                  </span>
                  <span className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#B79A65] shrink-0 mt-0.5" />
                    No unmarried couples, pets or private parties
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: VERIFIED GUEST REVIEWS & CREATOR STORIES ("Stories, Moments & Experiences") */}
      <section className="py-20 lg:py-28 bg-[#172B3A] text-[#F7F3EC]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 space-y-16">
          {/* Verified MakeMyTrip Guest Reflections */}
          {testimonials.length > 0 && (
            <div className="space-y-8 pb-12 border-b border-[#EDE6DA]/15">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] mb-2 font-medium">
                    Verified Guest Voices
                  </p>
                  <RevealHeading className="font-serif text-3xl sm:text-4xl font-light text-[#F7F3EC]">
                    4.4 / 5 Excellent · What Guests Shared
                  </RevealHeading>
                </div>
                <span className="text-xs text-[#EDE6DA]/70">
                  Source attribution: Verified Guest Reviews on MakeMyTrip (613 Ratings)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {testimonials.slice(0, 3).map((t) => (
                  <blockquote
                    key={t.id}
                    className="bg-[#123F38]/55 border border-[#B79A65]/25 p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-1 text-[#B79A65]">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star key={star} className="w-3.5 h-3.5 fill-[#B79A65]" />
                        ))}
                      </div>
                      <p className="font-serif italic text-lg text-[#F7F3EC] leading-relaxed">“{t.quote}”</p>
                    </div>
                    <footer className="text-xs text-[#EDE6DA]/70 pt-3 border-t border-[#EDE6DA]/10">
                      <strong className="text-[#F7F3EC] block">{t.guest_name}</strong>
                      <span>
                        {t.origin} · {t.stay_context}
                      </span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          )}

          {/* Stories, Moments & Creator Collaborations */}
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <div className="inline-flex items-center gap-2 text-xs tracking-[0.24em] uppercase text-[#B79A65] font-medium">
                  <Instagram className="w-3.5 h-3.5 text-[#B79A65]" />
                  <span>Stories, Moments &amp; Experiences</span>
                </div>
                <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#F7F3EC]">
                  Life Aboard Dal Lake
                </h2>
              </div>
              <a
                href={s?.instagram_url || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F7F3EC]/10 border border-[#EDE6DA]/20 text-xs tracking-[0.16em] uppercase hover:bg-[#B79A65] hover:text-[#172B3A] transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>Follow Houseboat Stories</span>
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {stories.map((story) => (
                <div
                  key={story.id}
                  className="bg-[#123F38]/60 border border-[#EDE6DA]/15 overflow-hidden flex flex-col justify-between group hover:border-[#B79A65] transition-colors"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#123F38]">
                    <img
                      src={story.media_url}
                      alt={story.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3 bg-[#172B3A]/85 backdrop-blur-sm px-2.5 py-1 text-[10px] tracking-[0.14em] uppercase text-[#B79A65] border border-[#B79A65]/30">
                      {story.category}
                    </div>
                    {story.post_url && (
                      <a
                        href={story.post_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#172B3A]/80 backdrop-blur-sm flex items-center justify-center text-[#F7F3EC] hover:bg-[#B79A65] hover:text-[#172B3A] transition-colors"
                        title="View original post"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#B79A65] mb-1">
                        <span className="font-medium truncate">{story.creator_name}</span>
                        <span className="text-[10px] text-[#F7F3EC]/60">{story.social_platform}</span>
                      </div>
                      <p className="text-xs text-[#F7F3EC]/85 line-clamp-3 leading-relaxed">{story.caption}</p>
                    </div>
                    <div className="pt-2 flex items-center gap-1.5 text-[10px] text-[#B79A65]">
                      <ShieldCheck className="w-3 h-3 text-[#25D366]" />
                      <span>Verified Feature</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: FINAL DIRECT BOOKING CTA */}
      <section className="py-20 lg:py-24 bg-[#123F38] text-[#F7F3EC] text-center">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-6">
          <KhatambandDivider dark className="max-w-xs mx-auto" />
          <p className="text-xs tracking-[0.24em] uppercase text-[#B79A65] font-medium">
            Ghat No. 9 · Direct Reservations
          </p>
          <RevealHeading className="font-serif text-4xl sm:text-5xl font-light leading-tight">
            Reserve Direct With Zero OTA Commission.
          </RevealHeading>
          <p className="text-sm sm:text-base text-[#F7F3EC]/85 max-w-xl mx-auto leading-relaxed font-light">
            Check live room availability directly or message our Ghat No. 9 houseboat manager on WhatsApp for custom
            dates, meal plans, and airport transfers.
          </p>
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/book"
              className="h-12 px-8 bg-[#B79A65] text-[#172B3A] text-xs font-semibold tracking-[0.18em] uppercase inline-flex items-center gap-2 hover:bg-[#d0b47e] transition-colors shadow-lg"
            >
              <span>CHECK LIVE AVAILABILITY</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <WhatsAppButton
              variant="button"
              label="Book Directly on WhatsApp"
              customMessage="Hello! I would like to reserve a room directly at New Bombay Heritage Group Of HouseBoats, Ghat No. 9, Dal Lake."
            />
          </div>
        </div>
      </section>

      {lightboxIdx !== null && (
        <Lightbox
          images={galleryPreview}
          index={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onChange={setLightboxIdx}
        />
      )}
    </div>
  );
}
