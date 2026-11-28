import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type {
  AddOn,
  CreatorStory,
  DiningMenuItem,
  ExperienceItem,
  FaqItem,
  HotelLocation,
  HotelSettings,
  MediaAsset,
  Promotion,
  RatePlan,
  RoomCategory,
  TestimonialItem,
} from '../shared/types';

export interface PublicBootstrapData {
  settings: HotelSettings;
  pages: Record<string, { title: string; seo_title: string; seo_description: string; content: any; updated_at: string }>;
  rooms: RoomCategory[];
  ratePlans: RatePlan[];
  addons: AddOn[];
  offers: Promotion[];
  dining: DiningMenuItem[];
  experiences: ExperienceItem[];
  locations: HotelLocation[];
  media: MediaAsset[];
  testimonials: TestimonialItem[];
  faqs: FaqItem[];
  stories: CreatorStory[];
  paymentGateway: {
    provider: string;
    configured: boolean;
    mode: string;
    webhookConfigured: boolean;
    keyIdPublic: string | null;
    message: string;
  };
  hasGoogleMapsKey: boolean;
}

const FALLBACK_SETTINGS: HotelSettings = {
  id: 1,
  hotel_name: 'New Bombay Heritage Group Of HouseBoats',
  tagline: 'Floating heritage cedarwood houseboats at Ghat No. 9, Dal Lake, Srinagar',
  hero_headline: 'Experience Kashmir, Beyond the Ordinary.',
  hero_subheadline: 'Traditional Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake—paired with warm hospitality, 24-hour deck seating, and peaceful mountain horizons.',
  hero_media_url: '/media/mmt-facade-3.jpg',
  hero_is_placeholder: 0,
  location_label: 'Ghat No. 9, Dal Lake, Srinagar, Kashmir',
  address: 'Ghat No. 9, Boulevard Road, Opposite New Park Hotel, Dal Lake, Srinagar, Jammu & Kashmir 190001',
  city: 'Srinagar',
  region: 'Jammu & Kashmir',
  country: 'India',
  latitude: 34.0837,
  longitude: 74.8367,
  phone: '+91 94190 63612',
  email: 'book@youngbombayhouseboats.com',
  whatsapp: '+919796111914',
  check_in_time: '12:00',
  check_out_time: '12:00',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  tax_percent_bps: 1200,
  service_fee_paise: 0,
  deposit_percent_bps: 10000,
  hold_duration_minutes: 15,
  weekend_days: '5,6',
  weekend_surcharge_bps: 1000,
  instagram_url: 'https://instagram.com',
  facebook_url: 'https://facebook.com',
  footer_note: 'A heritage Kashmiri cedarwood houseboat sanctuary moored at Ghat No. 9 on Boulevard Road, Dal Lake, Srinagar—featuring 24-hour dining, sun deck lounge, and private Shikara access.',
  airport_transfer_info: 'Located 14 km from Srinagar International Airport (SXR), 15 km from Srinagar Railway Station, and 2 km from TRC Bus Station. Paid airport transfers (private taxi / luxury car) and paid parking are available on request.',
  directions_summary: 'Situated at Ghat No. 9 on Boulevard Road, Dal Lake (5 minutes walk to Dal Lake edge). Private Shikara boat crossing and luggage assistance bring guests straight to the carved wooden verandah.',
  is_demo_notice_visible: 0,
  updated_at: '',
};

interface SiteContextValue {
  data: PublicBootstrapData | null;
  settings: HotelSettings;
  loading: boolean;
  error: string | null;
  refreshSite: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue>({
  data: null,
  settings: FALLBACK_SETTINGS,
  loading: true,
  error: null,
  refreshSite: async () => {},
});

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<PublicBootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSite = useCallback(async () => {
    try {
      const payload = await apiFetch<PublicBootstrapData>('/api/public/bootstrap');
      setData(payload);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load hotel information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSite();
  }, [refreshSite]);

  return (
    <SiteContext.Provider value={{ data, settings: data?.settings ?? FALLBACK_SETTINGS, loading, error, refreshSite }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  return useContext(SiteContext);
}
