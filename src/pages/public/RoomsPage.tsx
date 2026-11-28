import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Scale, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { BookingWidget } from '../../components/common/BookingWidget';
import { VisualFrame } from '../../components/common/VisualFrame';
import { formatINR, usePageSeo } from '../../lib/format';
import type { RoomCategory } from '../../shared/types';

export function RoomsPage() {
  const { data, loading } = useSite();
  const rooms = data?.rooms ?? [];
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: `Rooms & Suites — ${hotelName}`,
    description: `Explore thoughtfully proportioned rooms and suites at ${hotelName} in Srinagar. Compare room sizes, bedding, amenities, and live direct rates.`,
  });

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [minGuests, setMinGuests] = useState<number>(1);
  const [bedFilter, setBedFilter] = useState<string>('All');
  const [maxBudgetRupees, setMaxBudgetRupees] = useState<number>(0);
  const [amenityFilter, setAmenityFilter] = useState<string>('All');
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const categoryTypes = useMemo(() => ['All', ...Array.from(new Set(rooms.map((r) => r.category_type)))], [rooms]);
  const allAmenities = useMemo(
    () => ['All', ...Array.from(new Set(rooms.flatMap((r) => r.amenities))).slice(0, 10)],
    [rooms]
  );

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (categoryFilter !== 'All' && r.category_type !== categoryFilter) return false;
      if (r.max_guests < minGuests) return false;
      if (bedFilter !== 'All' && !r.bed_configuration.toLowerCase().includes(bedFilter.toLowerCase())) return false;
      if (maxBudgetRupees > 0 && r.base_rate_paise > maxBudgetRupees * 100) return false;
      if (amenityFilter !== 'All' && !r.amenities.includes(amenityFilter)) return false;
      return true;
    });
  }, [rooms, categoryFilter, minGuests, bedFilter, maxBudgetRupees, amenityFilter]);

  // Transparent Smart Room Recommender based on active guest count & budget filters
  const recommendedRoom: { room: RoomCategory; reason: string } | null = useMemo(() => {
    if (filteredRooms.length === 0) return null;
    const sorted = [...filteredRooms].sort((a, b) => {
      // Closest occupancy fit first, then largest sqm per INR value
      const fitA = Math.abs(a.max_guests - Math.max(2, minGuests));
      const fitB = Math.abs(b.max_guests - Math.max(2, minGuests));
      if (fitA !== fitB) return fitA - fitB;
      return a.base_rate_paise - b.base_rate_paise;
    });
    const best = sorted[0];
    return {
      room: best,
      reason: `Matched transparently for ${minGuests}+ guest(s)${maxBudgetRupees > 0 ? ` within ${formatINR(maxBudgetRupees * 100)}/night` : ''}: ${best.size_sqm} m², ${best.bed_configuration}.`,
    };
  }, [filteredRooms, minGuests, maxBudgetRupees]);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev));
  };

  const comparedRooms = rooms.filter((r) => compareIds.includes(r.id));

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      {/* Page Header */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pb-12 border-b border-[#252724]/12">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-3">Accommodations</p>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
              Rooms &amp; Suites
            </h1>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#252724]/75 leading-relaxed">
              Every space is designed for quiet rest, natural warmth, and clear expectations. Search your exact stay dates below for real-time inventory and transparent nightly pricing.
            </p>
          </div>
        </div>

        <div className="mt-10">
          <BookingWidget variant="surface" />
        </div>
      </section>

      {/* Filter Strip & Smart Recommendation */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 py-8 border-b border-[#252724]/10">
        <div className="flex flex-wrap items-end gap-4 justify-between">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="rf-cat" className="block text-[11px] tracking-[0.16em] uppercase text-[#77746C] mb-1">
                Category
              </label>
              <div className="flex items-center gap-1 bg-[#EDE6DA] p-1">
                {categoryTypes.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoryFilter(c)}
                    className={`px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                      categoryFilter === c ? 'bg-[#123F38] text-[#F7F3EC]' : 'text-[#252724] hover:text-[#123F38]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rf-guests" className="block text-[11px] tracking-[0.16em] uppercase text-[#77746C] mb-1">
                Min Guests
              </label>
              <select
                id="rf-guests"
                value={minGuests}
                onChange={(e) => setMinGuests(Number(e.target.value))}
                className="h-10 px-3 text-xs bg-[#FFFFFF] border border-[#252724]/15"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}+ Guests
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rf-bed" className="block text-[11px] tracking-[0.16em] uppercase text-[#77746C] mb-1">
                Bedding
              </label>
              <select
                id="rf-bed"
                value={bedFilter}
                onChange={(e) => setBedFilter(e.target.value)}
                className="h-10 px-3 text-xs bg-[#FFFFFF] border border-[#252724]/15"
              >
                <option value="All">Any Bedding</option>
                <option value="King">King Bed</option>
                <option value="Twin">Twin Beds</option>
                <option value="Daybed">With Lounge Daybed</option>
              </select>
            </div>

            <div>
              <label htmlFor="rf-budget" className="block text-[11px] tracking-[0.16em] uppercase text-[#77746C] mb-1">
                Max Nightly Rate
              </label>
              <select
                id="rf-budget"
                value={maxBudgetRupees}
                onChange={(e) => setMaxBudgetRupees(Number(e.target.value))}
                className="h-10 px-3 text-xs bg-[#FFFFFF] border border-[#252724]/15 tabular-nums"
              >
                <option value={0}>Any Budget</option>
                <option value={8000}>Up to ₹8,000</option>
                <option value={13000}>Up to ₹13,000</option>
                <option value={18000}>Up to ₹18,000</option>
              </select>
            </div>

            <div>
              <label htmlFor="rf-amenity" className="block text-[11px] tracking-[0.16em] uppercase text-[#77746C] mb-1">
                Facility
              </label>
              <select
                id="rf-amenity"
                value={amenityFilter}
                onChange={(e) => setAmenityFilter(e.target.value)}
                className="h-10 px-3 text-xs bg-[#FFFFFF] border border-[#252724]/15"
              >
                {allAmenities.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="h-10 px-4 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase inline-flex items-center gap-2 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-[#B79A65]" />
              <span>Compare ({compareIds.length})</span>
            </button>
          )}
        </div>

        {/* Transparent Smart Match Hint */}
        {recommendedRoom && (
          <div className="mt-6 bg-[#EDE6DA]/75 border border-[#252724]/10 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm">
              <Sparkles className="w-4 h-4 text-[#B79A65] mt-0.5 shrink-0" />
              <p className="text-[#252724]/85">
                <span className="font-medium text-[#123F38]">Suggested Match: {recommendedRoom.room.name}.</span>{' '}
                {recommendedRoom.reason}
              </p>
            </div>
            <Link
              to={`/rooms/${recommendedRoom.room.slug}`}
              className="text-xs tracking-[0.14em] uppercase text-[#123F38] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Inspect Match
            </Link>
          </div>
        )}
      </section>

      {/* Editorial Room Catalogue List */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-12 space-y-16">
        {loading && !data ? (
          <div className="space-y-10">
            {[1, 2, 3].map((n) => (
              <div key={n} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-12 border-b border-[#252724]/10 animate-pulse">
                <div className="lg:col-span-6 aspect-[4/3] bg-[#EDE6DA]" />
                <div className="lg:col-span-6 space-y-4">
                  <div className="h-3 w-36 bg-[#EDE6DA]" />
                  <div className="h-9 w-2/3 bg-[#EDE6DA]" />
                  <div className="h-16 w-full bg-[#EDE6DA]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="py-16 text-center border border-[#252724]/12 bg-[#FFFFFF] p-10 space-y-4">
            <SlidersHorizontal className="w-6 h-6 mx-auto text-[#77746C]" />
            <h2 className="font-serif text-3xl text-[#123F38]">No room categories match these filters.</h2>
            <p className="text-sm text-[#77746C]">Try adjusting guest capacity, budget, or facility filters.</p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('All');
                setMinGuests(1);
                setBedFilter('All');
                setMaxBudgetRupees(0);
                setAmenityFilter('All');
              }}
              className="h-10 px-5 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredRooms.map((room, idx) => {
            const isSelectedForCompare = compareIds.includes(room.id);
            return (
              <article
                key={room.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pb-16 border-b border-[#252724]/12 last:border-b-0"
              >
                <div className={`lg:col-span-6 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                  <VisualFrame
                    src={room.main_image_url}
                    alt={room.name}
                    aspectClass="aspect-[4/3]"
                    isPlaceholder={Boolean(room.is_demo)}
                    caption={room.is_demo ? 'Demonstration room record — editable in Admin' : room.view_label}
                  />
                </div>

                <div className={`lg:col-span-6 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                  <p className="text-xs text-[#77746C]">
                    {room.category_type} · {room.size_sqm} m² · Up to {room.max_guests} guests · {room.bed_configuration}
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#123F38]">{room.name}</h2>
                  <p className="text-sm sm:text-base text-[#252724]/78 leading-relaxed">{room.short_description}</p>

                  <div className="pt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#252724]/75">
                    {room.amenities.slice(0, 6).map((a) => (
                      <span key={a} className="inline-flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-[#B79A65]" />
                        {a}
                      </span>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-[#252724]/10 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-[11px] tracking-[0.14em] uppercase text-[#77746C]">Starting From</p>
                      <p className="font-serif text-2xl text-[#123F38] tabular-nums">
                        {room.base_rate_paise > 0 ? (
                          <>
                            {formatINR(room.base_rate_paise)}
                            <span className="font-sans text-xs text-[#77746C]"> / night + taxes</span>
                          </>
                        ) : (
                          'Rate configured on request'
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleCompare(room.id)}
                        className={`h-10 px-3.5 text-xs border transition-colors cursor-pointer ${
                          isSelectedForCompare
                            ? 'bg-[#123F38] text-[#F7F3EC] border-[#123F38]'
                            : 'border-[#252724]/20 text-[#252724] hover:border-[#123F38]'
                        }`}
                      >
                        {isSelectedForCompare ? 'Comparing' : 'Compare'}
                      </button>
                      <Link
                        to={`/rooms/${room.slug}`}
                        className="h-10 px-5 border border-[#123F38] text-[#123F38] text-xs tracking-[0.14em] uppercase inline-flex items-center hover:bg-[#123F38] hover:text-[#F7F3EC] transition-colors"
                      >
                        View Details
                      </Link>
                      <Link
                        to={`/book?room=${room.id}`}
                        className="h-10 px-5 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase inline-flex items-center gap-1.5 hover:bg-[#172B3A] transition-colors"
                      >
                        <span>Check Dates</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Room Comparison Modal */}
      {compareOpen && comparedRooms.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Room comparison"
          className="fixed inset-0 z-50 bg-[#172B3A]/75 flex items-center justify-center p-4"
        >
          <div className="bg-[#F7F3EC] border border-[#252724]/15 max-w-5xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#252724]/12">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Side-by-Side</p>
                <h2 className="font-serif text-3xl text-[#123F38]">Compare Room Categories</h2>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison"
                className="h-10 w-10 border border-[#252724]/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#252724]/15">
                    <th className="py-3 pr-4 text-xs uppercase tracking-wider text-[#77746C] w-40">Specification</th>
                    {comparedRooms.map((r) => (
                      <th key={r.id} className="py-3 px-4 font-serif text-xl text-[#123F38] font-normal">
                        {r.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252724]/10">
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Starting Rate</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4 tabular-nums font-medium text-[#123F38]">
                        {r.base_rate_paise > 0 ? `${formatINR(r.base_rate_paise)} / night` : 'On request'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Room Area</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4 tabular-nums">{r.size_sqm} m²</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Max Occupancy</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4 tabular-nums">
                        {r.max_guests} guests ({r.max_adults}A / {r.max_children}C)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Bedding</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4">{r.bed_configuration}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Aspect / View</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4">{r.view_label}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Bathroom</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4 text-xs leading-relaxed">{r.bathroom_info}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs uppercase text-[#77746C]">Key Amenities</td>
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-3 px-4 text-xs leading-relaxed">{r.amenities.join(' · ')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4" />
                    {comparedRooms.map((r) => (
                      <td key={r.id} className="py-4 px-4">
                        <Link
                          to={`/book?room=${r.id}`}
                          onClick={() => setCompareOpen(false)}
                          className="h-9 px-4 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase inline-flex items-center"
                        >
                          Reserve Room
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
