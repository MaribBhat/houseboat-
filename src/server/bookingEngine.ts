import crypto from 'crypto';
import type Database from 'better-sqlite3';
import {
  canTransitionBookingStatus,
  type AddOn,
  type BookingRecord,
  type BookingStatus,
  type DailyInventoryRecord,
  type DailyRateRule,
  type HotelSettings,
  type PriceCalculationResult,
  type Promotion,
  type RatePlan,
  type RoomCategory,
} from '../shared/types.ts';
import {
  calculateStayPrice,
  enumerateStayNights,
  getHotelTodayISO,
  validateOccupancy,
  validateStayDates,
} from './pricing.ts';

export class BookingError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = 'BOOKING_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function hydrateRoomCategory(row: any): RoomCategory {
  return {
    ...row,
    gallery_urls: safeJsonArray(row.gallery_urls_json),
    amenities: safeJsonArray(row.amenities_json),
  };
}

export function hydratePromotion(row: any): Promotion {
  return {
    ...row,
    eligible_room_category_ids: safeJsonArray(row.eligible_room_category_ids_json),
    eligible_rate_plan_ids: safeJsonArray(row.eligible_rate_plan_ids_json),
  };
}

function safeJsonArray(val: unknown): any[] {
  if (Array.isArray(val)) return val;
  if (typeof val !== 'string') return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSettings(db: Database.Database): HotelSettings {
  return db.prepare('SELECT * FROM hotel_settings WHERE id = 1').get() as HotelSettings;
}

export function getPhysicalCapacityForCategory(db: Database.Database, roomCategoryId: number): {
  totalPhysical: number;
  maintenancePhysical: number;
} {
  const row = db
    .prepare(
      `SELECT
         COUNT(*) as total_all,
         SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) as maint_count,
         SUM(CASE WHEN status != 'inactive' THEN 1 ELSE 0 END) as sellable_pool
       FROM physical_rooms
       WHERE room_category_id = ?`
    )
    .get(roomCategoryId) as { total_all: number; maint_count: number | null; sellable_pool: number | null };

  return {
    totalPhysical: row.sellable_pool ?? 0,
    maintenancePhysical: row.maint_count ?? 0,
  };
}

/**
 * Ensures a daily_inventory row exists for (roomCategoryId, date) reflecting current physical rooms.
 */
export function ensureDailyInventoryRow(
  db: Database.Database,
  roomCategoryId: number,
  date: string
): DailyInventoryRecord {
  const existing = db
    .prepare('SELECT * FROM daily_inventory WHERE room_category_id = ? AND date = ?')
    .get(roomCategoryId, date) as any;

  if (existing) {
    const available = Math.max(
      0,
      existing.total_capacity -
        existing.confirmed_count -
        existing.held_count -
        existing.blocked_count -
        existing.maintenance_count
    );
    return { ...existing, available_count: available };
  }

  const { totalPhysical, maintenancePhysical } = getPhysicalCapacityForCategory(db, roomCategoryId);
  db.prepare(
    `INSERT INTO daily_inventory (room_category_id, date, total_capacity, confirmed_count, held_count, blocked_count, maintenance_count)
     VALUES (?, ?, ?, 0, 0, 0, ?)`
  ).run(roomCategoryId, date, totalPhysical, maintenancePhysical);

  const created = db
    .prepare('SELECT * FROM daily_inventory WHERE room_category_id = ? AND date = ?')
    .get(roomCategoryId, date) as any;
  const available = Math.max(
    0,
    created.total_capacity -
      created.confirmed_count -
      created.held_count -
      created.blocked_count -
      created.maintenance_count
  );
  return { ...created, available_count: available };
}

/**
 * Releases expired temporary holds safely inside an atomic transaction.
 */
export function releaseExpiredHolds(db: Database.Database, nowISO = new Date().toISOString()): number {
  const run = db.transaction(() => {
    const expired = db
      .prepare(`SELECT * FROM inventory_holds WHERE status = 'active' AND expires_at <= ?`)
      .all(nowISO) as any[];

    if (expired.length === 0) return 0;

    for (const hold of expired) {
      const nights = enumerateStayNights(hold.check_in, hold.check_out);
      for (const date of nights) {
        db.prepare(
          `UPDATE daily_inventory
           SET held_count = MAX(0, held_count - ?), updated_at = datetime('now')
           WHERE room_category_id = ? AND date = ?`
        ).run(hold.rooms_count, hold.room_category_id, date);
      }
      db.prepare(`UPDATE inventory_holds SET status = 'expired', updated_at = datetime('now') WHERE id = ?`).run(hold.id);
    }
    return expired.length;
  });

  return run.immediate();
}

export interface SearchAvailabilityInput {
  checkIn: string;
  checkOut: string;
  roomsCount: number;
  adults: number;
  children: number;
  promoCode?: string | null;
  hotelToday?: string;
}

export interface AvailableRoomOption {
  category: RoomCategory;
  minAvailableRooms: number;
  canAccommodate: boolean;
  occupancyReason?: string;
  ratePlans: Array<{
    plan: RatePlan;
    pricing: PriceCalculationResult | null;
    pricingError?: string;
  }>;
}

export function searchAvailability(db: Database.Database, input: SearchAvailabilityInput): {
  checkIn: string;
  checkOut: string;
  nights: number;
  roomsCount: number;
  adults: number;
  children: number;
  options: AvailableRoomOption[];
} {
  releaseExpiredHolds(db);
  const settings = getSettings(db);
  const hotelToday = input.hotelToday ?? getHotelTodayISO(settings.timezone || 'Asia/Kolkata');
  const nights = validateStayDates(input.checkIn, input.checkOut, hotelToday);

  const categories = (
    db.prepare(`SELECT * FROM room_categories WHERE status = 'active' ORDER BY base_rate_paise ASC`).all() as any[]
  ).map(hydrateRoomCategory);

  const ratePlans = db.prepare(`SELECT * FROM rate_plans WHERE is_active = 1 ORDER BY price_delta_paise ASC`).all() as RatePlan[];
  const rateRules = db.prepare(`SELECT * FROM daily_rates WHERE is_active = 1`).all() as DailyRateRule[];

  let promo: Promotion | null = null;
  if (input.promoCode && input.promoCode.trim()) {
    const row = db.prepare(`SELECT * FROM promotions WHERE UPPER(code) = UPPER(?)`).get(input.promoCode.trim());
    if (row) promo = hydratePromotion(row);
  }

  const options: AvailableRoomOption[] = [];

  for (const cat of categories) {
    let minAvail = Infinity;
    for (const date of nights) {
      const inv = ensureDailyInventoryRow(db, cat.id, date);
      minAvail = Math.min(minAvail, inv.available_count);
    }
    if (minAvail === Infinity) minAvail = 0;

    let canAccommodate = true;
    let occupancyReason: string | undefined;
    try {
      validateOccupancy(cat, input.roomsCount, input.adults, input.children);
    } catch (err: any) {
      canAccommodate = false;
      occupancyReason = err.message;
    }

    const planQuotes = ratePlans.map((plan) => {
      if (!canAccommodate || minAvail < input.roomsCount || cat.base_rate_paise <= 0) {
        return {
          plan,
          pricing: null,
          pricingError:
            cat.base_rate_paise <= 0
              ? 'Rate not configured yet'
              : minAvail < input.roomsCount
                ? 'Insufficient rooms available for selected dates'
                : occupancyReason,
        };
      }
      try {
        const pricing = calculateStayPrice({
          settings,
          category: cat,
          ratePlan: plan,
          rateRules,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          roomsCount: input.roomsCount,
          adults: input.adults,
          children: input.children,
          selectedAddons: [],
          promotion: promo,
          hotelToday,
        });
        return { plan, pricing };
      } catch (err: any) {
        // Retry without promo if promo was ineligible for this specific plan
        if (promo) {
          try {
            const basePricing = calculateStayPrice({
              settings,
              category: cat,
              ratePlan: plan,
              rateRules,
              checkIn: input.checkIn,
              checkOut: input.checkOut,
              roomsCount: input.roomsCount,
              adults: input.adults,
              children: input.children,
              selectedAddons: [],
              promotion: null,
              hotelToday,
            });
            return { plan, pricing: basePricing, pricingError: err.message };
          } catch (inner: any) {
            return { plan, pricing: null, pricingError: inner.message };
          }
        }
        return { plan, pricing: null, pricingError: err.message };
      }
    });

    options.push({
      category: cat,
      minAvailableRooms: minAvail,
      canAccommodate,
      occupancyReason,
      ratePlans: planQuotes,
    });
  }

  return {
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights: nights.length,
    roomsCount: input.roomsCount,
    adults: input.adults,
    children: input.children,
    options,
  };
}

export interface CreateHoldInput {
  roomCategoryId: number;
  ratePlanId: number;
  checkIn: string;
  checkOut: string;
  roomsCount: number;
  adults: number;
  children: number;
  promoCode?: string | null;
  addons?: Array<{ addonId: number; quantity: number }>;
  hotelToday?: string;
  now?: Date;
}

export interface HoldResult {
  holdId: string;
  expiresAt: string;
  pricing: PriceCalculationResult;
  category: RoomCategory;
  ratePlan: RatePlan;
}

/**
 * Atomically checks inventory across every night and places a temporary hold using BEGIN IMMEDIATE.
 * Guarantees two simultaneous attempts for the final room can NEVER both succeed.
 */
export function createInventoryHold(db: Database.Database, input: CreateHoldInput): HoldResult {
  const now = input.now ?? new Date();
  const nowISO = now.toISOString();

  const tx = db.transaction(() => {
    // 1. Inline expiry release inside the same serialized write transaction
    const expired = db
      .prepare(`SELECT * FROM inventory_holds WHERE status = 'active' AND expires_at <= ?`)
      .all(nowISO) as any[];
    for (const h of expired) {
      const hNights = enumerateStayNights(h.check_in, h.check_out);
      for (const date of hNights) {
        db.prepare(
          `UPDATE daily_inventory SET held_count = MAX(0, held_count - ?), updated_at = datetime('now')
           WHERE room_category_id = ? AND date = ?`
        ).run(h.rooms_count, h.room_category_id, date);
      }
      db.prepare(`UPDATE inventory_holds SET status = 'expired', updated_at = datetime('now') WHERE id = ?`).run(h.id);
    }

    const settings = getSettings(db);
    const hotelToday = input.hotelToday ?? getHotelTodayISO(settings.timezone || 'Asia/Kolkata', now);
    const nights = validateStayDates(input.checkIn, input.checkOut, hotelToday);

    const catRow = db.prepare(`SELECT * FROM room_categories WHERE id = ? AND status = 'active'`).get(input.roomCategoryId);
    if (!catRow) throw new BookingError('Selected room category is unavailable.', 404, 'ROOM_NOT_FOUND');
    const category = hydrateRoomCategory(catRow);

    const plan = db.prepare(`SELECT * FROM rate_plans WHERE id = ? AND is_active = 1`).get(input.ratePlanId) as RatePlan | undefined;
    if (!plan) throw new BookingError('Selected rate plan is unavailable.', 404, 'RATE_PLAN_NOT_FOUND');

    validateOccupancy(category, input.roomsCount, input.adults, input.children);

    // 2. Check inventory for EVERY night atomically
    for (const date of nights) {
      const inv = ensureDailyInventoryRow(db, category.id, date);
      if (inv.available_count < input.roomsCount) {
        throw new BookingError(
          `Insufficient availability for ${category.name} on ${date}. Requested ${input.roomsCount}, available ${inv.available_count}.`,
          409,
          'INSUFFICIENT_INVENTORY'
        );
      }
    }

    // 3. Load addons & promo
    const selectedAddons: Array<{ addon: AddOn; quantity: number }> = [];
    for (const reqAddon of input.addons ?? []) {
      if (reqAddon.quantity <= 0) continue;
      const addon = db.prepare(`SELECT * FROM addons WHERE id = ? AND is_active = 1`).get(reqAddon.addonId) as AddOn | undefined;
      if (!addon) throw new BookingError('Selected add-on service is unavailable.', 400, 'INVALID_ADDON');
      selectedAddons.push({ addon, quantity: reqAddon.quantity });
    }

    let promo: Promotion | null = null;
    if (input.promoCode && input.promoCode.trim()) {
      const pRow = db.prepare(`SELECT * FROM promotions WHERE UPPER(code) = UPPER(?)`).get(input.promoCode.trim());
      if (!pRow) {
        throw new BookingError(`Promotional code "${input.promoCode.trim()}" was not found.`, 400, 'INVALID_PROMO');
      }
      promo = hydratePromotion(pRow);
    }

    const rateRules = db.prepare(`SELECT * FROM daily_rates WHERE is_active = 1 AND room_category_id = ?`).all(category.id) as DailyRateRule[];

    const pricing = calculateStayPrice({
      settings,
      category,
      ratePlan: plan,
      rateRules,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      roomsCount: input.roomsCount,
      adults: input.adults,
      children: input.children,
      selectedAddons,
      promotion: promo,
      hotelToday,
    });

    // 4. Reserve temporary capacity across all nights
    for (const date of nights) {
      db.prepare(
        `UPDATE daily_inventory SET held_count = held_count + ?, updated_at = datetime('now')
         WHERE room_category_id = ? AND date = ?`
      ).run(input.roomsCount, category.id, date);
    }

    // 5. Persist hold with expiry timestamp
    const holdId = `HLD-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const durationMin = Math.max(5, Math.min(60, settings.hold_duration_minutes || 15));
    const expiresAt = new Date(now.getTime() + durationMin * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO inventory_holds (
        id, room_category_id, rate_plan_id, check_in, check_out, rooms_count,
        adults, children, promo_code, addons_json, price_snapshot_json, status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    ).run(
      holdId,
      category.id,
      plan.id,
      input.checkIn,
      input.checkOut,
      input.roomsCount,
      input.adults,
      input.children,
      pricing.applied_promo_code,
      JSON.stringify(selectedAddons.map((a) => ({ id: a.addon.id, code: a.addon.code, name: a.addon.name, quantity: a.quantity, price_paise: a.addon.price_paise, pricing_mode: a.addon.pricing_mode }))),
      JSON.stringify(pricing),
      expiresAt
    );

    return { holdId, expiresAt, pricing, category, ratePlan: plan };
  });

  return tx.immediate();
}

export interface CreateBookingFromHoldInput {
  holdId: string;
  guest: {
    fullName: string;
    email: string;
    phone: string;
    country: string;
    consentMarketing?: boolean;
  };
  specialRequests?: Record<string, unknown>;
  gstCompanyName?: string | null;
  gstNumber?: string | null;
  channel?: string;
  now?: Date;
}

export function generateBookingReference(): string {
  const datePart = getHotelTodayISO().replace(/-/g, '').slice(2); // YYMMDD
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `KH-${datePart}-${rand}`;
}

export function hashLookupToken(bookingRef: string, email: string): string {
  return crypto
    .createHash('sha256')
    .update(`${bookingRef.trim().toUpperCase()}::${email.trim().toLowerCase()}`)
    .digest('hex');
}

/**
 * Converts an active hold into a booking in pending_payment state (hold stays active until confirmed or expired).
 */
export function createBookingFromHold(db: Database.Database, input: CreateBookingFromHoldInput): BookingRecord {
  const nowISO = (input.now ?? new Date()).toISOString();

  const tx = db.transaction(() => {
    const hold = db.prepare(`SELECT * FROM inventory_holds WHERE id = ?`).get(input.holdId) as any;
    if (!hold) throw new BookingError('Reservation hold not found.', 404, 'HOLD_NOT_FOUND');
    if (hold.status !== 'active') {
      throw new BookingError(`Reservation hold is no longer active (current state: ${hold.status}).`, 409, 'HOLD_INACTIVE');
    }
    if (hold.expires_at <= nowISO) {
      // Release immediately
      const nights = enumerateStayNights(hold.check_in, hold.check_out);
      for (const date of nights) {
        db.prepare(
          `UPDATE daily_inventory SET held_count = MAX(0, held_count - ?), updated_at = datetime('now')
           WHERE room_category_id = ? AND date = ?`
        ).run(hold.rooms_count, hold.room_category_id, date);
      }
      db.prepare(`UPDATE inventory_holds SET status = 'expired', updated_at = datetime('now') WHERE id = ?`).run(hold.id);
      throw new BookingError('Your temporary room hold has expired. Please search availability again.', 410, 'HOLD_EXPIRED');
    }

    // Check if booking already exists for this hold (idempotent checkout retry)
    const existingBooking = db.prepare(`SELECT id FROM bookings WHERE hold_id = ?`).get(hold.id) as { id: number } | undefined;
    if (existingBooking) {
      return getBookingById(db, existingBooking.id)!;
    }

    const plan = db.prepare(`SELECT * FROM rate_plans WHERE id = ?`).get(hold.rate_plan_id) as RatePlan;
    const pricing = JSON.parse(hold.price_snapshot_json) as PriceCalculationResult;

    // Upsert guest profile by email
    const emailNorm = input.guest.email.trim().toLowerCase();
    let guestRow = db.prepare(`SELECT id FROM guests WHERE LOWER(email) = ?`).get(emailNorm) as { id: number } | undefined;
    let guestId: number;
    if (guestRow) {
      guestId = guestRow.id;
      db.prepare(
        `UPDATE guests SET full_name = ?, phone = ?, country = ?, consent_marketing = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(input.guest.fullName.trim(), input.guest.phone.trim(), input.guest.country.trim(), input.guest.consentMarketing ? 1 : 0, guestId);
    } else {
      guestId = db
        .prepare(
          `INSERT INTO guests (full_name, email, phone, country, consent_marketing) VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          input.guest.fullName.trim(),
          emailNorm,
          input.guest.phone.trim(),
          input.guest.country.trim(),
          input.guest.consentMarketing ? 1 : 0
        ).lastInsertRowid as number;
    }

    const ref = generateBookingReference();
    const lookupHash = hashLookupToken(ref, emailNorm);

    const bookingId = db
      .prepare(
        `INSERT INTO bookings (
          booking_reference, lookup_token_hash, hold_id, guest_id, room_category_id, rate_plan_id,
          check_in, check_out, nights, rooms_count, adults, children, status, payment_status,
          channel, currency, room_subtotal_paise, addons_subtotal_paise, discount_paise,
          tax_paise, service_fee_paise, grand_total_paise, deposit_due_paise, amount_paid_paise,
          promo_code, price_snapshot_json, addons_json, special_requests_json,
          gst_company_name, gst_number, cancellation_policy_snapshot
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ref,
        lookupHash,
        hold.id,
        guestId,
        hold.room_category_id,
        hold.rate_plan_id,
        hold.check_in,
        hold.check_out,
        pricing.nights,
        hold.rooms_count,
        hold.adults,
        hold.children,
        input.channel || 'direct_website',
        pricing.currency,
        pricing.room_subtotal_paise,
        pricing.addons_subtotal_paise,
        pricing.discount_paise,
        pricing.tax_paise,
        pricing.service_fee_paise,
        pricing.grand_total_paise,
        pricing.deposit_due_paise,
        pricing.applied_promo_code,
        hold.price_snapshot_json,
        hold.addons_json,
        JSON.stringify(input.specialRequests ?? {}),
        input.gstCompanyName?.trim() || null,
        input.gstNumber?.trim() || null,
        plan.cancellation_policy
      ).lastInsertRowid as number;

    return getBookingById(db, bookingId)!;
  });

  return tx.immediate();
}

/**
 * Transitions booking to confirmed/partially_paid and atomically converts held inventory into confirmed inventory.
 */
export function confirmBookingAfterPayment(
  db: Database.Database,
  bookingId: number,
  amountPaidPaise: number,
  options?: { allowDirectAdminConfirm?: boolean }
): BookingRecord {
  const tx = db.transaction(() => {
    const booking = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(bookingId) as any;
    if (!booking) throw new BookingError('Booking not found.', 404, 'BOOKING_NOT_FOUND');

    // Already confirmed idempotency check
    if (booking.status === 'confirmed' || booking.status === 'partially_paid') {
      return getBookingById(db, bookingId)!;
    }

    const totalPaid = (booking.amount_paid_paise || 0) + amountPaidPaise;
    const targetStatus: BookingStatus =
      totalPaid >= booking.grand_total_paise || options?.allowDirectAdminConfirm
        ? 'confirmed'
        : totalPaid >= booking.deposit_due_paise && totalPaid > 0
          ? 'partially_paid'
          : 'pending_payment';

    if (!canTransitionBookingStatus(booking.status as BookingStatus, targetStatus)) {
      throw new BookingError(`Cannot transition booking from ${booking.status} to ${targetStatus}.`, 409, 'INVALID_TRANSITION');
    }

    const nights = enumerateStayNights(booking.check_in, booking.check_out);

    if (booking.hold_id) {
      const hold = db.prepare(`SELECT * FROM inventory_holds WHERE id = ?`).get(booking.hold_id) as any;
      if (hold && hold.status === 'active') {
        for (const date of nights) {
          ensureDailyInventoryRow(db, booking.room_category_id, date);
          db.prepare(
            `UPDATE daily_inventory
             SET held_count = MAX(0, held_count - ?), confirmed_count = confirmed_count + ?, updated_at = datetime('now')
             WHERE room_category_id = ? AND date = ?`
          ).run(booking.rooms_count, booking.rooms_count, booking.room_category_id, date);
        }
        db.prepare(`UPDATE inventory_holds SET status = 'converted', updated_at = datetime('now') WHERE id = ?`).run(hold.id);
      } else {
        // Hold expired before payment settled; re-verify inventory strictly before confirming
        for (const date of nights) {
          const inv = ensureDailyInventoryRow(db, booking.room_category_id, date);
          if (inv.available_count < booking.rooms_count) {
            throw new BookingError(
              `Room inventory on ${date} is no longer available to confirm this expired hold.`,
              409,
              'INVENTORY_LOST_AFTER_EXPIRY'
            );
          }
        }
        for (const date of nights) {
          db.prepare(
            `UPDATE daily_inventory SET confirmed_count = confirmed_count + ?, updated_at = datetime('now')
             WHERE room_category_id = ? AND date = ?`
          ).run(booking.rooms_count, booking.room_category_id, date);
        }
      }
    } else {
      // Admin manual reservation without hold: verify & increment confirmed_count
      for (const date of nights) {
        const inv = ensureDailyInventoryRow(db, booking.room_category_id, date);
        if (inv.available_count < booking.rooms_count) {
          throw new BookingError(`Insufficient available inventory on ${date}.`, 409, 'INSUFFICIENT_INVENTORY');
        }
      }
      for (const date of nights) {
        db.prepare(
          `UPDATE daily_inventory SET confirmed_count = confirmed_count + ?, updated_at = datetime('now')
           WHERE room_category_id = ? AND date = ?`
        ).run(booking.rooms_count, booking.room_category_id, date);
      }
    }

    // Increment promotion usage count if applied
    if (booking.promo_code) {
      db.prepare(`UPDATE promotions SET usage_count = usage_count + 1 WHERE UPPER(code) = UPPER(?)`).run(booking.promo_code);
    }

    const paymentStatus =
      totalPaid >= booking.grand_total_paise
        ? 'captured'
        : totalPaid > 0
          ? 'partially_paid'
          : booking.payment_status;

    db.prepare(
      `UPDATE bookings SET status = ?, payment_status = ?, amount_paid_paise = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(targetStatus, paymentStatus, totalPaid, bookingId);

    // Assign available physical rooms if present
    const assignedCount = (
      db.prepare(`SELECT COUNT(*) as c FROM booking_room_assignments WHERE booking_id = ?`).get(bookingId) as { c: number }
    ).c;
    if (assignedCount === 0) {
      const physRooms = db
        .prepare(`SELECT id FROM physical_rooms WHERE room_category_id = ? AND status = 'active' LIMIT ?`)
        .all(booking.room_category_id, booking.rooms_count) as Array<{ id: number }>;
      const insertAssign = db.prepare(
        `INSERT INTO booking_room_assignments (booking_id, physical_room_id, room_category_id) VALUES (?, ?, ?)`
      );
      for (let i = 0; i < booking.rooms_count; i++) {
        insertAssign.run(bookingId, physRooms[i]?.id ?? null, booking.room_category_id);
      }
    }

    return getBookingById(db, bookingId)!;
  });

  return tx.immediate();
}

export function transitionBookingStatus(
  db: Database.Database,
  bookingId: number,
  nextStatus: BookingStatus,
  options?: { reason?: string; actor?: string; staffId?: number }
): BookingRecord {
  const tx = db.transaction(() => {
    const booking = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(bookingId) as any;
    if (!booking) throw new BookingError('Booking not found.', 404, 'BOOKING_NOT_FOUND');

    const current = booking.status as BookingStatus;
    if (!canTransitionBookingStatus(current, nextStatus)) {
      throw new BookingError(`Invalid status transition from "${current}" to "${nextStatus}".`, 400, 'INVALID_TRANSITION');
    }

    const nights = enumerateStayNights(booking.check_in, booking.check_out);

    // Release inventory when moving to cancelled
    if (nextStatus === 'cancelled' && current !== 'cancelled') {
      if (current === 'confirmed' || current === 'partially_paid' || current === 'cancellation_requested') {
        for (const date of nights) {
          db.prepare(
            `UPDATE daily_inventory SET confirmed_count = MAX(0, confirmed_count - ?), updated_at = datetime('now')
             WHERE room_category_id = ? AND date = ?`
          ).run(booking.rooms_count, booking.room_category_id, date);
        }
      } else if (booking.hold_id) {
        const hold = db.prepare(`SELECT * FROM inventory_holds WHERE id = ?`).get(booking.hold_id) as any;
        if (hold && hold.status === 'active') {
          for (const date of nights) {
            db.prepare(
              `UPDATE daily_inventory SET held_count = MAX(0, held_count - ?), updated_at = datetime('now')
               WHERE room_category_id = ? AND date = ?`
            ).run(hold.rooms_count, hold.room_category_id, date);
          }
          db.prepare(`UPDATE inventory_holds SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`).run(hold.id);
        }
      }

      db.prepare(
        `INSERT INTO cancellation_records (booking_id, requested_by, reason, penalty_paise, refundable_paise, status, resolved_by_staff_id)
         VALUES (?, ?, ?, 0, ?, 'approved', ?)`
      ).run(
        bookingId,
        options?.actor || 'staff',
        options?.reason || 'Cancelled via management dashboard',
        booking.amount_paid_paise || 0,
        options?.staffId ?? null
      );
    }

    if (nextStatus === 'cancellation_requested') {
      db.prepare(
        `INSERT INTO cancellation_records (booking_id, requested_by, reason, penalty_paise, refundable_paise, status)
         VALUES (?, ?, ?, 0, ?, 'requested')`
      ).run(bookingId, options?.actor || 'guest', options?.reason || 'Guest requested cancellation', booking.amount_paid_paise || 0);
    }

    db.prepare(`UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(nextStatus, bookingId);
    return getBookingById(db, bookingId)!;
  });

  return tx.immediate();
}

/**
 * Modifies booking dates/rooms/guests with full inventory & pricing revalidation before applying.
 */
export function modifyConfirmedBooking(
  db: Database.Database,
  bookingId: number,
  changes: {
    checkIn: string;
    checkOut: string;
    roomsCount: number;
    adults: number;
    children: number;
    hotelToday?: string;
  }
): BookingRecord {
  const tx = db.transaction(() => {
    const booking = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(bookingId) as any;
    if (!booking) throw new BookingError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    if (!['confirmed', 'partially_paid', 'pending_payment'].includes(booking.status)) {
      throw new BookingError(`Cannot modify booking in status "${booking.status}".`, 400, 'CANNOT_MODIFY');
    }

    const settings = getSettings(db);
    const hotelToday = changes.hotelToday ?? getHotelTodayISO(settings.timezone || 'Asia/Kolkata');
    const newNights = validateStayDates(changes.checkIn, changes.checkOut, hotelToday);
    const oldNights = enumerateStayNights(booking.check_in, booking.check_out);

    const catRow = db.prepare(`SELECT * FROM room_categories WHERE id = ?`).get(booking.room_category_id);
    const category = hydrateRoomCategory(catRow);
    const plan = db.prepare(`SELECT * FROM rate_plans WHERE id = ?`).get(booking.rate_plan_id) as RatePlan;
    const rateRules = db.prepare(`SELECT * FROM daily_rates WHERE is_active = 1 AND room_category_id = ?`).all(category.id) as DailyRateRule[];

    validateOccupancy(category, changes.roomsCount, changes.adults, changes.children);

    // Temporarily release old confirmed nights to evaluate net availability cleanly
    const isConfirmed = booking.status === 'confirmed' || booking.status === 'partially_paid';
    if (isConfirmed) {
      for (const d of oldNights) {
        db.prepare(
          `UPDATE daily_inventory SET confirmed_count = MAX(0, confirmed_count - ?) WHERE room_category_id = ? AND date = ?`
        ).run(booking.rooms_count, booking.room_category_id, d);
      }
    }

    // Revalidate inventory on new nights
    for (const d of newNights) {
      const inv = ensureDailyInventoryRow(db, booking.room_category_id, d);
      if (inv.available_count < changes.roomsCount) {
        throw new BookingError(
          `Modification unavailable: insufficient inventory on ${d} (available: ${inv.available_count}, requested: ${changes.roomsCount}).`,
          409,
          'MODIFICATION_NO_INVENTORY'
        );
      }
    }

    // Recompute price
    const newPricing = calculateStayPrice({
      settings,
      category,
      ratePlan: plan,
      rateRules,
      checkIn: changes.checkIn,
      checkOut: changes.checkOut,
      roomsCount: changes.roomsCount,
      adults: changes.adults,
      children: changes.children,
      selectedAddons: [],
      promotion: null,
      hotelToday,
    });

    if (isConfirmed) {
      for (const d of newNights) {
        db.prepare(
          `UPDATE daily_inventory SET confirmed_count = confirmed_count + ?, updated_at = datetime('now') WHERE room_category_id = ? AND date = ?`
        ).run(changes.roomsCount, booking.room_category_id, d);
      }
    }

    db.prepare(
      `UPDATE bookings SET
        check_in = ?, check_out = ?, nights = ?, rooms_count = ?, adults = ?, children = ?,
        room_subtotal_paise = ?, tax_paise = ?, grand_total_paise = ?, deposit_due_paise = ?,
        price_snapshot_json = ?, modification_request_json = NULL, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      changes.checkIn,
      changes.checkOut,
      newPricing.nights,
      changes.roomsCount,
      changes.adults,
      changes.children,
      newPricing.room_subtotal_paise,
      newPricing.tax_paise,
      newPricing.grand_total_paise,
      newPricing.deposit_due_paise,
      JSON.stringify(newPricing),
      bookingId
    );

    return getBookingById(db, bookingId)!;
  });

  return tx.immediate();
}

export function createManualAdminBooking(
  db: Database.Database,
  input: {
    roomCategoryId: number;
    ratePlanId: number;
    checkIn: string;
    checkOut: string;
    roomsCount: number;
    adults: number;
    children: number;
    guest: { fullName: string; email: string; phone: string; country: string };
    channel?: string;
    confirmImmediately?: boolean;
    amountPaidPaise?: number;
    staffNotes?: string;
    hotelToday?: string;
  }
): BookingRecord {
  const hold = createInventoryHold(db, {
    roomCategoryId: input.roomCategoryId,
    ratePlanId: input.ratePlanId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    roomsCount: input.roomsCount,
    adults: input.adults,
    children: input.children,
    hotelToday: input.hotelToday,
  });

  const booking = createBookingFromHold(db, {
    holdId: hold.holdId,
    guest: input.guest,
    channel: input.channel || 'front_desk',
  });

  if (input.staffNotes) {
    db.prepare(`UPDATE bookings SET staff_notes = ? WHERE id = ?`).run(input.staffNotes, booking.id);
  }

  if (input.confirmImmediately) {
    return confirmBookingAfterPayment(db, booking.id, input.amountPaidPaise ?? 0, { allowDirectAdminConfirm: true });
  }
  return getBookingById(db, booking.id)!;
}

export function getBookingById(db: Database.Database, id: number): BookingRecord | null {
  const row = db
    .prepare(
      `SELECT b.*,
        g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone, g.country as guest_country,
        rc.name as room_category_name, rp.name as rate_plan_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       JOIN rate_plans rp ON rp.id = b.rate_plan_id
       WHERE b.id = ?`
    )
    .get(id) as BookingRecord | undefined;
  return row ?? null;
}

export function lookupGuestBooking(db: Database.Database, bookingRef: string, email: string): BookingRecord | null {
  const tokenHash = hashLookupToken(bookingRef, email);
  const row = db
    .prepare(
      `SELECT b.*,
        g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone, g.country as guest_country,
        rc.name as room_category_name, rp.name as rate_plan_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       JOIN rate_plans rp ON rp.id = b.rate_plan_id
       WHERE UPPER(b.booking_reference) = UPPER(?) AND b.lookup_token_hash = ?`
    )
    .get(bookingRef.trim(), tokenHash) as BookingRecord | undefined;
  return row ?? null;
}

/**
 * Permanently removes a reservation inside an atomic transaction while safely
 * releasing any confirmed room inventory or active temporary inventory hold.
 */
export function deleteReservation(
  db: Database.Database,
  bookingId: number
): {
  id: number;
  booking_reference: string;
  guest_email: string | null;
  status: string;
  grand_total_paise: number;
  amount_paid_paise: number;
} {
  const tx = db.transaction(() => {
    const booking = db
      .prepare(
        `SELECT b.*, g.email as guest_email
         FROM bookings b
         LEFT JOIN guests g ON g.id = b.guest_id
         WHERE b.id = ?`
      )
      .get(bookingId) as any;

    if (!booking) {
      throw new BookingError('Reservation not found.', 404, 'BOOKING_NOT_FOUND');
    }

    const nights = enumerateStayNights(booking.check_in, booking.check_out);

    // Release confirmed inventory when removing active confirmed/requested stays
    if (
      booking.status === 'confirmed' ||
      booking.status === 'partially_paid' ||
      booking.status === 'cancellation_requested'
    ) {
      for (const date of nights) {
        db.prepare(
          `UPDATE daily_inventory
           SET confirmed_count = MAX(0, confirmed_count - ?), updated_at = datetime('now')
           WHERE room_category_id = ? AND date = ?`
        ).run(booking.rooms_count, booking.room_category_id, date);
      }
    }

    // Release any still-active hold attached to an unpaid/pending booking
    if (booking.hold_id) {
      const hold = db.prepare(`SELECT * FROM inventory_holds WHERE id = ?`).get(booking.hold_id) as any;
      if (hold && hold.status === 'active') {
        const holdNights = enumerateStayNights(hold.check_in, hold.check_out);
        for (const date of holdNights) {
          db.prepare(
            `UPDATE daily_inventory
             SET held_count = MAX(0, held_count - ?), updated_at = datetime('now')
             WHERE room_category_id = ? AND date = ?`
          ).run(hold.rooms_count, hold.room_category_id, date);
        }
        db.prepare(`UPDATE inventory_holds SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`).run(hold.id);
      }
    }

    db.prepare(`DELETE FROM bookings WHERE id = ?`).run(bookingId);

    return {
      id: booking.id,
      booking_reference: booking.booking_reference,
      guest_email: booking.guest_email ?? null,
      status: booking.status,
      grand_total_paise: booking.grand_total_paise,
      amount_paid_paise: booking.amount_paid_paise,
    };
  });

  return tx.immediate();
}
