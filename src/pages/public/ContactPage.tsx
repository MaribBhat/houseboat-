import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, Mail, MapPin, MessageCircle, Phone, Anchor, Sparkles } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiFetch } from '../../lib/api';
import { usePageSeo } from '../../lib/format';
import { WhatsAppButton } from '../../components/common/WhatsAppButton';

export function ContactPage() {
  const { data } = useSite();
  const [searchParams] = useSearchParams();
  const s = data?.settings;
  const faqs = data?.faqs ?? [];
  const hotelName = s?.hotel_name || 'New Bombay Heritage Group Of HouseBoats';

  usePageSeo({
    title: `Contact & Location — ${hotelName}`,
    description: `Reach reception at ${hotelName} (Ghat No. 9, Dal Lake, Srinagar) by telephone, email, or WhatsApp. View 12:00 PM check-in/out timings, airport transfer details, and FAQs.`,
  });

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [enquiryType, setEnquiryType] = useState<'general' | 'experience' | 'group' | 'transfer'>('general');
  const [subject, setSubject] = useState(searchParams.get('subject') || '');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [openFaqId, setOpenFaqId] = useState<number | null>(null);

  const whatsappDigits = (s?.whatsapp || '').replace(/[^0-9]/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify({
          enquiryType,
          fullName,
          email,
          phone,
          subject,
          message,
          websiteHoneypot: honeypot,
        }),
      });
      setResult({ type: 'ok', text: res.message });
      setFullName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setResult({ type: 'err', text: err?.message || 'Unable to submit enquiry right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-24 lg:pt-28 pb-20 bg-[#F7F3EC] text-[#252724]">
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pb-12 border-b border-[#EDE6DA]">
        <div className="inline-flex items-center gap-2 text-xs tracking-[0.22em] uppercase text-[#B79A65] mb-3 font-medium">
          <Anchor className="w-3.5 h-3.5" />
          <span>Ghat No. 9 · Dal Lake · Srinagar</span>
        </div>
        <h1 className="font-serif text-4xl sm:text-6xl font-light text-[#123F38] leading-[1.08]">
          Contact &amp; Location
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#77746C] max-w-2xl leading-relaxed">
          Plan your arrival at Ghat No. 9 on Boulevard Road, Dal Lake. Our houseboat team provides 24-hour caretaker assistance, SXR airport pickup arrangements, and direct Shikara boarding.
        </p>
      </section>

      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left: Direct Contact Details & Arrival */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-4">
            <h2 className="font-serif text-3xl text-[#123F38]">Houseboat Reception</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#B79A65] mt-1 shrink-0" />
                <span>{s?.address || 'Ghat No. 9, Boulevard Road, Opposite New Park Hotel, Dal Lake, Srinagar, Jammu & Kashmir 190001'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#B79A65] shrink-0" />
                <a href={`tel:${(s?.phone || '+919419063612').replace(/[^+\d]/g, '')}`} className="underline underline-offset-4 hover:text-[#123F38]">
                  {s?.phone || '+91 94190 63612'}
                </a>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#B79A65] shrink-0" />
                <a href={`mailto:${s?.email || 'book@youngbombayhouseboats.com'}`} className="underline underline-offset-4 hover:text-[#123F38]">
                  {s?.email || 'book@youngbombayhouseboats.com'}
                </a>
              </div>
              <div className="pt-2">
                <WhatsAppButton
                  variant="button"
                  label="Message Houseboat Manager on WhatsApp"
                  customMessage={`Hello! I would like to get in touch with ${hotelName} regarding Ghat No. 9 arrival or booking.`}
                />
              </div>
            </div>
          </div>

          {/* Ghat No. 9 Arrival Steps */}
          <div className="bg-[#EDE6DA]/60 border border-[#B79A65]/35 p-6 space-y-4 text-xs text-[#252724]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#123F38]">
              <Sparkles className="w-4 h-4 text-[#B79A65]" />
              <span>Ghat No. 9 Arrival Protocol</span>
            </div>
            <ol className="list-decimal pl-4 space-y-2 leading-relaxed text-[#252724]/85">
              <li>Navigate to Boulevard Road directly across from <strong>New Park Hotel at Ghat No. 9</strong> (Dal Lake).</li>
              <li>Notify our houseboat caretaker 20 minutes before arriving on Boulevard Road.</li>
              <li>Our boatman meets you at the Ghat No. 9 steps (a 5-minute walk from the shoreline parking bay).</li>
              <li>Staff assists with luggage and brings you smoothly onto our carved cedarwood front verandah.</li>
            </ol>
            <p className="text-[11px] text-[#77746C] pt-1">
              Paid shoreline parking and Srinagar Airport (14 km) private taxi pickups can be coordinated upon request.
            </p>
          </div>

          <div className="py-6 border-y border-[#EDE6DA] space-y-3 text-sm">
            <p className="text-xs uppercase tracking-[0.18em] text-[#B79A65] font-semibold">Check-in &amp; Timings</p>
            <p className="tabular-nums text-[#123F38] font-medium">
              Check-in: {s?.check_in_time || '12:00'} PM IST · Check-out: {s?.check_out_time || '12:00'} PM IST
            </p>
            <p className="text-[#252724]/80 leading-relaxed">{s?.airport_transfer_info}</p>
            <p className="text-[#252724]/75 leading-relaxed">{s?.directions_summary}</p>
          </div>
        </div>

        {/* Right: Validated Contact Form */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#EDE6DA] p-6 sm:p-8 shadow-sm">
          <h2 className="font-serif text-3xl text-[#123F38] mb-2">Write to Houseboat Team</h2>
          <p className="text-sm text-[#77746C] mb-6">
            For bespoke stays, family group bookings, airport transfers, or local recommendations.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ct-name" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Full Name *
                </label>
                <input
                  id="ct-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
              <div>
                <label htmlFor="ct-email" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Email Address *
                </label>
                <input
                  id="ct-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ct-phone" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Telephone
                </label>
                <input
                  id="ct-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                />
              </div>
              <div>
                <label htmlFor="ct-type" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                  Enquiry Category
                </label>
                <select
                  id="ct-type"
                  value={enquiryType}
                  onChange={(e) => setEnquiryType(e.target.value as any)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
                >
                  <option value="general">General Hospitality Enquiry</option>
                  <option value="transfer">Airport Transfer Request</option>
                  <option value="experience">Kashmir Experience Arrangement</option>
                  <option value="group">Family / Corporate Group Stay</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ct-subject" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                Subject *
              </label>
              <input
                id="ct-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
              />
            </div>

            <div>
              <label htmlFor="ct-message" className="block text-xs uppercase tracking-wider text-[#77746C] mb-1">
                Message *
              </label>
              <textarea
                id="ct-message"
                rows={4}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3 text-sm bg-[#F7F3EC] border border-[#252724]/15"
              />
            </div>

            {result && (
              <p
                role="status"
                className={`text-xs p-3.5 border ${
                  result.type === 'ok'
                    ? 'bg-[#123F38]/8 border-[#123F38]/25 text-[#123F38]'
                    : 'bg-[#9A3412]/8 border-[#9A3412]/25 text-[#9A3412]'
                }`}
              >
                {result.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-7 bg-[#123F38] text-[#F7F3EC] text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#172B3A] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Sending…' : 'Send Enquiry'}
            </button>
          </form>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      {faqs.length > 0 && (
        <section className="max-w-[1380px] mx-auto px-5 sm:px-8 mt-20 pt-16 border-t border-[#252724]/12">
          <div className="max-w-2xl mb-10">
            <p className="text-xs tracking-[0.22em] uppercase text-[#9A7D49] mb-2">Guest Information</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#123F38]">Frequently Asked Questions</h2>
          </div>
          <div className="max-w-3xl divide-y divide-[#252724]/12 border-y border-[#252724]/12">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-serif text-xl text-[#123F38]">{faq.question}</span>
                    <ChevronDown className={`w-4 h-4 text-[#77746C] transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <p className="pb-5 text-sm text-[#252724]/78 leading-relaxed">{faq.answer}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
