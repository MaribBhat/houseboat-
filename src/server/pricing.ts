import type {
  AddOn,
  DailyRateRule,
  HotelSettings,
  NightlyRateBreakdown,
  PriceCalculationResult,
  Promotion,
  RatePlan,
  RoomCategory,
} from '../shared/types.ts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns today's YYYY-MM-DD in Asia/Kolkata (or configured timezone) without UTC drift.
 */
export function getHotelTodayISO(timeZone = 'Asia/Kolkata', now = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now); // en-CA yields YYYY-MM-DD
}

/**
 * Pure calendar arithmetic on YYYY-MM-DD strings (no local/UTC timezone shift bugs).
 */
export function parseISODate(dateStr: string): { year: number; month: number; day: number } {
  if (!ISO_DATE_RE.test(dateStr)) {
    throw new Error(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    throw new Error(`Invalid calendar date "${dateStr}".`);
  }
  return { year: y, month: m, day: d };
}

export function addDaysISO(dateStr: string, days: number): string {
  const { year, month, day } = parseISODate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayOfWeekISO(dateStr: string): number {
  const { year, month, day } = parseISODate(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Sun..6=Sat
}

/**
 * Check-in is inclusive, check-out is exclusive.
 */
export function enumerateStayNights(checkIn: string, checkOut: string): string[] {
  parseISODate(checkIn);
  parseISODate(checkOut);
  if (checkOut <= checkIn) {
    throw new Error('Check-out date must be after check-in date.');
  }
  const nights: string[] = [];
  let cursor = checkIn;
  let guard = 0;
  while (cursor < checkOut) {
    nights.push(cursor);
    cursor = addDaysISO(cursor, 1);
    guard += 1;
    if (guard > 90) {
      throw new Error('Online reservations support stays up to 90 nights. Please contact reception for longer stays.');
    }
  }
  return nights;
}

export function validateStayDates(checkIn: string, checkOut: string, hotelToday: string): string[] {
  parseISODate(checkIn);
  parseISODate(checkOut);
  if (checkIn < hotelToday) {
    throw new Error(`Check-in date (${checkIn}) cannot precede today (${hotelToday}).`);
  }
  if (checkOut <= checkIn) {
    throw new Error('Check-out date must be at least one night after check-in.');
  }
  return enumerateStayNights(checkIn, checkOut);
}

export function validateOccupancy(
  category: Pick<RoomCategory, 'name' | 'max_adults' | 'max_children' | 'max_guests'>,
  roomsCount: number,
  adults: number,
  children: number
): void {
  if (!Number.isInteger(roomsCount) || roomsCount < 1 || roomsCount > 20) {
    throw new Error('Number of rooms must be between 1 and 20.');
  }
  if (!Number.isInteger(adults) || adults < 1) {
    throw new Error('At least 1 adult is required.');
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new Error('Children count cannot be negative.');
  }
  if (adults < roomsCount) {
    throw new Error('At least 1 adult is required per requested room.');
  }
  const maxAdultsTotal = category.max_adults * roomsCount;
  const maxChildrenTotal = category.max_children * roomsCount;
  const maxGuestsTotal = category.max_guests * roomsCount;
  if (adults > maxAdultsTotal) {
    throw new Error(`${category.name} accommodates up to ${maxAdultsTotal} adults across ${roomsCount} room(s).`);
  }
  if (children > maxChildrenTotal) {
    throw new Error(`${category.name} accommodates up to ${maxChildrenTotal} children across ${roomsCount} room(s).`);
  }
  if (adults + children > maxGuestsTotal) {
    throw new Error(`${category.name} accommodates up to ${maxGuestsTotal} total guests across ${roomsCount} room(s).`);
  }
}

export interface PromoValidationResult {
  valid: boolean;
  reason?: string;
  discountPaise: number;
  promotion?: Promotion;
}

export function evaluatePromotion(params: {
  promo: Promotion | null;
  roomCategoryId: number;
  ratePlanId: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  hotelToday: string;
  roomSubtotalPaise: number;
}): PromoValidationResult {
  const { promo, roomCategoryId, ratePlanId, checkIn, checkOut, nights, hotelToday, roomSubtotalPaise } = params;
  if (!promo) {
    return { valid: false, reason: 'Promotional code not found.', discountPaise: 0 };
  }
  if (!promo.is_active) {
    return { valid: false, reason: 'This promotional code is currently inactive.', discountPaise: 0 };
  }
  if (promo.booking_window_start && hotelToday < promo.booking_window_start) {
    return { valid: false, reason: 'This offer is not yet open for booking.', discountPaise: 0 };
  }
  if (promo.booking_window_end && hotelToday > promo.booking_window_end) {
    return { valid: false, reason: 'This promotional code has expired.', discountPaise: 0 };
  }
  if (promo.stay_window_start && checkIn < promo.stay_window_start) {
    return { valid: false, reason: `This offer applies to stays beginning on or after ${promo.stay_window_start}.`, discountPaise: 0 };
  }
  if (promo.stay_window_end && checkOut > addDaysISO(promo.stay_window_end, 1)) {
    return { valid: false, reason: `This offer applies to stays ending by ${promo.stay_window_end}.`, discountPaise: 0 };
  }
  if (nights < promo.min_nights) {
    return { valid: false, reason: `Minimum stay of ${promo.min_nights} nights is required for code ${promo.code}.`, discountPaise: 0 };
  }
  if (promo.usage_limit !== null && promo.usage_count >= promo.usage_limit) {
    return { valid: false, reason: 'This promotional code has reached its usage limit.', discountPaise: 0 };
  }
  if (promo.eligible_room_category_ids.length > 0 && !promo.eligible_room_category_ids.includes(roomCategoryId)) {
    return { valid: false, reason: 'This promotional code does not apply to the selected room category.', discountPaise: 0 };
  }
  if (promo.eligible_rate_plan_ids.length > 0 && !promo.eligible_rate_plan_ids.includes(ratePlanId)) {
    return { valid: false, reason: 'This promotional code does not apply to the selected rate plan.', discountPaise: 0 };
  }

  let discountPaise = 0;
  if (promo.discount_type === 'percent_bps') {
    discountPaise = Math.round((roomSubtotalPaise * promo.discount_value) / 10000);
  } else {
    discountPaise = Math.min(roomSubtotalPaise, Math.max(0, promo.discount_value));
  }
  discountPaise = Math.min(roomSubtotalPaise, Math.max(0, discountPaise));

  return {
    valid: true,
    discountPaise,
    promotion: promo,
  };
}

export interface CalculateStayPriceInput {
  settings: Pick<
    HotelSettings,
    'currency' | 'timezone' | 'tax_percent_bps' | 'service_fee_paise' | 'deposit_percent_bps' | 'weekend_days' | 'weekend_surcharge_bps'
  >;
  category: RoomCategory;
  ratePlan: RatePlan;
  rateRules: DailyRateRule[];
  checkIn: string;
  checkOut: string;
  roomsCount: number;
  adults: number;
  children: number;
  selectedAddons: Array<{ addon: AddOn; quantity: number }>;
  promotion?: Promotion | null;
  hotelToday?: string;
}

/**
 * Pure integer-paise server-side pricing engine.
 */
export function calculateStayPrice(input: CalculateStayPriceInput): PriceCalculationResult {
  const {
    settings,
    category,
    ratePlan,
    rateRules,
    checkIn,
    checkOut,
    roomsCount,
    adults,
    children,
    selectedAddons,
    promotion,
  } = input;

  if (category.base_rate_paise <= 0) {
    throw new Error(`Pricing has not yet been configured for ${category.name}. Please contact the hotel directly.`);
  }

  const hotelToday = input.hotelToday ?? getHotelTodayISO(settings.timezone || 'Asia/Kolkata');
  const nightsList = validateStayDates(checkIn, checkOut, hotelToday);
  validateOccupancy(category, roomsCount, adults, children);

  const weekendSet = new Set(
    (settings.weekend_days || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number)
  );

  // Compute extra adult and child charges across requested rooms
  const includedAdults = category.base_occupancy * roomsCount;
  const extraAdults = Math.max(0, adults - includedAdults);
  const extraGuestNightlyTotal = extraAdults * category.extra_adult_paise + children * category.child_charge_paise;

  const nightlyBreakdown: NightlyRateBreakdown[] = [];
  let roomSubtotalPaise = 0;

  for (const date of nightsList) {
    const base = category.base_rate_paise;
    let applied = base;
    let ruleLabel = 'Standard Base Rate';

    // Match active date-specific override or seasonal rule by highest priority
    const matchingRules = rateRules
      .filter((r) => r.is_active && r.room_category_id === category.id && date >= r.start_date && date <= r.end_date)
      .sort((a, b) => {
        const typeRank = (t: string) => (t === 'date_override' ? 3 : t === 'seasonal' ? 2 : 1);
        if (typeRank(b.rule_type) !== typeRank(a.rule_type)) {
          return typeRank(b.rule_type) - typeRank(a.rule_type);
        }
        return b.priority - a.priority;
      });

    if (matchingRules.length > 0) {
      const rule = matchingRules[0];
      if (rule.rate_paise !== null && rule.rate_paise > 0) {
        applied = rule.rate_paise;
        ruleLabel = rule.name;
      } else if (rule.adjustment_bps !== null) {
        applied = Math.max(0, Math.round((base * (10000 + rule.adjustment_bps)) / 10000));
        ruleLabel = rule.name;
      }
    } else {
      const dow = getDayOfWeekISO(date);
      if (weekendSet.has(dow) && settings.weekend_surcharge_bps !== 0) {
        applied = Math.round((base * (10000 + settings.weekend_surcharge_bps)) / 10000);
        ruleLabel = 'Weekend Rate';
      }
    }

    // Apply rate plan multiplier + delta per room per night
    const planMultiplied = Math.round((applied * (ratePlan.price_multiplier_bps || 10000)) / 10000);
    const planRoomRate = Math.max(0, planMultiplied + ratePlan.price_delta_paise);
    const ratePlanDeltaPaise = (planRoomRate - applied) * roomsCount;
    const nightTotalPaise = planRoomRate * roomsCount + extraGuestNightlyTotal;

    roomSubtotalPaise += nightTotalPaise;
    nightlyBreakdown.push({
      date,
      base_rate_paise: base,
      applied_rate_paise: applied,
      rule_label: ruleLabel,
      rate_plan_delta_paise: ratePlanDeltaPaise,
      extra_guest_paise: extraGuestNightlyTotal,
      night_total_paise: nightTotalPaise,
    });
  }

  // Add-ons calculation
  let addonsSubtotalPaise = 0;
  const totalGuests = adults + children;
  for (const item of selectedAddons) {
    if (!item.addon.is_active || item.quantity <= 0) continue;
    let unitTotal = item.addon.price_paise * item.quantity;
    if (item.addon.pricing_mode === 'per_night') {
      unitTotal = item.addon.price_paise * item.quantity * nightsList.length;
    } else if (item.addon.pricing_mode === 'per_guest') {
      unitTotal = item.addon.price_paise * item.quantity * totalGuests;
    }
    addonsSubtotalPaise += unitTotal;
  }

  // Promotion evaluation
  let discountPaise = 0;
  let appliedPromoCode: string | null = null;
  let appliedPromoTitle: string | null = null;
  if (promotion) {
    const promoRes = evaluatePromotion({
      promo: promotion,
      roomCategoryId: category.id,
      ratePlanId: ratePlan.id,
      checkIn,
      checkOut,
      nights: nightsList.length,
      hotelToday,
      roomSubtotalPaise,
    });
    if (!promoRes.valid) {
      throw new Error(promoRes.reason || 'Invalid promotional code.');
    }
    discountPaise = promoRes.discountPaise;
    appliedPromoCode = promotion.code;
    appliedPromoTitle = promotion.title;
  }

  const taxableAmountPaise = Math.max(0, roomSubtotalPaise - discountPaise + addonsSubtotalPaise);
  const taxPaise = Math.round((taxableAmountPaise * settings.tax_percent_bps) / 10000);
  const serviceFeePaise = Math.max(0, settings.service_fee_paise || 0);
  const grandTotalPaise = taxableAmountPaise + taxPaise + serviceFeePaise;

  const depositBps = Math.min(10000, Math.max(0, settings.deposit_percent_bps ?? 10000));
  const depositDuePaise = Math.round((grandTotalPaise * depositBps) / 10000);
  const remainingDuePaise = Math.max(0, grandTotalPaise - depositDuePaise);

  return {
    nights: nightsList.length,
    check_in: checkIn,
    check_out: checkOut,
    rooms_requested: roomsCount,
    adults,
    children,
    nightly_breakdown: nightlyBreakdown,
    room_subtotal_paise: roomSubtotalPaise,
    addons_subtotal_paise: addonsSubtotalPaise,
    discount_paise: discountPaise,
    applied_promo_code: appliedPromoCode,
    applied_promo_title: appliedPromoTitle,
    taxable_amount_paise: taxableAmountPaise,
    tax_percent_bps: settings.tax_percent_bps,
    tax_paise: taxPaise,
    service_fee_paise: serviceFeePaise,
    grand_total_paise: grandTotalPaise,
    deposit_percent_bps: depositBps,
    deposit_due_paise: depositDuePaise,
    remaining_due_paise: remainingDuePaise,
    currency: settings.currency || 'INR',
  };
}
