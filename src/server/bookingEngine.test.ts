import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { createDatabase } from './db';
import {
  confirmBookingAfterPayment,
  createBookingFromHold,
  createInventoryHold,
  createManualAdminBooking,
  deleteReservation,
  ensureDailyInventoryRow,
  lookupGuestBooking,
  modifyConfirmedBooking,
  releaseExpiredHolds,
  searchAvailability,
  transitionBookingStatus,
} from './bookingEngine';
import { processSignedRazorpayWebhook } from './payments';

function makeTestDb() {
  return createDatabase(':memory:');
}

test('normal reservation, confirmation, and guest ownership lookup succeed; wrong email cannot access booking', () => {
  const db = makeTestDb();
  const avail = searchAvailability(db, {
    checkIn: '2027-06-10',
    checkOut: '2027-06-12',
    roomsCount: 1,
    adults: 2,
    children: 0,
    hotelToday: '2027-01-01',
  });
  assert.ok(avail.options.length >= 3);
  const firstCat = avail.options[0].category;
  const firstPlan = avail.options[0].ratePlans[0].plan;

  const hold = createInventoryHold(db, {
    roomCategoryId: firstCat.id,
    ratePlanId: firstPlan.id,
    checkIn: '2027-06-10',
    checkOut: '2027-06-12',
    roomsCount: 1,
    adults: 2,
    children: 0,
    hotelToday: '2027-01-01',
  });

  const invHeld = ensureDailyInventoryRow(db, firstCat.id, '2027-06-10');
  assert.equal(invHeld.held_count, 1);

  const booking = createBookingFromHold(db, {
    holdId: hold.holdId,
    guest: { fullName: 'Aarav Sharma', email: 'aarav@example.com', phone: '+919876543210', country: 'India' },
  });
  assert.equal(booking.status, 'pending_payment');

  const confirmed = confirmBookingAfterPayment(db, booking.id, booking.grand_total_paise);
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(confirmed.payment_status, 'captured');

  const invConfirmed = ensureDailyInventoryRow(db, firstCat.id, '2027-06-10');
  assert.equal(invConfirmed.held_count, 0);
  assert.equal(invConfirmed.confirmed_count, 1);

  // Guest ownership verification
  const found = lookupGuestBooking(db, confirmed.booking_reference, 'aarav@example.com');
  assert.ok(found);
  assert.equal(found!.id, confirmed.id);

  const intruder = lookupGuestBooking(db, confirmed.booking_reference, 'other@example.com');
  assert.equal(intruder, null);
});

test('two simultaneous booking attempts for the final available room allow only one winner (zero double-booking)', () => {
  const db = makeTestDb();
  // Suite category (id 2) has 2 physical rooms; reserve 1 so only 1 remains
  const suiteId = 2;
  const planId = 1;

  createInventoryHold(db, {
    roomCategoryId: suiteId,
    ratePlanId: planId,
    checkIn: '2027-07-01',
    checkOut: '2027-07-03',
    roomsCount: 1,
    adults: 2,
    children: 0,
    hotelToday: '2027-01-01',
  });

  const beforeRace = ensureDailyInventoryRow(db, suiteId, '2027-07-01');
  assert.equal(beforeRace.available_count, 1);

  // Two competing guests attempt to acquire the final remaining suite simultaneously
  const results = [1, 2].map(() => {
    try {
      const h = createInventoryHold(db, {
        roomCategoryId: suiteId,
        ratePlanId: planId,
        checkIn: '2027-07-01',
        checkOut: '2027-07-03',
        roomsCount: 1,
        adults: 2,
        children: 0,
        hotelToday: '2027-01-01',
      });
      return { ok: true, holdId: h.holdId };
    } catch (err: any) {
      return { ok: false, code: err.code };
    }
  });

  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(results.filter((r) => !r.ok && r.code === 'INSUFFICIENT_INVENTORY').length, 1);

  const afterRace = ensureDailyInventoryRow(db, suiteId, '2027-07-01');
  assert.equal(afterRace.available_count, 0);
});

test('temporary hold expiry releases inventory safely', () => {
  const db = makeTestDb();
  const t0 = new Date('2027-01-01T10:00:00.000Z');
  const hold = createInventoryHold(db, {
    roomCategoryId: 2,
    ratePlanId: 1,
    checkIn: '2027-08-10',
    checkOut: '2027-08-12',
    roomsCount: 2,
    adults: 4,
    children: 0,
    hotelToday: '2027-01-01',
    now: t0,
  });

  assert.equal(ensureDailyInventoryRow(db, 2, '2027-08-10').available_count, 0);

  // Fast-forward 20 minutes past expiry
  const tAfter = new Date('2027-01-01T10:20:00.000Z');
  const released = releaseExpiredHolds(db, tAfter.toISOString());
  assert.equal(released, 1);
  assert.equal(ensureDailyInventoryRow(db, 2, '2027-08-10').available_count, 2);

  // Expired hold cannot be checked out
  assert.throws(
    () =>
      createBookingFromHold(db, {
        holdId: hold.holdId,
        guest: { fullName: 'Late Guest', email: 'late@example.com', phone: '+919000000001', country: 'India' },
        now: tAfter,
      }),
    /no longer active/i
  );
});

test('maintenance-blocked inventory reduces sellable capacity and rejects overbooking', () => {
  const db = makeTestDb();
  ensureDailyInventoryRow(db, 2, '2027-09-05');
  db.prepare(`UPDATE daily_inventory SET maintenance_count = 2 WHERE room_category_id = 2 AND date = '2027-09-05'`).run();

  assert.throws(
    () =>
      createInventoryHold(db, {
        roomCategoryId: 2,
        ratePlanId: 1,
        checkIn: '2027-09-05',
        checkOut: '2027-09-06',
        roomsCount: 1,
        adults: 2,
        children: 0,
        hotelToday: '2027-01-01',
      }),
    /Insufficient availability/i
  );
});

test('signed Razorpay webhook confirms payment once and handles duplicate webhook idempotently', () => {
  const db = makeTestDb();
  const hold = createInventoryHold(db, {
    roomCategoryId: 1,
    ratePlanId: 1,
    checkIn: '2027-10-01',
    checkOut: '2027-10-03',
    roomsCount: 1,
    adults: 2,
    children: 0,
    hotelToday: '2027-01-01',
  });
  const booking = createBookingFromHold(db, {
    holdId: hold.holdId,
    guest: { fullName: 'Meera Nair', email: 'meera@example.com', phone: '+919111111111', country: 'India' },
  });

  db.prepare(
    `INSERT INTO payments (booking_id, provider, provider_order_id, amount_paise, currency, status, mode)
     VALUES (?, 'razorpay', 'order_test_123', ?, 'INR', 'order_created', 'test')`
  ).run(booking.id, booking.grand_total_paise);

  const secret = 'test_webhook_secret_xyz';
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_test_999', order_id: 'order_test_123', amount: booking.grand_total_paise, method: 'upi' } } },
  });
  const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  // Tampered signature rejected
  assert.throws(
    () => processSignedRazorpayWebhook(db, { rawBody, signatureHeader: 'bad_sig', eventId: 'evt_1', webhookSecret: secret }),
    /Invalid Razorpay webhook signature/i
  );

  // First valid delivery confirms booking
  const first = processSignedRazorpayWebhook(db, { rawBody, signatureHeader: sig, eventId: 'evt_1', webhookSecret: secret });
  assert.equal(first.duplicate, false);
  assert.equal(first.handled, true);
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-10-01').confirmed_count, 1);

  // Duplicate webhook is harmless & does not double-count inventory
  const second = processSignedRazorpayWebhook(db, { rawBody, signatureHeader: sig, eventId: 'evt_1', webhookSecret: secret });
  assert.equal(second.duplicate, true);
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-10-01').confirmed_count, 1);
});

test('admin manual reservation, modification with inventory revalidation, and cancellation release inventory', () => {
  const db = makeTestDb();
  const manual = createManualAdminBooking(db, {
    roomCategoryId: 1,
    ratePlanId: 2,
    checkIn: '2027-11-10',
    checkOut: '2027-11-12',
    roomsCount: 1,
    adults: 2,
    children: 0,
    guest: { fullName: 'Walk-in Guest', email: 'walkin@example.com', phone: '+919222222222', country: 'India' },
    confirmImmediately: true,
    hotelToday: '2027-01-01',
  });
  assert.equal(manual.status, 'confirmed');
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-11-10').confirmed_count, 1);

  // Modify dates from Nov 10-12 to Nov 15-17
  const modified = modifyConfirmedBooking(db, manual.id, {
    checkIn: '2027-11-15',
    checkOut: '2027-11-17',
    roomsCount: 1,
    adults: 2,
    children: 0,
    hotelToday: '2027-01-01',
  });
  assert.equal(modified.check_in, '2027-11-15');
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-11-10').confirmed_count, 0);
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-11-15').confirmed_count, 1);

  // Cancel releases confirmed inventory and forbids invalid backward transitions
  const cancelled = transitionBookingStatus(db, manual.id, 'cancelled', { reason: 'Guest plans changed' });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-11-15').confirmed_count, 0);

  assert.throws(() => transitionBookingStatus(db, manual.id, 'confirmed'), /Invalid status transition/i);
});

test('deleteReservation permanently removes booking records and releases confirmed or held inventory', () => {
  const db = makeTestDb();
  // 1. Confirmed manual reservation releases confirmed_count on deletion
  const confirmed = createManualAdminBooking(db, {
    roomCategoryId: 1,
    ratePlanId: 1,
    checkIn: '2027-12-01',
    checkOut: '2027-12-03',
    roomsCount: 1,
    adults: 2,
    children: 0,
    guest: { fullName: 'Delete Test Confirmed', email: 'del1@example.com', phone: '+919333333333', country: 'India' },
    confirmImmediately: true,
    hotelToday: '2027-01-01',
  });
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-12-01').confirmed_count, 1);

  const deletedConfirmed = deleteReservation(db, confirmed.id);
  assert.equal(deletedConfirmed.booking_reference, confirmed.booking_reference);
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-12-01').confirmed_count, 0);
  assert.equal(ensureDailyInventoryRow(db, 1, '2027-12-02').confirmed_count, 0);
  assert.throws(() => deleteReservation(db, confirmed.id), /not found/i);

  // 2. Unpaid booking linked to active hold releases held_count on deletion
  const hold = createInventoryHold(db, {
    roomCategoryId: 2,
    ratePlanId: 1,
    checkIn: '2027-12-05',
    checkOut: '2027-12-06',
    roomsCount: 1,
    adults: 2,
    children: 0,
    hotelToday: '2027-01-01',
  });
  const pending = createBookingFromHold(db, {
    holdId: hold.holdId,
    guest: { fullName: 'Delete Test Hold', email: 'del2@example.com', phone: '+919444444444', country: 'India' },
  });
  assert.equal(ensureDailyInventoryRow(db, 2, '2027-12-05').held_count, 1);

  deleteReservation(db, pending.id);
  assert.equal(ensureDailyInventoryRow(db, 2, '2027-12-05').held_count, 0);
});
