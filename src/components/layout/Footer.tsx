import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Phone, Mail, MapPin } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiFetch } from '../../lib/api';

export function Footer() {
  const { data } = useSite();
  const s = data?.settings;
  const [email, setEmail] = useState('');
  const [subMsg, setSubMsg] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rawPhone = s?.whatsapp || s?.phone || '+91 94190 63612';
  const cleanPhone = rawPhone.replace(/[^\d]/g, '');
  const targetPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone.replace(/^0+/, '')}`;
  const whatsappUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(
    `Hello, I would like to enquire about staying at ${s?.hotel_name || 'New Bombay Heritage Group Of HouseBoats'}, Ghat No. 9, Dal Lake.`
  )}`;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setSubError(null);
    setSubMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/public/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSubMsg(res.message);
      setEmail('');
    } catch (err: any) {
      setSubError(err?.message || 'Unable to subscribe right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#123F38] text-[#F7F3EC] border-t border-[#EDE6DA]/10 pb-20 md:pb-0">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-14 border-b border-[#EDE6DA]/12">
          {/* Brand & Identity */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="font-serif text-xl sm:text-2xl tracking-[0.12em] uppercase text-[#F7F3EC] block">
              {s?.hotel_name || 'NEW BOMBAY HERITAGE GROUP OF HOUSEBOATS'}
            </Link>
            <p className="text-xs uppercase tracking-[0.2em] text-[#B79A65]">
              Ghat No. 9 · Dal Lake · Srinagar, Kashmir
            </p>
            <p className="text-sm text-[#F7F3EC]/80 leading-relaxed max-w-sm">
              {s?.footer_note ||
                'Traditional Kashmiri cedarwood houseboat sanctuary moored at Ghat No. 9, Boulevard Road, Dal Lake. 24-hour dining, sun deck seating, and direct Shikara access.'}
            </p>
            <div className="pt-2 space-y-2 text-sm text-[#F7F3EC]/85">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#B79A65] shrink-0 mt-0.5" />
                <span>{s?.address || 'Ghat No. 9, Boulevard Road, Dal Lake, Srinagar, Jammu & Kashmir 190001'}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#B79A65] shrink-0" />
                <a href={`tel:${(s?.phone || '+919419063612').replace(/[^+\d]/g, '')}`} className="hover:text-[#B79A65] transition-colors">
                  {s?.phone || '+91 94190 63612'}
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[#B79A65] transition-colors">
                  WhatsApp Direct Enquiry ({s?.phone || '+91 94190 63612'})
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#B79A65] shrink-0" />
                <a href={`mailto:${s?.email || 'book@youngbombayhouseboats.com'}`} className="hover:text-[#B79A65] transition-colors">
                  {s?.email || 'book@youngbombayhouseboats.com'}
                </a>
              </p>
            </div>
          </div>

          {/* Explore */}
          <div className="lg:col-span-2 space-y-3">
            <p className="text-xs tracking-[0.18em] uppercase text-[#B79A65]">The Houseboat</p>
            <ul className="space-y-2.5 text-sm text-[#F7F3EC]/80">
              <li><Link to="/rooms" className="hover:text-[#FFFFFF] transition-colors">Houseboat Suites</Link></li>
              <li><Link to="/story" className="hover:text-[#FFFFFF] transition-colors">Our Houseboat &amp; Heritage</Link></li>
              <li><Link to="/experiences" className="hover:text-[#FFFFFF] transition-colors">Dal Lake Experiences</Link></li>
              <li><Link to="/dining" className="hover:text-[#FFFFFF] transition-colors">Kashmiri Cuisine &amp; Kahwa</Link></li>
              <li><Link to="/gallery" className="hover:text-[#FFFFFF] transition-colors">Photography Gallery</Link></li>
              <li><Link to="/offers" className="hover:text-[#FFFFFF] transition-colors">Seasonal Packages</Link></li>
            </ul>
          </div>

          {/* Guest Services & Legal */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-xs tracking-[0.18em] uppercase text-[#B79A65]">Guest Services &amp; Policies</p>
            <ul className="space-y-2.5 text-sm text-[#F7F3EC]/80">
              <li><Link to="/book" className="hover:text-[#FFFFFF] transition-colors">Direct Houseboat Reservation</Link></li>
              <li><Link to="/manage-booking" className="hover:text-[#FFFFFF] transition-colors">Manage Existing Booking</Link></li>
              <li><Link to="/contact" className="hover:text-[#FFFFFF] transition-colors">Ghat No. 9 Arrival &amp; Shikara Dock</Link></li>
              <li><Link to="/policies/cancellation" className="hover:text-[#FFFFFF] transition-colors">Cancellation &amp; Refund Policy</Link></li>
              <li><Link to="/policies/privacy" className="hover:text-[#FFFFFF] transition-colors">Privacy Notice</Link></li>
              <li><Link to="/policies/terms" className="hover:text-[#FFFFFF] transition-colors">Houseboat Stay Terms</Link></li>
            </ul>
          </div>

          {/* Seasonal Dispatches */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-xs tracking-[0.18em] uppercase text-[#B79A65]">Dal Lake Dispatches</p>
            <p className="text-sm text-[#F7F3EC]/75 leading-relaxed">
              Receive seasonal lake dispatches, snow updates, and priority booking invitations.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2 pt-1">
              <label htmlFor="footer-newsletter" className="sr-only">Email address</label>
              <div className="flex">
                <input
                  id="footer-newsletter"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  className="flex-1 h-11 px-3 bg-[#172B3A] border border-[#EDE6DA]/20 text-sm text-[#F7F3EC] placeholder:text-[#EDE6DA]/45 focus:outline-none focus:border-[#B79A65]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-4 bg-[#B79A65] text-[#172B3A] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#d0b47e] transition-colors cursor-pointer"
                >
                  Join
                </button>
              </div>
              {subMsg && <p className="text-xs text-[#a2d4ba]">{subMsg}</p>}
              {subError && <p className="text-xs text-[#F4B8A8]">{subError}</p>}
            </form>
            <div className="flex items-center gap-4 pt-2 text-xs tracking-[0.14em] uppercase text-[#F7F3EC]/70">
              <a
                href={s?.instagram_url || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#B79A65]"
              >
                Instagram
              </a>
              <a
                href={s?.facebook_url || 'https://facebook.com'}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#B79A65]"
              >
                Facebook
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#B79A65] text-[#25D366]"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F7F3EC]/60">
          <p>© {new Date().getFullYear()} {s?.hotel_name || 'New Bombay Heritage Group Of HouseBoats'}, Ghat No. 9, Dal Lake, Srinagar. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span>Check-in {s?.check_in_time || '12:00'} IST · Check-out {s?.check_out_time || '12:00'} IST</span>
            <Link to="/admin" className="hover:text-[#B79A65] transition-colors">
              Owner / Staff Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
