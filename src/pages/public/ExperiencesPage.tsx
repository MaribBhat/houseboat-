import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Compass, MapPin, Minus } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { VisualFrame } from '../../components/common/VisualFrame';
import { usePageSeo } from '../../lib/format';

export function ExperiencesPage() {
  const { data } = useSite();
  const experiences = data?.experiences ?? [];
  const locations = data?.locations ?? [];
  const settings = data?.settings;
  const hotelName = settings?.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: `Experiences in Kashmir — ${hotelName}`,
    description: `Curated Srinagar sightseeing, Dal Lake shikara journeys, Kashmiri craft walks, and interactive area guide from ${hotelName}.`,
  });

  const categories = useMemo(() => ['All', ...Array.from(new Set(experiences.map((e) => e.category)))], [experiences]);
  const [selectedCat, setSelectedCat] = useState('All');
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(locations[0]?.id ?? null);

  const visibleExperiences = experiences.filter((e) => selectedCat === 'All' || e.category === selectedCat);
  const selectedLocation = locations.find((l) => l.id === selectedLocationId) ?? locations[0] ?? null;

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pb-12 border-b border-[#252724]/12">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-3">Kashmir Discovery</p>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
              Experiences &amp; Srinagar Guide
            </h1>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#252724]/75 leading-relaxed">
              From dawn waters on Dal Lake to walnut-carving ateliers and terraced Mughal gardens, our reception desk helps coordinate unhurried outings confirmed directly with trusted local partners.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3.5 py-2 text-xs transition-colors cursor-pointer ${
                selectedCat === cat
                  ? 'bg-[#123F38] text-[#F7F3EC]'
                  : 'bg-[#EDE6DA] text-[#252724] hover:text-[#123F38]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Experiences Catalogue */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-14 space-y-16">
        {visibleExperiences.length === 0 ? (
          <div className="border border-[#252724]/12 bg-[#FFFFFF] p-12 text-center space-y-2">
            <h2 className="font-serif text-3xl text-[#123F38]">No confirmed experiences published yet.</h2>
            <p className="text-sm text-[#77746C]">
              Only hotel-confirmed excursions are displayed here. Contact reception for bespoke Srinagar arrangements.
            </p>
          </div>
        ) : (
          visibleExperiences.map((exp, idx) => (
            <article
              key={exp.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pb-16 border-b border-[#252724]/12 last:border-b-0"
            >
              <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <VisualFrame
                  src={exp.image_url}
                  alt={exp.title}
                  aspectClass="aspect-[4/3]"
                  isPlaceholder={Boolean(exp.is_demo)}
                />
              </div>

              <div className={`lg:col-span-7 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                <p className="text-xs text-[#9A7D49]">
                  {exp.category} · {exp.duration} · {exp.location}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#123F38]">{exp.title}</h2>
                <p className="text-sm sm:text-base text-[#252724]/80 leading-relaxed">{exp.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-4 border-y border-[#252724]/10 text-xs">
                  <div className="space-y-2">
                    <p className="uppercase tracking-wider text-[#77746C]">Inclusions</p>
                    <ul className="space-y-1.5 text-[#252724]/85">
                      {exp.inclusions.map((inc) => (
                        <li key={inc} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-[#123F38] mt-0.5 shrink-0" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <p className="uppercase tracking-wider text-[#77746C]">Exclusions</p>
                    <ul className="space-y-1.5 text-[#252724]/70">
                      {exp.exclusions.map((exc) => (
                        <li key={exc} className="flex items-start gap-2">
                          <Minus className="w-3.5 h-3.5 text-[#77746C] mt-0.5 shrink-0" />
                          <span>{exc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#77746C]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#B79A65]" />
                    {exp.availability_note}
                    {exp.advance_booking_required ? ' · Advance enquiry recommended' : ''}
                  </span>
                  <Link
                    to={`/contact?subject=${encodeURIComponent(`Experience Enquiry: ${exp.title}`)}`}
                    className="h-10 px-5 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.14em] uppercase inline-flex items-center gap-2 hover:bg-[#172B3A]"
                  >
                    <span>Enquire With Reception</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Interactive Srinagar Area Guide */}
      <section className="mt-20 py-20 bg-[#172B3A] text-[#F7F3EC]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl mb-10 space-y-3">
            <p className="text-xs tracking-[0.22em] uppercase text-[#B79A65]">Interactive Area Guide</p>
            <h2 className="font-serif text-3xl sm:text-5xl font-light">Exploring Srinagar</h2>
            <p className="text-sm text-[#EDE6DA]/75 leading-relaxed">
              Select a landmark below to inspect curated notes. Exact travel distances from the hotel will update once the property address and verified coordinates are entered in Admin → Settings.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Landmark selector list */}
            <div className="lg:col-span-5 divide-y divide-[#EDE6DA]/12 border-y border-[#EDE6DA]/12">
              {locations.map((loc) => {
                const active = selectedLocation?.id === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelectedLocationId(loc.id)}
                    className={`w-full text-left py-4 px-4 transition-colors cursor-pointer ${
                      active ? 'bg-[#172B3A] text-[#F7F3EC]' : 'hover:bg-[#172B3A]/50 text-[#EDE6DA]/80'
                    }`}
                  >
                    <p className="text-[11px] tracking-[0.16em] uppercase text-[#B79A65]">{loc.category}</p>
                    <p className="font-serif text-2xl mt-0.5">{loc.name}</p>
                    <p className="text-xs text-[#EDE6DA]/65 mt-1">{loc.distance_label}</p>
                  </button>
                );
              })}
            </div>

            {/* Interactive Map / Visual Srinagar Orientation Panel */}
            <div className="lg:col-span-7 bg-[#172B3A] border border-[#EDE6DA]/15 p-6 sm:p-8 flex flex-col justify-between gap-6">
              {mapsApiKey && selectedLocation?.latitude && selectedLocation?.longitude ? (
                <iframe
                  title={`Map of ${selectedLocation.name}`}
                  className="w-full h-72 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsApiKey)}&q=${selectedLocation.latitude},${selectedLocation.longitude}&zoom=13`}
                />
              ) : (
                <div className="relative h-64 bg-[#172B3A] border border-[#EDE6DA]/12 overflow-hidden flex items-center justify-center p-6">
                  <svg viewBox="0 0 600 260" className="absolute inset-0 w-full h-full opacity-35" aria-hidden="true">
                    <path d="M0 150 Q140 80 300 135 T600 110" stroke="#B79A65" strokeWidth="1" fill="none" />
                    <path d="M40 210 Q210 155 390 190 T580 160" stroke="#EDE6DA" strokeWidth="0.7" fill="none" />
                    <circle cx="300" cy="130" r="55" stroke="#B79A65" strokeWidth="0.8" fill="none" strokeDasharray="3 4" />
                    <circle cx="300" cy="130" r="5" fill="#B79A65" />
                  </svg>
                  <div className="relative text-center max-w-md space-y-2">
                    <Compass className="w-6 h-6 text-[#B79A65] mx-auto" />
                    <p className="font-serif text-2xl text-[#F7F3EC]">
                      {selectedLocation?.name || 'Srinagar Valley'}
                    </p>
                    <p className="text-xs text-[#EDE6DA]/70">
                      Configure <span className="font-mono text-[#B79A65]">VITE_GOOGLE_MAPS_API_KEY</span> and verified property coordinates in Admin → Settings to enable live interactive Google Maps directions.
                    </p>
                  </div>
                </div>
              )}

              {selectedLocation && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-[#B79A65]">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{selectedLocation.category} · {selectedLocation.distance_label}</span>
                  </div>
                  <h3 className="font-serif text-3xl text-[#F7F3EC]">{selectedLocation.name}</h3>
                  <p className="text-sm text-[#EDE6DA]/80 leading-relaxed">{selectedLocation.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
