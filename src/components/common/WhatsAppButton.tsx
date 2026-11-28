import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { apiFetch } from '../../lib/api';

interface WhatsAppButtonProps {
  customMessage?: string;
  variant?: 'floating' | 'button' | 'pill';
  label?: string;
  className?: string;
}

export function WhatsAppButton({
  customMessage,
  variant = 'floating',
  label = 'WhatsApp Concierge',
  className = '',
}: WhatsAppButtonProps) {
  const { data } = useSite();
  const s = data?.settings;

  const rawPhone = s?.whatsapp || s?.phone || '+91 94190 63612';
  const cleanPhone = rawPhone.replace(/[^\d]/g, '');
  const targetPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone.replace(/^0+/, '')}`;

  const hotelName = s?.hotel_name || 'New Bombay Heritage Group Of HouseBoats';
  const defaultText = `Hello! I would like to enquire about availability and rates for staying at ${hotelName}, Ghat No. 9, Dal Lake, Srinagar.`;
  const encodedMessage = encodeURIComponent(customMessage || defaultText);
  const whatsappUrl = `https://wa.me/${targetPhone}?text=${encodedMessage}`;

  const handleClick = () => {
    // Non-blocking telemetry
    apiFetch('/api/public/analytics', {
      method: 'POST',
      body: JSON.stringify({
        event_type: 'whatsapp_click',
        page_path: window.location.pathname,
        metadata: { hotel: hotelName, targetPhone },
      }),
    }).catch(() => {});
  };

  if (variant === 'button') {
    return (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#123F38] text-[#F7F3EC] border border-[#B79A65]/40 hover:bg-[#172B3A] hover:border-[#B79A65] transition-all text-xs font-medium tracking-[0.14em] uppercase shadow-sm ${className}`}
      >
        <MessageCircle className="w-4 h-4 text-[#B79A65]" />
        <span>{label}</span>
      </a>
    );
  }

  if (variant === 'pill') {
    return (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#123F38]/10 text-[#123F38] border border-[#123F38]/20 hover:bg-[#123F38] hover:text-[#F7F3EC] transition-all text-xs font-medium ${className}`}
      >
        <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
        <span>{label}</span>
      </a>
    );
  }

  // Floating variant: position stacked above Concierge widget
  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label="Direct WhatsApp assistance with Houseboat Manager"
      className={`hidden md:flex fixed bottom-20 right-5 z-40 h-10 px-3.5 bg-[#123F38] text-[#F7F3EC] border border-[#B79A65]/50 shadow-xl items-center gap-2 text-xs tracking-[0.12em] uppercase hover:bg-[#172B3A] hover:border-[#B79A65] transition-all group ${className}`}
    >
      <div className="relative">
        <MessageCircle className="w-4 h-4 text-[#25D366] group-hover:scale-110 transition-transform" />
        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#25D366] animate-pulse" />
      </div>
      <span className="font-medium">WhatsApp</span>
      <span className="text-[10px] text-[#B79A65] hidden xl:inline">Ghat 9</span>
    </a>
  );
}
