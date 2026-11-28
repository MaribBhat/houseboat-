// Shared full data contract for Kashmir Hotel public site, reservation engine, and PMS admin.

export type StaffRole = 'OWNER' | 'MANAGER' | 'RECEPTIONIST' | 'CONTENT_MANAGER';

export type BookingStatus =
  | 'draft'
  | 'pending_payment'
  | 'payment_processing'
  | 'confirmed'
  | 'partially_paid'
  | 'payment_failed'
  | 'cancellation_requested'
  | 'cancelled'
  | 'refund_pending'
  | 'partially_refunded'
  | 'refunded'
  | 'completed'
  | 'no_show';

export type HoldStatus = 'active' | 'expired' | 'converted' | 'cancelled' | 'failed';

export type PaymentStatus =
  | 'unpaid'
  | 'order_created'
  | 'authorized'
  | 'captured'
  | 'partially_paid'
  | 'failed'
  | 'refund_pending'
  | 'partially_refunded'
  | 'refunded';

export type Permission =
  | 'dashboard:read'
  | 'reservations:read'
  | 'reservations:write'
  | 'reservations:refund'
  | 'rooms:read'
  | 'rooms:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'pricing:read'
  | 'pricing:write'
  | 'guests:read'
  | 'guests:write'
  | 'offers:read'
  | 'offers:write'
  | 'cms:read'
  | 'cms:write'
  | 'media:read'
  | 'media:write'
  | 'reports:read'
  | 'staff:read'
  | 'staff:write'
  | 'settings:write'
  | 'audit:read';

export const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  OWNER: [
    'dashboard:read',
    'reservations:read',
    'reservations:write',
    'reservations:refund',
    'rooms:read',
    'rooms:write',
    'inventory:read',
    'inventory:write',
    'pricing:read',
    'pricing:write',
    'guests:read',
    'guests:write',
    'offers:read',
    'offers:write',
    'cms:read',
    'cms:write',
    'media:read',
    'media:write',
    'reports:read',
    'staff:read',
    'staff:write',
    'settings:write',
    'audit:read',
  ],
  MANAGER: [
    'dashboard:read',
    'reservations:read',
    'reservations:write',
    'reservations:refund',
    'rooms:read',
    'rooms:write',
    'inventory:read',
    'inventory:write',
    'pricing:read',
    'pricing:write',
    'guests:read',
    'guests:write',
    'offers:read',
    'offers:write',
    'cms:read',
    'media:read',
    'reports:read',
    'audit:read',
  ],
  RECEPTIONIST: [
    'dashboard:read',
    'reservations:read',
    'reservations:write',
    'rooms:read',
    'inventory:read',
    'guests:read',
    'guests:write',
  ],
  CONTENT_MANAGER: [
    'dashboard:read',
    'rooms:read',
    'offers:read',
    'offers:write',
    'cms:read',
    'cms:write',
    'media:read',
    'media:write',
  ],
};

export const PERMITTED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  draft: ['pending_payment', 'cancelled'],
  pending_payment: ['payment_processing', 'confirmed', 'partially_paid', 'payment_failed', 'cancelled'],
  payment_processing: ['confirmed', 'partially_paid', 'payment_failed', 'cancelled'],
  confirmed: ['cancellation_requested', 'cancelled', 'completed', 'no_show', 'refund_pending'],
  partially_paid: ['confirmed', 'cancellation_requested', 'cancelled', 'completed', 'no_show', 'refund_pending'],
  payment_failed: ['pending_payment', 'cancelled'],
  cancellation_requested: ['cancelled', 'confirmed', 'refund_pending'],
  cancelled: ['refund_pending', 'partially_refunded', 'refunded'],
  refund_pending: ['partially_refunded', 'refunded', 'cancelled'],
  partially_refunded: ['refunded'],
  refunded: [],
  completed: ['refund_pending'],
  no_show: ['cancelled', 'refund_pending'],
};

export function canTransitionBookingStatus(from: BookingStatus, to: BookingStatus): boolean {
  if (from === to) return true;
  return PERMITTED_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}

export function hasPermission(role: StaffRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export interface HotelSettings {
  id: number;
  hotel_name: string;
  tagline: string;
  hero_headline: string;
  hero_subheadline: string;
  hero_media_url: string;
  hero_is_placeholder: number;
  location_label: string;
  address: string;
  city: string;
  region: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  email: string;
  whatsapp: string;
  check_in_time: string;
  check_out_time: string;
  currency: string;
  timezone: string;
  tax_percent_bps: number; // basis points: 1200 = 12.00%
  service_fee_paise: number;
  deposit_percent_bps: number; // 10000 = 100%, 3000 = 30%
  hold_duration_minutes: number;
  weekend_days: string; // e.g. "5,6" (Fri, Sat)
  weekend_surcharge_bps: number;
  instagram_url: string;
  facebook_url: string;
  footer_note: string;
  airport_transfer_info: string;
  directions_summary: string;
  is_demo_notice_visible: number;
  updated_at: string;
}

export interface HotelLocation {
  id: number;
  name: string;
  category: string;
  distance_label: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  verified: number;
  is_demo: number;
}

export interface RoomCategory {
  id: number;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  category_type: string;
  max_adults: number;
  max_children: number;
  max_guests: number;
  base_occupancy: number;
  bed_configuration: string;
  size_sqm: number;
  bathroom_info: string;
  view_label: string;
  base_rate_paise: number; // integer paise (INR * 100); 0 if not yet configured
  extra_adult_paise: number;
  child_charge_paise: number;
  main_image_url: string;
  gallery_urls: string[];
  amenities: string[];
  policies: string;
  status: 'active' | 'draft' | 'archived';
  is_demo: number;
  physical_room_count?: number;
  created_at: string;
  updated_at: string;
}

export interface PhysicalRoom {
  id: number;
  room_category_id: number;
  room_number: string;
  floor: string;
  status: 'active' | 'maintenance' | 'inactive';
  notes: string;
}

export interface RatePlan {
  id: number;
  code: string;
  name: string;
  description: string;
  meal_inclusion: string;
  price_delta_paise: number; // per room per night
  price_multiplier_bps: number; // 10000 = 1.0x
  cancellation_policy: string;
  payment_terms: string;
  is_active: number;
  is_demo: number;
}

export interface DailyRateRule {
  id: number;
  room_category_id: number;
  rule_type: 'date_override' | 'seasonal' | 'weekend';
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD inclusive
  rate_paise: number | null;
  adjustment_bps: number | null; // e.g. +1500 = +15%
  priority: number;
  is_active: number;
}

export interface DailyInventoryRecord {
  id: number;
  room_category_id: number;
  date: string; // YYYY-MM-DD
  total_capacity: number;
  confirmed_count: number;
  held_count: number;
  blocked_count: number;
  maintenance_count: number;
  available_count: number;
}

export interface AddOn {
  id: number;
  code: string;
  name: string;
  description: string;
  price_paise: number;
  pricing_mode: 'per_stay' | 'per_night' | 'per_guest';
  is_active: number;
  is_demo: number;
}

export interface Promotion {
  id: number;
  code: string;
  title: string;
  offer_type: string;
  description: string;
  image_url: string;
  discount_type: 'percent_bps' | 'fixed_paise';
  discount_value: number;
  min_nights: number;
  booking_window_start: string | null;
  booking_window_end: string | null;
  stay_window_start: string | null;
  stay_window_end: string | null;
  eligible_room_category_ids: number[];
  eligible_rate_plan_ids: number[];
  usage_limit: number | null;
  usage_count: number;
  terms: string;
  is_public: number;
  is_active: number;
  is_demo: number;
}

export interface DiningMenuItem {
  id: number;
  category: string;
  name: string;
  description: string;
  dietary_tags: string[];
  price_paise: number | null;
  meal_period: string;
  is_available: number;
  is_demo: number;
}

export interface ExperienceItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  summary: string;
  description: string;
  duration: string;
  location: string;
  inclusions: string[];
  exclusions: string[];
  availability_note: string;
  advance_booking_required: number;
  image_url: string;
  status: 'published' | 'draft';
  is_demo: number;
}

export interface MediaAsset {
  id: number;
  filename: string;
  url: string;
  alt_text: string;
  category: string;
  focal_point: string;
  is_placeholder: number;
  status: 'published' | 'draft';
  created_at: string;
}

export interface WebsitePageRecord {
  id: number;
  slug: string;
  title: string;
  seo_title: string;
  seo_description: string;
  draft_json: string;
  published_json: string;
  status: 'draft' | 'published';
  updated_at: string;
}

export interface TestimonialItem {
  id: number;
  guest_name: string;
  origin: string;
  stay_context: string;
  quote: string;
  is_verified: number;
  is_published: number;
  is_demo: number;
}

export interface FaqItem {
  id: number;
  category: string;
  question: string;
  answer: string;
  sort_order: number;
  is_published: number;
  is_demo: number;
}

export interface NightlyRateBreakdown {
  date: string;
  base_rate_paise: number;
  applied_rate_paise: number;
  rule_label: string;
  rate_plan_delta_paise: number;
  extra_guest_paise: number;
  night_total_paise: number;
}

export interface PriceCalculationResult {
  nights: number;
  check_in: string;
  check_out: string;
  rooms_requested: number;
  adults: number;
  children: number;
  nightly_breakdown: NightlyRateBreakdown[];
  room_subtotal_paise: number;
  addons_subtotal_paise: number;
  discount_paise: number;
  applied_promo_code: string | null;
  applied_promo_title: string | null;
  taxable_amount_paise: number;
  tax_percent_bps: number;
  tax_paise: number;
  service_fee_paise: number;
  grand_total_paise: number;
  deposit_percent_bps: number;
  deposit_due_paise: number;
  remaining_due_paise: number;
  currency: string;
}

export interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  is_active: number;
  created_at: string;
  last_login_at: string | null;
}

export interface BookingRecord {
  id: number;
  booking_reference: string;
  hold_id: string | null;
  guest_id: number;
  room_category_id: number;
  rate_plan_id: number;
  check_in: string;
  check_out: string;
  nights: number;
  rooms_count: number;
  adults: number;
  children: number;
  status: BookingStatus;
  payment_status: PaymentStatus;
  channel: string;
  currency: string;
  room_subtotal_paise: number;
  addons_subtotal_paise: number;
  discount_paise: number;
  tax_paise: number;
  service_fee_paise: number;
  grand_total_paise: number;
  deposit_due_paise: number;
  amount_paid_paise: number;
  promo_code: string | null;
  price_snapshot_json: string;
  addons_json: string;
  special_requests_json: string;
  gst_company_name: string | null;
  gst_number: string | null;
  cancellation_policy_snapshot: string;
  staff_notes: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  guest_country?: string;
  room_category_name?: string;
  rate_plan_name?: string;
}

export type StoryCategory =
  | 'Guest Diaries'
  | 'Discover Dal Lake'
  | 'Life on the Houseboat'
  | 'Behind the Experience'
  | 'Creator Visits';

export interface CreatorStory {
  id: number;
  title: string;
  category: StoryCategory;
  media_url: string;
  media_type: 'photo' | 'video';
  creator_name: string;
  caption: string;
  social_platform: 'Instagram' | 'YouTube' | 'Facebook' | 'TikTok';
  post_url: string;
  publication_date: string;
  consent_status: 'approved' | 'pending' | 'revoked';
  is_featured: number;
  is_published: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SocialContentPlan {
  id: number;
  title: string;
  caption: string;
  platform: 'Instagram' | 'Facebook' | 'YouTube';
  intended_date: string;
  media_url: string;
  category: string;
  status: 'planned' | 'in_progress' | 'ready' | 'published';
  published_url: string;
  notes: string;
  created_at: string;
}

export interface ChannelConnection {
  id: number;
  channel_name: 'booking_com' | 'airbnb' | 'agoda' | 'manual';
  display_name: string;
  is_active: number;
  ical_export_token: string;
  ical_import_url: string;
  last_sync_at: string | null;
  sync_status: 'synced' | 'pending' | 'error' | 'disabled';
  notes: string;
  updated_at: string;
}

export interface AnalyticsSummary {
  totalVisits: number;
  totalRoomViews: number;
  totalBookingClicks: number;
  totalSubmissions: number;
  totalWhatsAppClicks: number;
  conversionRate: number;
  topRooms: Array<{ id: number; name: string; views: number }>;
  recentEvents: Array<{ event_type: string; page_path: string; created_at: string }>;
}
