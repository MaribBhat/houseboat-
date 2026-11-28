import React, { useMemo, useState } from 'react';
import { Clock, MapPin, UtensilsCrossed } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiFetch } from '../../lib/api';
import { VisualFrame } from '../../components/common/VisualFrame';
import { formatINR, getHotelTodayClientISO, usePageSeo } from '../../lib/format';

export function DiningPage() {
  const { data } = useSite();
  const diningCms = data?.pages?.dining?.content ?? {};
  const menu = data?.dining ?? [];
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: data?.pages?.dining?.seo_title || `Dining — ${hotelName}`,
    description: data?.pages?.dining?.seo_description || 'Explore Kashmiri dining, morning Kahwa, and seasonal menus in Srinagar.',
  });

  const categories = useMemo(() => ['All', ...Array.from(new Set(menu.map((m) => m.category)))], [menu]);
  const [activeCat, setActiveCat] = useState('All');
  const [dietFilter, setDietFilter] = useState('All');

  // Table request form state
  const today = getHotelTodayClientISO();
  const [guestName, setGuestName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState(today);
  const [preferredTime, setPreferredTime] = useState('19:30');
  const [partySize, setPartySize] = useState(2);
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const visibleMenu = useMemo(() => {
    return menu.filter((item) => {
      if (activeCat !== 'All' && item.category !== activeCat) return false;
      if (dietFilter !== 'All' && !item.dietary_tags.includes(dietFilter)) return false;
      return true;
    });
  }, [menu, activeCat, dietFilter]);

  const submitTableRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/public/dining-enquiry', {
        method: 'POST',
        body: JSON.stringify({
          guestName,
          email,
          phone,
          preferredDate,
          preferredTime,
          partySize,
          dietaryNotes,
          websiteHoneypot: honeypot,
        }),
      });
      setFeedback({ type: 'ok', text: res.message });
      setGuestName('');
      setEmail('');
      setPhone('');
      setDietaryNotes('');
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Unable to submit table request.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      {/* Header */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pb-14 border-b border-[#252724]/12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49]">The Dining Room</p>
            <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
              {diningCms.headline || 'Warm hospitality around the table.'}
            </h1>
            <p className="text-base text-[#252724]/80 leading-[1.75]">{diningCms.intro}</p>

            <div className="pt-4 space-y-3 text-sm text-[#252724]/80 border-t border-[#252724]/12">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#B79A65] mt-0.5 shrink-0" />
                <span>{diningCms.opening_hours}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#B79A65] mt-0.5 shrink-0" />
                <span>{diningCms.location_note}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <VisualFrame
              src="/media/mmt-dining-1.png"
              alt="Carved walnut dining hall aboard New Bombay Heritage Group Of HouseBoats"
              aspectClass="aspect-[4/3]"
              isPlaceholder={false}
              caption="Houseboat Dining Room · Carved walnut chairs, Kashmiri tapestry & homemade hospitality"
            />
          </div>
        </div>
      </section>

      {/* Breakfast & All-day Notes */}
      <section className="bg-[#EDE6DA]/65 border-b border-[#252724]/10 py-12">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-4">
            <VisualFrame
              src="/media/mmt-room-5.jpg"
              alt="Traditional morning Kahwa tea served in the ornate cedarwood houseboat salon"
              aspectClass="aspect-[4/3]"
              isPlaceholder={false}
              caption="Morning Tea & Houseboat Salon Service"
            />
          </div>
          <div className="lg:col-span-4 space-y-2">
            <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Morning Table</p>
            <h2 className="font-serif text-2xl text-[#123F38]">Breakfast &amp; Kahwa Service</h2>
            <p className="text-sm text-[#252724]/80 leading-relaxed">{diningCms.breakfast_note}</p>
          </div>
          <div className="lg:col-span-4 space-y-2">
            <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">Midday &amp; Evening</p>
            <h2 className="font-serif text-2xl text-[#123F38]">Lunch, Dinner &amp; Seasonal Specialties</h2>
            <p className="text-sm text-[#252724]/80 leading-relaxed">{diningCms.all_day_note}</p>
          </div>
        </div>
      </section>

      {/* Interactive Menu + Table Request */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#252724]/12">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#9A7D49] mb-1">Interactive Menu</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#123F38]">Seasonal Selections</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {['All', 'Vegetarian', 'Gluten-Free'].map((diet) => (
                <button
                  key={diet}
                  type="button"
                  onClick={() => setDietFilter(diet)}
                  className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                    dietFilter === diet
                      ? 'bg-[#123F38] text-[#F7F3EC] border-[#123F38]'
                      : 'border-[#252724]/18 text-[#252724] hover:border-[#123F38]'
                  }`}
                >
                  {diet}
                </button>
              ))}
            </div>
          </div>

          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
                  className={`px-3.5 py-2 text-xs tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                    activeCat === cat
                      ? 'bg-[#EDE6DA] text-[#123F38] font-medium border-b-2 border-[#123F38]'
                      : 'text-[#77746C] hover:text-[#123F38]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {visibleMenu.length === 0 ? (
            <div className="border border-[#252724]/12 bg-[#FFFFFF] p-10 text-center space-y-2">
              <UtensilsCrossed className="w-5 h-5 mx-auto text-[#77746C]" />
              <p className="font-serif text-2xl text-[#123F38]">Menu items are awaiting confirmation.</p>
              <p className="text-sm text-[#77746C]">
                Hotel management can publish actual dishes, dietary labels, and pricing in Admin → Website CMS.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#252724]/12 border-y border-[#252724]/12">
              {visibleMenu.map((dish) => (
                <div key={dish.id} className="py-5 flex items-start justify-between gap-6">
                  <div className="space-y-1">
                    <p className="text-xs text-[#77746C]">
                      {dish.category} · {dish.meal_period}
                      {dish.dietary_tags.length > 0 ? ` · ${dish.dietary_tags.join(', ')}` : ''}
                    </p>
                    <h3 className="font-serif text-2xl text-[#123F38]">{dish.name}</h3>
                    <p className="text-sm text-[#252724]/75 leading-relaxed">{dish.description}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium text-[#123F38] tabular-nums">
                      {dish.price_paise ? formatINR(dish.price_paise) : 'Seasonal'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Table Reservation Request Form */}
        <aside className="lg:col-span-5 bg-[#FFFFFF] border border-[#252724]/12 p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#9A7D49] mb-1">Table Request</p>
            <h2 className="font-serif text-3xl text-[#123F38]">Reserve a Table</h2>
            <p className="text-xs text-[#77746C] mt-1">
              Submit your preferred date and seating time. Requests are confirmed directly by our dining host.
            </p>
          </div>

          <form onSubmit={submitTableRequest} className="space-y-4">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />
            <div>
              <label htmlFor="dn-name" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                Full Name
              </label>
              <input
                id="dn-name"
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="dn-email" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Email
                </label>
                <input
                  id="dn-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
              <div>
                <label htmlFor="dn-phone" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Phone
                </label>
                <input
                  id="dn-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="dn-date" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Date
                </label>
                <input
                  id="dn-date"
                  type="date"
                  min={today}
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full h-11 px-2 text-xs tabular-nums bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
              <div>
                <label htmlFor="dn-time" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Time
                </label>
                <select
                  id="dn-time"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full h-11 px-2 text-xs tabular-nums bg-[#F7F3EC] border border-[#252724]/15"
                >
                  {['08:00', '09:00', '13:00', '14:00', '19:00', '19:30', '20:00', '20:30', '21:00'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dn-party" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Guests
                </label>
                <select
                  id="dn-party"
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                  className="w-full h-11 px-2 text-xs tabular-nums bg-[#F7F3EC] border border-[#252724]/15"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="dn-notes" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                Dietary Preferences or Occasion (Optional)
              </label>
              <textarea
                id="dn-notes"
                rows={3}
                value={dietaryNotes}
                onChange={(e) => setDietaryNotes(e.target.value)}
                placeholder="Vegetarian, allergies, anniversary table…"
                className="w-full p-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
              />
            </div>

            {feedback && (
              <p
                role="status"
                className={`text-xs p-3 border ${
                  feedback.type === 'ok'
                    ? 'bg-[#123F38]/8 border-[#123F38]/25 text-[#123F38]'
                    : 'bg-[#9A3412]/8 border-[#9A3412]/25 text-[#9A3412]'
                }`}
              >
                {feedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#172B3A] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting Request…' : 'Submit Table Request'}
            </button>
          </form>
        </aside>
      </section>
    </div>
  );
}
