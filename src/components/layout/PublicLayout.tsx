import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { ConciergeWidget } from '../common/ConciergeWidget';
import { WhatsAppButton } from '../common/WhatsAppButton';
import { AmbientLakeAudio, LuxuryCursor } from '../common/LuxuryInteractions';
import { useSite } from '../../context/SiteContext';

export function PublicLayout({ children }: { children?: React.ReactNode }) {
  const { data } = useSite();
  const location = useLocation();
  const isBookPage = location.pathname.startsWith('/book');
  const isHome = location.pathname === '/';
  const [pastHeroFold, setPastHeroFold] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHeroFold(window.scrollY > 180);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  const showFloatingAssist = !isBookPage && (!isHome || pastHeroFold);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EC] text-[#252724]">
      <LuxuryCursor />
      <Navbar />

      <main className="flex-1">{children ?? <Outlet />}</main>

      <Footer />

      <AmbientLakeAudio />
      {showFloatingAssist && <ConciergeWidget />}
      {showFloatingAssist && <WhatsAppButton />}

      {/* Compact Mobile Sticky Booking Bar */}
      {!isBookPage && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#123F38] text-[#F7F3EC] border-t border-[#EDE6DA]/15 px-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#EDE6DA]/95 font-serif whitespace-nowrap">
              {data?.settings.hotel_name?.startsWith('New Bombay Heritage') ? 'New Bombay Heritage' : data?.settings.hotel_name || 'New Bombay Heritage'}
            </p>
            <p className="text-[9.5px] text-[#B79A65] whitespace-nowrap">HouseBoats · Ghat No. 9</p>
          </div>
          <div className="flex items-center gap-2">
            <WhatsAppButton variant="pill" label="WhatsApp" className="!bg-[#25D366]/20 !text-[#F7F3EC] !border-[#25D366]/40 !px-2.5 !py-1" />
            <Link
              to="/book"
              className="h-9 px-3.5 bg-[#B79A65] text-[#172B3A] text-xs font-medium tracking-[0.12em] uppercase flex items-center whitespace-nowrap shrink-0"
            >
              Book Stay
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
