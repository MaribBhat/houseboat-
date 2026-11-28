import { useMemo, useState } from 'react';
import { useSite } from '../../context/SiteContext';
import { VisualFrame } from '../../components/common/VisualFrame';
import { Lightbox, type LightboxImage } from '../../components/common/Lightbox';
import { usePageSeo } from '../../lib/format';
import { Image, Sparkles } from 'lucide-react';

export function GalleryPage() {
  const { data } = useSite();
  const media = data?.media ?? [];
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: `Visual Gallery — ${hotelName}, Srinagar`,
    description: `Curated photographic archive of cedarwood cabins, grand sitting salon, carved verandah facade, dining room, and Dal Lake vistas at ${hotelName}.`,
  });

  const categories = useMemo(() => ['All', ...Array.from(new Set(media.map((m) => m.category)))], [media]);
  const [category, setCategory] = useState('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const filtered = useMemo(
    () => media.filter((m) => category === 'All' || m.category.toLowerCase() === category.toLowerCase()),
    [media, category]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: media.length };
    for (const item of media) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [media]);

  const lightboxImages: LightboxImage[] = filtered.map((m) => ({
    url: m.url,
    alt: m.alt_text,
    caption: `${m.category} · ${m.alt_text}`,
    isPlaceholder: Boolean(m.is_placeholder),
  }));

  const hasOnlyPlaceholders = filtered.length > 0 && filtered.every((m) => m.is_placeholder);

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      {/* Header section */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pb-10 border-b border-[#252724]/12">
        <div className="flex items-center gap-2 text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-3">
          <Sparkles className="w-3.5 h-3.5 text-[#B79A65]" />
          <span>Curated Visual Archive</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
              Property Gallery
            </h1>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm text-[#252724]/75 leading-relaxed">
              {hasOnlyPlaceholders
                ? 'Currently displaying architectural visual references until official property photography is uploaded through Admin → Media Library.'
                : 'Photographic perspectives capturing our serene architecture, handcrafted walnut interiors, seasonal dining table, and the timeless beauty of Srinagar.'}
            </p>
          </div>
        </div>

        {/* Category filter pills with counts */}
        <div className="mt-8 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const count = categoryCounts[cat] || 0;
              const isActive = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setLightboxIdx(null);
                  }}
                  className={`px-4 py-2 text-xs transition-all cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? 'bg-[#123F38] text-[#F7F3EC] shadow-sm font-medium'
                      : 'bg-[#EDE6DA] text-[#252724] hover:bg-[#d8d0c0] hover:text-[#123F38]'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`text-[10px] tabular-nums px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-[#B79A65] text-[#172B3A]' : 'bg-black/8 text-[#252724]/70'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs text-[#77746C] flex items-center gap-1.5">
            <Image className="w-3.5 h-3.5" />
            <span>Showing {filtered.length} of {media.length} perspectives</span>
          </div>
        </div>
      </section>

      {/* Grid view */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-12">
        {filtered.length === 0 ? (
          <div className="border border-[#252724]/12 bg-[#FFFFFF] p-12 text-center space-y-2">
            <h2 className="font-serif text-3xl text-[#123F38]">No photographs in “{category}” yet.</h2>
            <p className="text-sm text-[#77746C]">
              Manage or upload high-resolution photography in the Admin Media Library and assign it to the {category} category.
            </p>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
            {filtered.map((item, idx) => (
              <div key={item.id} className="break-inside-avoid">
                <VisualFrame
                  src={item.url}
                  alt={item.alt_text}
                  caption={`${item.category} · ${item.alt_text}`}
                  isPlaceholder={Boolean(item.is_placeholder)}
                  aspectClass={idx % 4 === 1 ? 'aspect-[4/5]' : idx % 4 === 3 ? 'aspect-[16/10]' : 'aspect-[4/3]'}
                  onExpand={() => setLightboxIdx(idx)}
                  priority={idx < 4}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {lightboxIdx !== null && (
        <Lightbox
          images={lightboxImages}
          index={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onChange={setLightboxIdx}
        />
      )}
    </div>
  );
}
