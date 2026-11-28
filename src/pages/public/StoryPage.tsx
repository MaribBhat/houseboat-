import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { KhatambandDivider } from '../../components/common/KhatambandDivider';
import { VisualFrame } from '../../components/common/VisualFrame';
import { usePageSeo } from '../../lib/format';

export function StoryPage() {
  const { data } = useSite();
  const story = data?.pages?.story?.content ?? {};
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: data?.pages?.story?.seo_title || `Our Story — ${hotelName}`,
    description:
      data?.pages?.story?.seo_description ||
      `Hospitality philosophy, Kashmiri craft heritage, and architectural ethos of ${hotelName} in Srinagar.`,
  });

  const chapters: Array<{ number: string; title: string; body: string }> = story.chapters ?? [];

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      <article className="max-w-[1160px] mx-auto px-5 sm:px-8">
        <header className="max-w-3xl space-y-5 pb-12 border-b border-[#252724]/12">
          <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49]">Our Story · {data?.settings.city || 'Srinagar'}</p>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
            {story.headline || 'Hospitality grounded in warmth, restraint, and place.'}
          </h1>
          <p className="text-base sm:text-lg text-[#252724]/80 leading-[1.8]">{story.lead}</p>
        </header>

        <div className="my-12">
          <VisualFrame
            src="/media/mmt-view-2.jpg"
            alt="New Bombay Heritage Group Of HouseBoats and snow-capped Himalayan mountains on Dal Lake"
            aspectClass="aspect-[16/9]"
            isPlaceholder={false}
            caption="Dal Lake Ghat No. 9 panorama · Hand-carved cedarwood houseboat row against snow-dusted peaks"
          />
        </div>

        <div className="max-w-3xl mx-auto space-y-14 py-6">
          {chapters.map((ch, idx) => (
            <section key={ch.number || idx} className="space-y-4">
              <p className="font-mono text-xs text-[#B79A65] tracking-widest">CHAPTER {ch.number}</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#123F38]">{ch.title}</h2>
              <p className={`text-base text-[#252724]/82 leading-[1.85] ${idx === 0 ? 'editorial-dropcap' : ''}`}>
                {ch.body}
              </p>
            </section>
          ))}

          <KhatambandDivider />

          <section className="bg-[#EDE6DA]/75 border border-[#252724]/10 p-8 sm:p-10 space-y-4">
            <p className="text-xs tracking-[0.18em] uppercase text-[#9A7D49]">The People Behind the Property</p>
            <p className="font-serif italic text-2xl text-[#123F38] leading-relaxed">
              {story.founder_note || 'Owners’ note and hospitality team profiles can be published here from Admin → Website CMS.'}
            </p>
          </section>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#252724]/12">
            <span className="text-sm text-[#77746C]">Ready to experience Srinagar with us?</span>
            <Link
              to="/book"
              className="h-11 px-6 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 hover:bg-[#172B3A]"
            >
              <span>Book Your Stay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
