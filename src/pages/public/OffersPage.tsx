import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { VisualFrame } from '../../components/common/VisualFrame';
import { formatINR, formatReadableDate, usePageSeo } from '../../lib/format';

export function OffersPage() {
  const { data } = useSite();
  const offers = data?.offers ?? [];
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  usePageSeo({
    title: `Offers & Packages — ${hotelName}`,
    description: `Explore direct stay privileges, longer-stay offers, and seasonal Kashmiri hospitality packages at ${hotelName}.`,
  });

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pb-12 border-b border-[#252724]/12">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-3">Direct Privileges</p>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
              Offers &amp; Packages
            </h1>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#252724]/75 leading-relaxed">
              Every promotional code is validated server-side against stay dates, minimum nights, and room eligibility—ensuring complete transparency before checkout.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-14 space-y-14">
        {offers.length === 0 ? (
          <div className="border border-[#252724]/12 bg-[#FFFFFF] p-12 text-center space-y-3">
            <h2 className="font-serif text-3xl text-[#123F38]">No promotional offers are currently active.</h2>
            <p className="text-sm text-[#77746C] max-w-lg mx-auto">
              Seasonal packages, early-booking incentives, and honeymoon or family offers will appear here once published by hotel management.
            </p>
            <div className="pt-2">
              <Link
                to="/book"
                className="h-11 px-6 bg-[#123F38] text-[#F7F3EC] text-xs tracking-[0.16em] uppercase inline-flex items-center"
              >
                Check Standard Rates
              </Link>
            </div>
          </div>
        ) : (
          offers.map((offer, idx) => (
            <article
              key={offer.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pb-14 border-b border-[#252724]/12 last:border-b-0"
            >
              <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <VisualFrame
                  src={offer.image_url || '/media/kashmir-valley.jpg'}
                  alt={offer.title}
                  aspectClass="aspect-[4/3]"
                  isPlaceholder={Boolean(offer.is_demo)}
                />
              </div>
              <div className={`lg:col-span-7 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                <p className="text-xs text-[#9A7D49]">
                  {offer.offer_type}
                  {offer.min_nights > 1 ? ` · Minimum ${offer.min_nights} nights` : ''}
                  {offer.stay_window_end ? ` · Valid through ${formatReadableDate(offer.stay_window_end)}` : ''}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#123F38]">{offer.title}</h2>
                <p className="text-sm sm:text-base text-[#252724]/80 leading-relaxed">{offer.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#252724]/10 text-xs">
                  <div>
                    <span className="uppercase tracking-wider text-[#77746C] block mb-0.5">Privilege Value</span>
                    <span className="text-sm font-medium text-[#123F38] tabular-nums">
                      {offer.discount_type === 'percent_bps'
                        ? `${(offer.discount_value / 100).toFixed(0)}% off eligible room charges`
                        : `${formatINR(offer.discount_value)} off eligible stay`}
                    </span>
                  </div>
                  <div>
                    <span className="uppercase tracking-wider text-[#77746C] block mb-0.5">Promo Code</span>
                    <button
                      type="button"
                      onClick={() => copyCode(offer.code)}
                      className="inline-flex items-center gap-2 font-mono text-sm text-[#123F38] hover:text-[#9A7D49] cursor-pointer"
                    >
                      <span>{offer.code}</span>
                      {copiedCode === offer.code ? <Check className="w-3.5 h-3.5 text-[#123F38]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-[#77746C] leading-relaxed">{offer.terms}</p>

                <div className="pt-1">
                  <Link
                    to={`/book?promo=${encodeURIComponent(offer.code)}`}
                    className="h-11 px-6 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 hover:bg-[#172B3A] transition-colors"
                  >
                    <span>Reserve With {offer.code}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
