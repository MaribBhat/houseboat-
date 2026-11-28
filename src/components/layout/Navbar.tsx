import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';

const PRIMARY_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Our Houseboat', to: '/story' },
  { label: 'Rooms & Suites', to: '/rooms' },
  { label: 'Experiences', to: '/experiences' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Location', to: '/contact' },
  { label: 'Contact', to: '/contact' },
];

const FULL_DRAWER_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Our Houseboat — Heritage & Craft', to: '/story' },
  { label: 'Houseboat Rooms & Suites', to: '/rooms' },
  { label: 'Experiences & Shikara Excursions', to: '/experiences' },
  { label: 'Dining & Morning Kahwa', to: '/dining' },
  { label: 'Visual Gallery', to: '/gallery' },
  { label: 'Dal Lake Ghat No. 9 Location', to: '/contact' },
  { label: 'Contact & Enquiries', to: '/contact' },
  { label: 'Manage Your Reservation', to: '/manage-booking' },
];

export function Navbar() {
  const { data } = useSite();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isHome = location.pathname === '/';
  const hotelName = data?.settings.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const solidHeader = !isHome || scrolled || drawerOpen;

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-150 ${
          solidHeader
            ? 'bg-[#F7F3EC]/96 backdrop-blur-md text-[#123F38] border-b border-[#252724]/10 shadow-xs'
            : 'bg-[#123F38]/78 backdrop-blur-md text-[#F7F3EC] border-b border-[#EDE6DA]/10'
        }`}
      >
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-18 lg:h-22 flex items-center justify-between gap-6">
          {/* Brand Wordmark & Location Pill */}
          <Link
            to="/"
            className="flex flex-col hover:opacity-85 transition-opacity shrink-0"
          >
            <span className="font-serif text-[15px] sm:text-lg tracking-[0.04em] leading-tight whitespace-nowrap font-normal">
              {hotelName.startsWith('New Bombay Heritage') ? 'New Bombay Heritage' : hotelName}
            </span>
            <span className="text-[9.5px] sm:text-[10px] tracking-[0.16em] uppercase text-[#B79A65] font-sans font-medium whitespace-nowrap mt-0.5">
              {hotelName.startsWith('New Bombay Heritage') ? 'Group Of HouseBoats · Ghat No. 9' : 'Ghat No. 9 · Dal Lake · Srinagar'}
            </span>
          </Link>

          {/* Desktop Horizontal Navigation */}
          <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-4 2xl:gap-6">
            {PRIMARY_NAV.map((item, idx) => {
              // Deduplicate contact/location link highlight
              const active = idx === 0 ? location.pathname === '/' : location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(`${item.to}/`));
              return (
                <Link
                  key={`${item.to}-${idx}`}
                  to={item.to}
                  className={`text-[11px] tracking-[0.13em] uppercase whitespace-nowrap shrink-0 pb-1 transition-colors border-b ${
                    active
                      ? 'border-[#B79A65] text-[#B79A65] font-medium'
                      : solidHeader
                        ? 'border-transparent text-[#252724]/80 hover:text-[#123F38] hover:border-[#123F38]/40'
                        : 'border-transparent text-[#F7F3EC]/90 hover:text-white hover:border-[#F7F3EC]/50'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Action Zone: Book CTA + Mobile Drawer Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/book"
              className={`hidden sm:inline-flex items-center justify-center h-10 px-6 text-xs font-medium tracking-[0.16em] uppercase whitespace-nowrap shrink-0 transition-colors shadow-xs ${
                solidHeader
                  ? 'bg-[#123F38] text-[#F7F3EC] hover:bg-[#172B3A]'
                  : 'bg-[#B79A65] text-[#172B3A] hover:bg-[#c9aa73] font-semibold'
              }`}
            >
              Book Your Stay
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="xl:hidden h-11 w-11 flex items-center justify-center border border-current/20 cursor-pointer hover:border-[#B79A65] transition-colors"
            >
              {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Fullscreen Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-30 bg-[#123F38] text-[#F7F3EC] pt-24 pb-8 px-6 overflow-y-auto xl:hidden flex flex-col justify-between">
          <nav aria-label="Mobile navigation" className="space-y-1">
            {FULL_DRAWER_NAV.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-baseline justify-between py-3.5 border-b border-[#F7F3EC]/12 font-serif text-2xl text-[#F7F3EC] hover:text-[#B79A65] transition-colors"
              >
                <span>{item.label}</span>
                <span className="text-xs font-mono text-[#F7F3EC]/40">0{idx + 1}</span>
              </Link>
            ))}
          </nav>

          <div className="mt-8 space-y-4">
            <Link
              to="/book"
              className="block w-full text-center py-3.5 bg-[#B79A65] text-[#172B3A] text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#c4a670] transition-colors"
            >
              Book Your Stay
            </Link>
            <div className="text-xs text-[#F7F3EC]/70 flex flex-wrap justify-between gap-2 pt-2 border-t border-[#F7F3EC]/10">
              <span>{data?.settings.phone}</span>
              <span>Ghat No. 9, Dal Lake, Srinagar</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
