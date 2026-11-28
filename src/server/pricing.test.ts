import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  calculateStayPrice,
  enumerateStayNights,
  evaluatePromotion,
  validateOccupancy,
  validateStayDates,
} from './pricing';
import type { AddOn, DailyRateRule, HotelSettings, Promotion, RatePlan, RoomCategory } from '../shared/types';

const baseSettings: Pick<
  HotelSettings,
  'currency' | 'timezone' | 'tax_percent_bps' | 'service_fee_paise' | 'deposit_percent_bps' | 'weekend_days' | 'weekend_surcharge_bps'
> = {
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  tax_percent_bps: 1200, // 12%
  service_fee_paise: 0,
  deposit_percent_bps: 3000, // 30%
  weekend_days: '5,6', // Fri, Sat
  weekend_surcharge_bps: 1000, // +10%
};

const sampleCategory: RoomCategory = {
  id: 1,
  slug: 'courtyard-deluxe',
  name: 'Courtyard Deluxe',
  short_description: 'Sample',
  description: 'Sample',
  category_type: 'Deluxe',
  max_adults: 3,
  max_children: 1,
  max_guests: 4,
  base_occupancy: 2,
  bed_configuration: 'King',
  size_sqm: 32,
  bathroom_info: '',
  view_label: '',
  base_rate_paise: 800000, // INR 8,000
  extra_adult_paise: 150000, // INR 1,500
  child_charge_paise: 75000, // INR 750
  main_image_url: '/media/room-deluxe.jpg',
  gallery_urls: [],
  amenities: [],
  policies: '',
  status: 'active',
  is_demo: 1,
  created_at: '',
  updated_at: '',
};

const roomOnlyPlan: RatePlan = {
  id: 1,
  code: 'RO',
  name: 'Room Only',
  description: '',
  meal_inclusion: 'Room Only',
  price_delta_paise: 0,
  price_multiplier_bps: 10000,
  cancellation_policy: '',
  payment_terms: '',
  is_active: 1,
  is_demo: 1,
};

const breakfastPlan: RatePlan = {
  ...roomOnlyPlan,
  id: 2,
  code: 'BB',
  name: 'Breakfast Included',
  price_delta_paise: 100000, // +INR 1,000/night
};

test('inclusive check-in and exclusive check-out night enumeration works across month boundaries', () => {
  const nights = enumerateStayNights('2027-01-30', '2027-02-02');
  assert.deepEqual(nights, ['2027-01-30', '2027-01-31', '2027-02-01']);
  assert.equal(addDaysISO('2027-02-28', 1), '2027-03-01');
});

test('invalid dates (check-in before today, checkout <= check-in) are rejected', () => {
  assert.throws(() => validateStayDates('2026-11-20', '2026-11-22', '2026-11-21'), /cannot precede today/i);
  assert.throws(() => validateStayDates('2026-11-22', '2026-11-22', '2026-11-21'), /at least one night/i);
  assert.throws(() => validateStayDates('2026-11-25', '2026-11-22', '2026-11-21'), /at least one night/i);
});

test('occupancy validation enforces adults, children, and total guest caps', () => {
  assert.doesNotThrow(() => validateOccupancy(sampleCategory, 1, 2, 1));
  assert.throws(() => validateOccupancy(sampleCategory, 1, 4, 0), /up to 3 adults/i);
  assert.throws(() => validateOccupancy(sampleCategory, 1, 2, 2), /up to 1 children/i);
  assert.throws(() => validateOccupancy(sampleCategory, 2, 1, 0), /At least 1 adult is required per requested room/i);
});

test('multi-night pricing applies weekend surcharge, seasonal override, extra adult, add-ons, tax, and deposit in integer paise', () => {
  // 2027-04-08 Thu (base), 2027-04-09 Fri (weekend +10%), 2027-04-10 Sat (seasonal override 10,000)
  const rules: DailyRateRule[] = [
    {
      id: 10,
      room_category_id: 1,
      rule_type: 'seasonal',
      name: 'Tulip Peak Season',
      start_date: '2027-04-10',
      end_date: '2027-04-12',
      rate_paise: 1000000,
      adjustment_bps: null,
      priority: 20,
      is_active: 1,
    },
  ];
  const addon: AddOn = {
    id: 1,
    code: 'TRANSFER',
    name: 'Airport Transfer',
    description: '',
    price_paise: 200000,
    pricing_mode: 'per_stay',
    is_active: 1,
    is_demo: 1,
  };

  const result = calculateStayPrice({
    settings: baseSettings,
    category: sampleCategory,
    ratePlan: breakfastPlan,
    rateRules: rules,
    checkIn: '2027-04-08',
    checkOut: '2027-04-11',
    roomsCount: 1,
    adults: 3, // 1 extra adult = +150,000/night
    children: 0,
    selectedAddons: [{ addon, quantity: 1 }],
    hotelToday: '2027-01-01',
  });

  assert.equal(result.nights, 3);
  // Night 1 (Thu): 800,000 + 100,000 (BB) + 150,000 (extra adult) = 1,050,000
  // Night 2 (Fri weekend +10%): 880,000 + 100,000 + 150,000 = 1,130,000
  // Night 3 (Sat seasonal): 1,000,000 + 100,000 + 150,000 = 1,250,000
  assert.equal(result.room_subtotal_paise, 3430000);
  assert.equal(result.addons_subtotal_paise, 200000);
  assert.equal(result.taxable_amount_paise, 3630000);
  assert.equal(result.tax_paise, 435600); // 12% of 3,630,000
  assert.equal(result.grand_total_paise, 4065600);
  assert.equal(result.deposit_due_paise, 1219680); // 30%
  assert.equal(result.remaining_due_paise, 4065600 - 1219680);
});

test('promo validation accepts valid code and rejects expired or short-stay codes', () => {
  const validPromo: Promotion = {
    id: 1,
    code: 'STAY3',
    title: 'Stay 3 Nights',
    offer_type: 'Longer-Stay',
    description: '',
    image_url: '',
    discount_type: 'percent_bps',
    discount_value: 1500, // 15%
    min_nights: 3,
    booking_window_start: '2026-01-01',
    booking_window_end: '2028-01-01',
    stay_window_start: null,
    stay_window_end: null,
    eligible_room_category_ids: [1],
    eligible_rate_plan_ids: [],
    usage_limit: 10,
    usage_count: 2,
    terms: '',
    is_public: 1,
    is_active: 1,
    is_demo: 1,
  };

  const ok = evaluatePromotion({
    promo: validPromo,
    roomCategoryId: 1,
    ratePlanId: 1,
    checkIn: '2027-05-01',
    checkOut: '2027-05-04',
    nights: 3,
    hotelToday: '2027-04-01',
    roomSubtotalPaise: 2400000,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.discountPaise, 360000);

  const tooShort = evaluatePromotion({
    promo: validPromo,
    roomCategoryId: 1,
    ratePlanId: 1,
    checkIn: '2027-05-01',
    checkOut: '2027-05-03',
    nights: 2,
    hotelToday: '2027-04-01',
    roomSubtotalPaise: 1600000,
  });
  assert.equal(tooShort.valid, false);
  assert.match(tooShort.reason || '', /Minimum stay of 3 nights/i);

  const expired = evaluatePromotion({
    promo: { ...validPromo, booking_window_end: '2026-06-01' },
    roomCategoryId: 1,
    ratePlanId: 1,
    checkIn: '2027-05-01',
    checkOut: '2027-05-04',
    nights: 3,
    hotelToday: '2027-04-01',
    roomSubtotalPaise: 2400000,
  });
  assert.equal(expired.valid, false);
  assert.match(expired.reason || '', /expired/i);
});
