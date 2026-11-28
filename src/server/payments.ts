import crypto from 'crypto';
import type Database from 'better-sqlite3';
import { BookingError, confirmBookingAfterPayment, getBookingById } from './bookingEngine.ts';
import { logAudit } from './auth.ts';

export interface PaymentGatewayStatus {
  provider: 'razorpay';
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  webhookConfigured: boolean;
  keyIdPublic: string | null;
  message: string;
}

export function getPaymentGatewayStatus(): PaymentGatewayStatus {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';

  if (keyId && keySecret) {
    const isTest = keyId.startsWith('rzp_test_');
    return {
      provider: 'razorpay',
      configured: true,
      mode: isTest ? 'test' : 'live',
      webhookConfigured: Boolean(webhookSecret),
      keyIdPublic: keyId,
      message: isTest
        ? 'Razorpay Test Mode connected via server secrets.'
        : 'Razorpay Live Gateway connected via server secrets.',
    };
  }

  return {
    provider: 'razorpay',
    configured: false,
    mode: 'unconfigured',
    webhookConfigured: Boolean(webhookSecret),
    keyIdPublic: null,
    message:
      'Razorpay live credentials are not configured yet. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in server secrets to collect real payments. Until then, reservations can be placed on hold or tested in explicit Sandbox Verification Mode (never marked as live production payments).',
  };
}

export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string, secret: string): boolean {
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signatureHeader: string, webhookSecret: string): boolean {
  if (!webhookSecret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createRazorpayOrderForBooking(db: Database.Database, bookingId: number): Promise<{
  paymentId: number;
  orderId: string;
  amountPaise: number;
  currency: string;
  mode: 'live' | 'test' | 'sandbox_unconfigured';
  keyIdPublic: string | null;
  bookingReference: string;
}> {
  const booking = getBookingById(db, bookingId);
  if (!booking) throw new BookingError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  if (booking.status === 'cancelled' || booking.status === 'refunded') {
    throw new BookingError('Cannot create payment order for a cancelled booking.', 400, 'BOOKING_CANCELLED');
  }

  const amountDue = Math.max(0, booking.deposit_due_paise - booking.amount_paid_paise);
  if (amountDue <= 0) {
    throw new BookingError('No payable balance remains on this reservation.', 400, 'NO_BALANCE_DUE');
  }

  const gw = getPaymentGatewayStatus();
  let orderId: string;
  let mode: 'live' | 'test' | 'sandbox_unconfigured' = 'sandbox_unconfigured';

  if (gw.configured && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    // Real server-to-server Razorpay Orders API call
    const authHeader = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountDue,
        currency: booking.currency || 'INR',
        receipt: booking.booking_reference,
        notes: {
          booking_id: String(booking.id),
          booking_reference: booking.booking_reference,
        },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new BookingError(`Razorpay order creation failed: ${errText}`, 502, 'GATEWAY_ERROR');
    }
    const orderData = (await resp.json()) as { id: string };
    orderId = orderData.id;
    mode = gw.mode === 'live' ? 'live' : 'test';
  } else {
    // Explicit sandbox order ID when live keys are not yet onboarded
    orderId = `order_sandbox_${crypto.randomBytes(6).toString('hex')}`;
    mode = 'sandbox_unconfigured';
  }

  const paymentRowId = db
    .prepare(
      `INSERT INTO payments (booking_id, provider, provider_order_id, amount_paise, currency, status, mode, metadata_json)
       VALUES (?, 'razorpay', ?, ?, ?, 'order_created', ?, ?)`
    )
    .run(
      booking.id,
      orderId,
      amountDue,
      booking.currency || 'INR',
      mode,
      JSON.stringify({ booking_reference: booking.booking_reference })
    ).lastInsertRowid as number;

  db.prepare(`UPDATE bookings SET payment_status = 'order_created', updated_at = datetime('now') WHERE id = ?`).run(booking.id);

  logAudit({
    actorType: 'guest',
    actorEmail: booking.guest_email,
    action: 'payment.order_created',
    entityType: 'payment',
    entityId: paymentRowId,
    details: { orderId, amountPaise: amountDue, mode },
  });

  return {
    paymentId: paymentRowId,
    orderId,
    amountPaise: amountDue,
    currency: booking.currency || 'INR',
    mode,
    keyIdPublic: gw.keyIdPublic,
    bookingReference: booking.booking_reference,
  };
}

/**
 * Verifies a Razorpay payment signature strictly on the server.
 * Never trusts browser-supplied payment status without cryptographic HMAC verification.
 */
export function verifyAndCaptureRazorpayPayment(
  db: Database.Database,
  params: {
    bookingId: number;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
    method?: string;
  }
) {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!secret) {
    throw new BookingError(
      'Razorpay server credentials are not configured. Live payment verification requires RAZORPAY_KEY_SECRET.',
      503,
      'GATEWAY_NOT_CONFIGURED'
    );
  }

  const payment = db
    .prepare(`SELECT * FROM payments WHERE provider_order_id = ? AND booking_id = ?`)
    .get(params.razorpayOrderId, params.bookingId) as any;
  if (!payment) {
    throw new BookingError('Matching payment order was not found on the server.', 404, 'ORDER_NOT_FOUND');
  }

  if (payment.status === 'captured') {
    return { alreadyCaptured: true, booking: getBookingById(db, params.bookingId)! };
  }

  const valid = verifyRazorpaySignature(
    params.razorpayOrderId,
    params.razorpayPaymentId,
    params.razorpaySignature,
    secret
  );
  if (!valid) {
    db.prepare(`UPDATE payments SET status = 'failed', updated_at = datetime('now') WHERE id = ?`).run(payment.id);
    db.prepare(`UPDATE bookings SET status = 'payment_failed', payment_status = 'failed', updated_at = datetime('now') WHERE id = ?`).run(params.bookingId);
    throw new BookingError('Payment signature verification failed. Booking was not confirmed.', 400, 'INVALID_SIGNATURE');
  }

  db.prepare(
    `UPDATE payments SET provider_payment_id = ?, provider_signature = ?, method = ?, status = 'captured', updated_at = datetime('now') WHERE id = ?`
  ).run(params.razorpayPaymentId, params.razorpaySignature, params.method || 'razorpay', payment.id);

  const updatedBooking = confirmBookingAfterPayment(db, params.bookingId, payment.amount_paise);

  logAudit({
    actorType: 'system',
    action: 'payment.verified_captured',
    entityType: 'booking',
    entityId: params.bookingId,
    details: { orderId: params.razorpayOrderId, paymentId: params.razorpayPaymentId, amountPaise: payment.amount_paise },
  });

  return { alreadyCaptured: false, booking: updatedBooking };
}

/**
 * Idempotent signed webhook processor for Razorpay events.
 */
export function processSignedRazorpayWebhook(
  db: Database.Database,
  params: {
    rawBody: string;
    signatureHeader: string;
    eventId: string;
    webhookSecret?: string;
  }
): { duplicate: boolean; eventType: string; handled: boolean } {
  const secret = params.webhookSecret ?? process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? '';
  if (!secret) {
    throw new BookingError('RAZORPAY_WEBHOOK_SECRET is not configured on the server.', 503, 'WEBHOOK_SECRET_MISSING');
  }

  const sigOk = verifyRazorpayWebhookSignature(params.rawBody, params.signatureHeader, secret);
  if (!sigOk) {
    throw new BookingError('Invalid Razorpay webhook signature.', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const payload = JSON.parse(params.rawBody) as any;
  const eventType = String(payload.event || 'unknown');
  const eventId = params.eventId || crypto.createHash('sha256').update(params.rawBody).digest('hex');

  const tx = db.transaction(() => {
    const existing = db.prepare(`SELECT id FROM payment_webhook_events WHERE event_id = ?`).get(eventId);
    if (existing) {
      return { duplicate: true, eventType, handled: false };
    }

    db.prepare(
      `INSERT INTO payment_webhook_events (provider, event_id, event_type, signature_verified, payload_json)
       VALUES ('razorpay', ?, ?, 1, ?)`
    ).run(eventId, eventType, params.rawBody);

    if (eventType === 'payment.captured') {
      const entity = payload?.payload?.payment?.entity;
      const orderId = entity?.order_id;
      const paymentId = entity?.id;
      const amount = Number(entity?.amount || 0);
      if (orderId) {
        const payment = db.prepare(`SELECT * FROM payments WHERE provider_order_id = ?`).get(orderId) as any;
        if (payment && payment.status !== 'captured') {
          db.prepare(
            `UPDATE payments SET provider_payment_id = ?, method = ?, status = 'captured', updated_at = datetime('now') WHERE id = ?`
          ).run(paymentId || null, entity?.method || 'razorpay', payment.id);
          confirmBookingAfterPayment(db, payment.booking_id, amount || payment.amount_paise);
        }
      }
      return { duplicate: false, eventType, handled: true };
    }

    if (eventType === 'payment.failed') {
      const entity = payload?.payload?.payment?.entity;
      const orderId = entity?.order_id;
      if (orderId) {
        const payment = db.prepare(`SELECT * FROM payments WHERE provider_order_id = ?`).get(orderId) as any;
        if (payment && payment.status !== 'captured') {
          db.prepare(`UPDATE payments SET status = 'failed', updated_at = datetime('now') WHERE id = ?`).run(payment.id);
          db.prepare(
            `UPDATE bookings SET status = 'payment_failed', payment_status = 'failed', updated_at = datetime('now') WHERE id = ?`
          ).run(payment.booking_id);
        }
      }
      return { duplicate: false, eventType, handled: true };
    }

    if (eventType === 'refund.processed') {
      const entity = payload?.payload?.refund?.entity;
      const providerRefundId = entity?.id;
      if (providerRefundId) {
        const refund = db.prepare(`SELECT * FROM refunds WHERE provider_refund_id = ?`).get(providerRefundId) as any;
        if (refund) {
          db.prepare(`UPDATE refunds SET status = 'processed', updated_at = datetime('now') WHERE id = ?`).run(refund.id);
          const booking = db.prepare(`SELECT * FROM bookings WHERE id = ?`).get(refund.booking_id) as any;
          if (booking) {
            const refundedTotal = (
              db.prepare(`SELECT COALESCE(SUM(amount_paise), 0) as s FROM refunds WHERE booking_id = ? AND status = 'processed'`).get(booking.id) as { s: number }
            ).s;
            const nextStatus = refundedTotal >= booking.amount_paid_paise ? 'refunded' : 'partially_refunded';
            db.prepare(`UPDATE bookings SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?`).run(
              nextStatus,
              nextStatus,
              booking.id
            );
          }
        }
      }
      return { duplicate: false, eventType, handled: true };
    }

    return { duplicate: false, eventType, handled: false };
  });

  return tx.immediate();
}
