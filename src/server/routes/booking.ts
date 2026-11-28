import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.ts';
import {
  BookingError,
  confirmBookingAfterPayment,
  createBookingFromHold,
  createInventoryHold,
  getBookingById,
  getSettings,
  hydratePromotion,
  hydrateRoomCategory,
  lookupGuestBooking,
  searchAvailability,
  transitionBookingStatus,
} from '../bookingEngine.ts';
import { calculateStayPrice, evaluatePromotion, getHotelTodayISO } from '../pricing.ts';
import {
  createRazorpayOrderForBooking,
  getPaymentGatewayStatus,
  processSignedRazorpayWebhook,
  verifyAndCaptureRazorpayPayment,
} from '../payments.ts';
import { sendBookingNotification } from '../notifications.ts';
import { logAudit, rateLimit } from '../auth.ts';
import type { AddOn, DailyRateRule, RatePlan } from '../../shared/types.ts';

export const bookingRouter = Router();

const searchSchema = z.object({
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  roomsCount: z.coerce.number().int().min(1).max(20).default(1),
  adults: z.coerce.number().int().min(1).max(40).default(2),
  children: z.coerce.number().int().min(0).max(20).default(0),
  promoCode: z.string().trim().max(40).optional().nullable(),
});

bookingRouter.post('/api/booking/search', (req, res) => {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid search parameters.' });
  }
  try {
    const db = getDb();
    const result = searchAvailability(db, parsed.data);
    res.json(result);
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

const quoteSchema = z.object({
  roomCategoryId: z.coerce.number().int().positive(),
  ratePlanId: z.coerce.number().int().positive(),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  roomsCount: z.coerce.number().int().min(1).max(20),
  adults: z.coerce.number().int().min(1).max(40),
  children: z.coerce.number().int().min(0).max(20),
  promoCode: z.string().trim().max(40).optional().nullable(),
  addons: z
    .array(z.object({ addonId: z.coerce.number().int().positive(), quantity: z.coerce.number().int().min(1).max(20) }))
    .optional()
    .default([]),
});

bookingRouter.post('/api/booking/quote', (req, res) => {
  const parsed = quoteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quote request.' });
  }
  try {
    const db = getDb();
    const settings = getSettings(db);
    const catRow = db.prepare(`SELECT * FROM room_categories WHERE id = ? AND status = 'active'`).get(parsed.data.roomCategoryId);
    if (!catRow) return res.status(404).json({ error: 'Room category not found.' });
    const category = hydrateRoomCategory(catRow);

    const ratePlan = db.prepare(`SELECT * FROM rate_plans WHERE id = ? AND is_active = 1`).get(parsed.data.ratePlanId) as RatePlan | undefined;
    if (!ratePlan) return res.status(404).json({ error: 'Rate plan not found.' });

    const rateRules = db.prepare(`SELECT * FROM daily_rates WHERE is_active = 1 AND room_category_id = ?`).all(category.id) as DailyRateRule[];
    const selectedAddons: Array<{ addon: AddOn; quantity: number }> = [];
    for (const a of parsed.data.addons) {
      const addon = db.prepare(`SELECT * FROM addons WHERE id = ? AND is_active = 1`).get(a.addonId) as AddOn | undefined;
      if (addon) selectedAddons.push({ addon, quantity: a.quantity });
    }

    let promo = null;
    if (parsed.data.promoCode && parsed.data.promoCode.trim()) {
      const pRow = db.prepare(`SELECT * FROM promotions WHERE UPPER(code) = UPPER(?)`).get(parsed.data.promoCode.trim());
      if (!pRow) {
        return res.status(400).json({ error: `Promotional code "${parsed.data.promoCode.trim()}" was not found.` });
      }
      promo = hydratePromotion(pRow);
    }

    const pricing = calculateStayPrice({
      settings,
      category,
      ratePlan,
      rateRules,
      checkIn: parsed.data.checkIn,
      checkOut: parsed.data.checkOut,
      roomsCount: parsed.data.roomsCount,
      adults: parsed.data.adults,
      children: parsed.data.children,
      selectedAddons,
      promotion: promo,
    });
    res.json({ pricing });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

bookingRouter.post('/api/booking/validate-promo', (req, res) => {
  const schema = z.object({
    code: z.string().trim().min(1).max(40),
    roomCategoryId: z.coerce.number().int().positive(),
    ratePlanId: z.coerce.number().int().positive(),
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    nights: z.coerce.number().int().positive(),
    roomSubtotalPaise: z.coerce.number().int().min(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid promotional check request.' });

  const db = getDb();
  const settings = getSettings(db);
  const pRow = db.prepare(`SELECT * FROM promotions WHERE UPPER(code) = UPPER(?)`).get(parsed.data.code);
  const promo = pRow ? hydratePromotion(pRow) : null;
  const result = evaluatePromotion({
    promo,
    roomCategoryId: parsed.data.roomCategoryId,
    ratePlanId: parsed.data.ratePlanId,
    checkIn: parsed.data.checkIn,
    checkOut: parsed.data.checkOut,
    nights: parsed.data.nights,
    hotelToday: getHotelTodayISO(settings.timezone || 'Asia/Kolkata'),
    roomSubtotalPaise: parsed.data.roomSubtotalPaise,
  });

  if (!result.valid) {
    return res.status(400).json({ valid: false, error: result.reason });
  }
  res.json({
    valid: true,
    code: result.promotion!.code,
    title: result.promotion!.title,
    discountPaise: result.discountPaise,
  });
});

// Atomic Hold Creation
bookingRouter.post('/api/booking/hold', rateLimit('hold', 20, 10 * 60 * 1000), (req, res) => {
  const parsed = quoteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid hold parameters.' });
  }
  try {
    const db = getDb();
    const hold = createInventoryHold(db, parsed.data);
    res.status(201).json(hold);
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message, code: err.code });
  }
});

// Guest Checkout (creates pending_payment booking linked to active hold)
const checkoutSchema = z.object({
  holdId: z.string().trim().min(4).max(60),
  guest: z.object({
    fullName: z.string().trim().min(2, 'Full name is required.').max(120),
    email: z.string().trim().email('Valid email address is required.').max(160),
    phone: z.string().trim().min(7, 'Valid telephone number is required.').max(40),
    country: z.string().trim().min(2).max(80).default('India'),
    consentMarketing: z.boolean().optional().default(false),
  }),
  specialRequests: z
    .object({
      occasion: z.string().max(60).optional(),
      dietary: z.string().max(240).optional(),
      accessibility: z.string().max(240).optional(),
      arrivalTime: z.string().max(60).optional(),
      earlyCheckIn: z.boolean().optional(),
      airportTransfer: z.boolean().optional(),
      notes: z.string().max(800).optional(),
    })
    .optional()
    .default({}),
  gstCompanyName: z.string().trim().max(160).optional().nullable(),
  gstNumber: z.string().trim().max(32).optional().nullable(),
});

bookingRouter.post('/api/booking/checkout', rateLimit('checkout', 15, 10 * 60 * 1000), (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please review your guest information.' });
  }
  try {
    const db = getDb();
    const booking = createBookingFromHold(db, parsed.data);
    logAudit({
      actorType: 'guest',
      actorEmail: parsed.data.guest.email,
      action: 'booking.created_pending_payment',
      entityType: 'booking',
      entityId: booking.id,
      details: { bookingReference: booking.booking_reference, grandTotalPaise: booking.grand_total_paise },
    });
    res.status(201).json({
      booking,
      paymentGateway: getPaymentGatewayStatus(),
    });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message, code: err.code });
  }
});

// Create Razorpay order on server
bookingRouter.post('/api/booking/payment/order', async (req, res) => {
  const bookingId = Number(req.body?.bookingId);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({ error: 'Valid bookingId is required.' });
  }
  try {
    const db = getDb();
    const order = await createRazorpayOrderForBooking(db, bookingId);
    res.json(order);
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 500).json({ error: err.message });
  }
});

// Verify Razorpay signature server-side
bookingRouter.post('/api/booking/payment/verify', async (req, res) => {
  const schema = z.object({
    bookingId: z.coerce.number().int().positive(),
    razorpayOrderId: z.string().min(4),
    razorpayPaymentId: z.string().min(4),
    razorpaySignature: z.string().min(8),
    method: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Missing required Razorpay verification parameters.' });
  }
  try {
    const db = getDb();
    const result = verifyAndCaptureRazorpayPayment(db, parsed.data);
    const notif = await sendBookingNotification(db, {
      bookingId: result.booking.id,
      channel: 'email',
      recipient: result.booking.guest_email || '',
      template: 'booking_confirmed',
      subject: `Reservation Confirmed — ${result.booking.booking_reference}`,
      bodyText: `Your reservation ${result.booking.booking_reference} from ${result.booking.check_in} to ${result.booking.check_out} is confirmed.`,
    });
    res.json({ booking: result.booking, notification: notif });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

/**
 * Explicit Pay-at-Property / Reservation Request confirmation when Razorpay live credentials are not yet configured.
 * Strictly NEVER fakes a paid status: marks payment_status = 'unpaid' (deposit due at front desk / payment link)
 * and sets booking status = 'pending_payment' OR 'confirmed' ONLY if property has deposit_percent_bps === 0.
 * For testing the full flow in Sandbox Unconfigured Mode, also supports explicit reservation hold submission.
 */
bookingRouter.post('/api/booking/submit-unpaid-request', async (req, res) => {
  const bookingId = Number(req.body?.bookingId);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({ error: 'Valid bookingId is required.' });
  }
  try {
    const db = getDb();
    const booking = getBookingById(db, bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const settings = getSettings(db);
    let updated = booking;

    // Only confirm immediately without payment if property configured 0% advance deposit
    if (settings.deposit_percent_bps === 0) {
      updated = confirmBookingAfterPayment(db, booking.id, 0, { allowDirectAdminConfirm: true });
    }

    const notif = await sendBookingNotification(db, {
      bookingId: updated.id,
      channel: 'email',
      recipient: updated.guest_email || '',
      template: settings.deposit_percent_bps === 0 ? 'booking_confirmed_pay_at_hotel' : 'booking_pending_payment',
      subject: `Reservation Reference ${updated.booking_reference}`,
      bodyText: `Your reservation ${updated.booking_reference} (${updated.check_in} to ${updated.check_out}) is recorded with status: ${updated.status}.`,
    });

    logAudit({
      actorType: 'guest',
      actorEmail: updated.guest_email,
      action: 'booking.submitted_without_gateway',
      entityType: 'booking',
      entityId: updated.id,
      details: { status: updated.status, paymentStatus: updated.payment_status },
    });

    res.json({
      booking: updated,
      notification: notif,
      honestPaymentNote:
        updated.payment_status === 'unpaid'
          ? 'No online payment has been collected because Razorpay credentials are not yet connected. Your room hold and reservation reference are saved in our database for front-desk verification.'
          : undefined,
    });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

// Razorpay Signed Webhook Endpoint (idempotent)
bookingRouter.post('/api/webhooks/razorpay', (req, res) => {
  try {
    const db = getDb();
    const rawBody = typeof (req as any).rawBody === 'string' ? (req as any).rawBody : JSON.stringify(req.body);
    const signatureHeader = String(req.headers['x-razorpay-signature'] || '');
    const eventId = String(req.headers['x-razorpay-event-id'] || '');

    const out = processSignedRazorpayWebhook(db, {
      rawBody,
      signatureHeader,
      eventId,
    });
    res.json({ ok: true, ...out });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

// Secure Guest Booking Lookup (requires matching Booking Reference + Email)
bookingRouter.post('/api/booking/lookup', rateLimit('lookup', 20, 10 * 60 * 1000), (req, res) => {
  const schema = z.object({
    bookingReference: z.string().trim().min(4).max(40),
    email: z.string().trim().email().max(160),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter both your booking reference and guest email address.' });
  }
  const db = getDb();
  const booking = lookupGuestBooking(db, parsed.data.bookingReference, parsed.data.email);
  if (!booking) {
    return res.status(404).json({ error: 'No reservation matched that booking reference and email combination.' });
  }

  const payments = db
    .prepare(`SELECT id, provider, provider_order_id, provider_payment_id, amount_paise, currency, method, status, mode, created_at FROM payments WHERE booking_id = ? ORDER BY id DESC`)
    .all(booking.id);
  const cancellations = db
    .prepare(`SELECT id, requested_by, reason, penalty_paise, refundable_paise, status, created_at FROM cancellation_records WHERE booking_id = ? ORDER BY id DESC`)
    .all(booking.id);
  const refunds = db
    .prepare(`SELECT id, amount_paise, reason, status, provider_refund_id, created_at FROM refunds WHERE booking_id = ? ORDER BY id DESC`)
    .all(booking.id);

  res.json({ booking, payments, cancellations, refunds });
});

// Guest Cancellation Request (verifies ownership via bookingReference + email)
bookingRouter.post('/api/booking/request-cancellation', rateLimit('guest_cancel', 10, 10 * 60 * 1000), async (req, res) => {
  const schema = z.object({
    bookingReference: z.string().trim().min(4).max(40),
    email: z.string().trim().email().max(160),
    reason: z.string().trim().min(4, 'Please share a brief reason for cancellation.').max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid cancellation request.' });
  }
  try {
    const db = getDb();
    const booking = lookupGuestBooking(db, parsed.data.bookingReference, parsed.data.email);
    if (!booking) return res.status(404).json({ error: 'Reservation not found for this reference and email.' });

    const nextStatus = booking.status === 'pending_payment' ? 'cancelled' : 'cancellation_requested';
    const updated = transitionBookingStatus(db, booking.id, nextStatus, {
      reason: parsed.data.reason,
      actor: 'guest',
    });

    logAudit({
      actorType: 'guest',
      actorEmail: parsed.data.email,
      action: `booking.${nextStatus}`,
      entityType: 'booking',
      entityId: updated.id,
      details: { reason: parsed.data.reason },
    });

    const notif = await sendBookingNotification(db, {
      bookingId: updated.id,
      channel: 'email',
      recipient: updated.guest_email || '',
      template: 'cancellation_requested',
      subject: `Cancellation Update — ${updated.booking_reference}`,
      bodyText: `Your cancellation request for ${updated.booking_reference} has been logged (status: ${updated.status}).`,
    });

    res.json({ booking: updated, notification: notif });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

// Guest Modification Request (logged for staff approval & inventory revalidation)
bookingRouter.post('/api/booking/request-modification', rateLimit('guest_modify', 10, 10 * 60 * 1000), (req, res) => {
  const schema = z.object({
    bookingReference: z.string().trim().min(4).max(40),
    email: z.string().trim().email().max(160),
    requestedCheckIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    requestedCheckOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    requestedAdults: z.coerce.number().int().min(1).max(20),
    requestedChildren: z.coerce.number().int().min(0).max(10),
    notes: z.string().trim().max(500).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please provide valid requested stay dates and guest counts.' });
  }
  const db = getDb();
  const booking = lookupGuestBooking(db, parsed.data.bookingReference, parsed.data.email);
  if (!booking) return res.status(404).json({ error: 'Reservation not found for this reference and email.' });
  if (['cancelled', 'refunded', 'completed', 'no_show'].includes(booking.status)) {
    return res.status(400).json({ error: `Reservations in status "${booking.status}" cannot be modified.` });
  }

  const modPayload = {
    requestedCheckIn: parsed.data.requestedCheckIn,
    requestedCheckOut: parsed.data.requestedCheckOut,
    requestedAdults: parsed.data.requestedAdults,
    requestedChildren: parsed.data.requestedChildren,
    notes: parsed.data.notes,
    requestedAt: new Date().toISOString(),
    status: 'pending_review',
  };

  db.prepare(`UPDATE bookings SET modification_request_json = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(modPayload),
    booking.id
  );

  logAudit({
    actorType: 'guest',
    actorEmail: parsed.data.email,
    action: 'booking.modification_requested',
    entityType: 'booking',
    entityId: booking.id,
    details: modPayload,
  });

  res.json({
    ok: true,
    booking: getBookingById(db, booking.id),
    message: 'Modification request recorded. Our front desk will revalidate availability and pricing before confirming.',
  });
});
