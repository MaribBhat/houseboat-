import { Link, useParams } from 'react-router-dom';
import { useSite } from '../../context/SiteContext';
import { usePageSeo } from '../../lib/format';

const POLICY_TABS = [
  { key: 'cancellation', label: 'Cancellation Policy' },
  { key: 'privacy', label: 'Privacy Notice' },
  { key: 'cookies', label: 'Cookie Notice' },
  { key: 'terms', label: 'Terms & Conditions' },
] as const;

export function PolicyPage() {
  const { type = 'cancellation' } = useParams<{ type: string }>();
  const { data } = useSite();
  const policies = data?.pages?.policies?.content ?? {};
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  const activeTab = POLICY_TABS.find((t) => t.key === type) ?? POLICY_TABS[0];

  usePageSeo({
    title: `${activeTab.label} — ${hotelName}`,
    description: `${activeTab.label} for direct reservations and website guests at ${hotelName}, Srinagar.`,
  });

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC]">
      <div className="max-w-4xl mx-auto px-5 sm:px-8">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-3">Hospitality Governance</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-light text-[#123F38] mb-8">{activeTab.label}</h1>

        <div className="flex flex-wrap gap-2 pb-8 border-b border-[#252724]/12">
          {POLICY_TABS.map((t) => (
            <Link
              key={t.key}
              to={`/policies/${t.key}`}
              className={`px-4 py-2 text-xs transition-colors ${
                t.key === activeTab.key
                  ? 'bg-[#123F38] text-[#F7F3EC]'
                  : 'bg-[#EDE6DA] text-[#252724] hover:text-[#123F38]'
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>

        <div className="py-10 space-y-6 text-base text-[#252724]/85 leading-[1.85] whitespace-pre-line">
          <p>{policies[activeTab.key] || 'Policy text can be configured and published from Admin → Website CMS.'}</p>
        </div>

        <p className="text-xs text-[#77746C] pt-6 border-t border-[#252724]/12">
          Last updated via Hotel CMS. Property management should verify all legal and tax terms with qualified local counsel prior to accepting live production bookings.
        </p>
      </div>
    </div>
  );
}
