import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { clearDemoData, getDb, getUploadsDir, seedDemoCatalog } from '../db.ts';
import {
  clearSessionCookie,
  getStaffFromRequest,
  hashPassword,
  logAudit,
  rateLimit,
  requireStaff,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type StaffRequest,
} from '../auth.ts';
import {
  BookingError,
  confirmBookingAfterPayment,
  createManualAdminBooking,
  deleteReservation,
  ensureDailyInventoryRow,
  getBookingById,
  getSettings,
  hydratePromotion,
  hydrateRoomCategory,
  modifyConfirmedBooking,
  releaseExpiredHolds,
  transitionBookingStatus,
} from '../bookingEngine.ts';
import { addDaysISO, calculateStayPrice, getHotelTodayISO } from '../pricing.ts';
import { getPaymentGatewayStatus } from '../payments.ts';
import { ROLE_PERMISSIONS, type BookingStatus, type DailyRateRule, type RatePlan, type StaffRole } from '../../shared/types.ts';

export const adminRouter = Router();

// Setup secure upload directory for Media Library
const uploadsDir = getUploadsDir();

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext) ? ext : '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WebP, and AVIF images are permitted.'));
    }
    cb(null, true);
  },
});

// ======================== AUTH & BOOTSTRAP ========================

adminRouter.get('/api/admin/auth/status', (req, res) => {
  const db = getDb();
  const count = (db.prepare(`SELECT COUNT(*) as c FROM staff_users`).get() as { c: number }).c;
  const staff = getStaffFromRequest(req);
  res.json({
    needsBootstrap: count === 0,
    bootstrapTokenRequired: Boolean(process.env.ADMIN_BOOTSTRAP_TOKEN?.trim()),
    authenticated: Boolean(staff),
    staff,
    permissions: staff ? ROLE_PERMISSIONS[staff.role] : [],
  });
});

// Secure First-Administrator Bootstrap (ONLY works when zero staff exist; no hardcoded credentials)
const bootstrapSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  bootstrapToken: z.string().optional(),
});

adminRouter.post('/api/admin/auth/bootstrap', rateLimit('admin_bootstrap', 5, 15 * 60 * 1000), (req, res) => {
  const db = getDb();
  const count = (db.prepare(`SELECT COUNT(*) as c FROM staff_users`).get() as { c: number }).c;
  if (count > 0) {
    return res.status(403).json({ error: 'Administrator bootstrap is disabled because staff accounts already exist.' });
  }
  const parsed = bootstrapSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bootstrap details.' });
  }
  const requiredToken = process.env.ADMIN_BOOTSTRAP_TOKEN?.trim();
  if (requiredToken && parsed.data.bootstrapToken !== requiredToken) {
    return res.status(403).json({ error: 'Invalid bootstrap token.' });
  }

  const hash = hashPassword(parsed.data.password);
  const email = parsed.data.email.toLowerCase();
  const id = db
    .prepare(`INSERT INTO staff_users (name, email, password_hash, role, is_active, last_login_at) VALUES (?, ?, ?, 'OWNER', 1, datetime('now'))`)
    .run(parsed.data.name, email, hash).lastInsertRowid as number;

  const token = signSessionToken({ uid: id, email, role: 'OWNER' });
  setSessionCookie(res, token, req);

  logAudit({
    actorType: 'staff',
    actorId: id,
    actorEmail: email,
    action: 'staff.owner_bootstrapped',
    entityType: 'staff_user',
    entityId: id,
  });

  const staff = db.prepare(`SELECT id, name, email, role, is_active, created_at, last_login_at FROM staff_users WHERE id = ?`).get(id);
  res.status(201).json({ staff, permissions: ROLE_PERMISSIONS.OWNER });
});

adminRouter.post('/api/admin/auth/login', rateLimit('admin_login', 12, 10 * 60 * 1000), (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a valid email and password.' });

  const db = getDb();
  const user = db
    .prepare(`SELECT * FROM staff_users WHERE LOWER(email) = LOWER(?)`)
    .get(parsed.data.email) as any;

  if (!user || !user.is_active || !verifyPassword(parsed.data.password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password, or account inactive.' });
  }

  db.prepare(`UPDATE staff_users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);
  const token = signSessionToken({ uid: user.id, email: user.email, role: user.role as StaffRole });
  setSessionCookie(res, token, req);

  logAudit({
    actorType: 'staff',
    actorId: user.id,
    actorEmail: user.email,
    action: 'staff.login',
    entityType: 'staff_user',
    entityId: user.id,
  });

  const { password_hash: _ignored, ...safeStaff } = user;
  res.json({ staff: safeStaff, permissions: ROLE_PERMISSIONS[user.role as StaffRole] });
});

adminRouter.post('/api/admin/auth/logout', (req, res) => {
  const staff = getStaffFromRequest(req);
  if (staff) {
    logAudit({ actorType: 'staff', actorId: staff.id, actorEmail: staff.email, action: 'staff.logout', entityType: 'staff_user', entityId: staff.id });
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ======================== DASHBOARD OVERVIEW & ANALYTICS ========================

adminRouter.get('/api/admin/overview', requireStaff('dashboard:read'), (req, res) => {
  const db = getDb();
  releaseExpiredHolds(db);
  const settings = getSettings(db);
  const today = getHotelTodayISO(settings.timezone || 'Asia/Kolkata');
  const rangeDays = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const startDate = addDaysISO(today, -(rangeDays - 1));

  // Total sellable physical rooms (strictly excludes maintenance & inactive rooms)
  const sellableRoomsCount = (
    db.prepare(`SELECT COUNT(*) as c FROM physical_rooms WHERE status = 'active'`).get() as { c: number }
  ).c;
  const maintenanceRoomsCount = (
    db.prepare(`SELECT COUNT(*) as c FROM physical_rooms WHERE status = 'maintenance'`).get() as { c: number }
  ).c;

  const arrivalsToday = db
    .prepare(
      `SELECT b.*, g.full_name as guest_name, rc.name as room_category_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       WHERE b.check_in = ? AND b.status IN ('confirmed', 'partially_paid')
       ORDER BY b.id DESC`
    )
    .all(today);

  const departuresToday = db
    .prepare(
      `SELECT b.*, g.full_name as guest_name, rc.name as room_category_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       WHERE b.check_out = ? AND b.status IN ('confirmed', 'partially_paid', 'completed')
       ORDER BY b.id DESC`
    )
    .all(today);

  const occupiedTonight = (
    db
      .prepare(
        `SELECT COALESCE(SUM(rooms_count), 0) as c FROM bookings
         WHERE check_in <= ? AND check_out > ? AND status IN ('confirmed', 'partially_paid')`
      )
      .get(today, today) as { c: number }
  ).c;

  const confirmedCount = (
    db.prepare(`SELECT COUNT(*) as c FROM bookings WHERE status IN ('confirmed', 'partially_paid')`).get() as { c: number }
  ).c;
  const pendingCount = (
    db.prepare(`SELECT COUNT(*) as c FROM bookings WHERE status IN ('pending_payment', 'payment_processing', 'cancellation_requested')`).get() as { c: number }
  ).c;

  // Period metrics: Occupancy = occupied room nights / sellable room nights; ADR = room revenue / sold room nights; RevPAR = room revenue / sellable room nights
  const periodBookings = db
    .prepare(
      `SELECT check_in, check_out, nights, rooms_count, room_subtotal_paise, grand_total_paise, amount_paid_paise, channel, room_category_id, created_at
       FROM bookings
       WHERE status IN ('confirmed', 'partially_paid', 'completed') AND DATE(created_at) >= ?`
    )
    .all(startDate) as any[];

  const totalSellableRoomNights = sellableRoomsCount * rangeDays;
  const soldRoomNights = periodBookings.reduce((sum, b) => sum + b.nights * b.rooms_count, 0);
  const roomRevenuePaise = periodBookings.reduce((sum, b) => sum + b.room_subtotal_paise, 0);
  const totalRevenuePaise = periodBookings.reduce((sum, b) => sum + b.grand_total_paise, 0);
  const collectedPaise = periodBookings.reduce((sum, b) => sum + b.amount_paid_paise, 0);

  const occupancyPct = totalSellableRoomNights > 0 ? Number(((soldRoomNights / totalSellableRoomNights) * 100).toFixed(1)) : 0;
  const adrPaise = soldRoomNights > 0 ? Math.round(roomRevenuePaise / soldRoomNights) : 0;
  const revparPaise = totalSellableRoomNights > 0 ? Math.round(roomRevenuePaise / totalSellableRoomNights) : 0;

  // Daily trend series for the last 14 days (strictly database-derived)
  const trendDays = 14;
  const trends = [];
  for (let i = trendDays - 1; i >= 0; i--) {
    const d = addDaysISO(today, -i);
    const occ = (
      db
        .prepare(
          `SELECT COALESCE(SUM(rooms_count), 0) as c FROM bookings
           WHERE check_in <= ? AND check_out > ? AND status IN ('confirmed', 'partially_paid', 'completed')`
        )
        .get(d, d) as { c: number }
    ).c;
    const revRow = db
      .prepare(
        `SELECT COUNT(*) as bookings, COALESCE(SUM(grand_total_paise), 0) as rev
         FROM bookings
         WHERE DATE(created_at) = ? AND status NOT IN ('cancelled', 'payment_failed')`
      )
      .get(d) as { bookings: number; rev: number };
    trends.push({
      date: d.slice(5),
      fullDate: d,
      occupancyPct: sellableRoomsCount > 0 ? Math.round((occ / sellableRoomsCount) * 100) : 0,
      bookings: revRow.bookings,
      revenueInr: Math.round(revRow.rev / 100),
    });
  }

  const categoryPerformance = db
    .prepare(
      `SELECT rc.name, COUNT(b.id) as bookings, COALESCE(SUM(b.grand_total_paise), 0) as revenue_paise
       FROM room_categories rc
       LEFT JOIN bookings b ON b.room_category_id = rc.id AND b.status IN ('confirmed', 'partially_paid', 'completed')
       WHERE rc.status != 'archived'
       GROUP BY rc.id`
    )
    .all();

  const channelMix = db
    .prepare(
      `SELECT channel, COUNT(*) as count, COALESCE(SUM(grand_total_paise), 0) as revenue_paise
       FROM bookings
       WHERE status NOT IN ('cancelled', 'payment_failed')
       GROUP BY channel`
    )
    .all();

  const recentBookings = db
    .prepare(
      `SELECT b.*, g.full_name as guest_name, g.email as guest_email, rc.name as room_category_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       ORDER BY b.id DESC LIMIT 10`
    )
    .all();

  const upcomingArrivals = db
    .prepare(
      `SELECT b.*, g.full_name as guest_name, rc.name as room_category_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       WHERE b.check_in >= ? AND b.status IN ('confirmed', 'partially_paid', 'pending_payment')
       ORDER BY b.check_in ASC LIMIT 8`
    )
    .all(today);

  res.json({
    today,
    kpis: {
      arrivalsToday: arrivalsToday.length,
      departuresToday: departuresToday.length,
      occupiedTonight,
      availableTonight: Math.max(0, sellableRoomsCount - occupiedTonight),
      sellableRoomsCount,
      maintenanceRoomsCount,
      confirmedCount,
      pendingCount,
      occupancyPct,
      adrPaise,
      revparPaise,
      totalRevenuePaise,
      collectedPaise,
    },
    trends,
    categoryPerformance,
    channelMix,
    recentBookings,
    upcomingArrivals,
    paymentGateway: getPaymentGatewayStatus(),
  });
});

// ======================== RESERVATIONS ========================

adminRouter.get('/api/admin/reservations', requireStaff('reservations:read'), (req, res) => {
  const db = getDb();
  releaseExpiredHolds(db);
  const { q, status, paymentStatus, dateFrom, dateTo } = req.query as Record<string, string | undefined>;
  const where: string[] = ['1=1'];
  const params: any[] = [];

  if (q && q.trim()) {
    where.push(`(UPPER(b.booking_reference) LIKE UPPER(?) OR LOWER(g.full_name) LIKE LOWER(?) OR LOWER(g.email) LIKE LOWER(?))`);
    const like = `%${q.trim()}%`;
    params.push(like, like, like);
  }
  if (status && status !== 'all') {
    where.push(`b.status = ?`);
    params.push(status);
  }
  if (paymentStatus && paymentStatus !== 'all') {
    where.push(`b.payment_status = ?`);
    params.push(paymentStatus);
  }
  if (dateFrom) {
    where.push(`b.check_in >= ?`);
    params.push(dateFrom);
  }
  if (dateTo) {
    where.push(`b.check_out <= ?`);
    params.push(dateTo);
  }

  const rows = db
    .prepare(
      `SELECT b.*,
        g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone, g.country as guest_country,
        rc.name as room_category_name, rp.name as rate_plan_name
       FROM bookings b
       JOIN guests g ON g.id = b.guest_id
       JOIN room_categories rc ON rc.id = b.room_category_id
       JOIN rate_plans rp ON rp.id = b.rate_plan_id
       WHERE ${where.join(' AND ')}
       ORDER BY b.id DESC LIMIT 200`
    )
    .all(...params);

  res.json({ reservations: rows });
});

adminRouter.get('/api/admin/reservations/:id', requireStaff('reservations:read'), (req, res) => {
  const db = getDb();
  const booking = getBookingById(db, Number(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Reservation not found.' });
  const payments = db.prepare(`SELECT * FROM payments WHERE booking_id = ? ORDER BY id DESC`).all(booking.id);
  const refunds = db.prepare(`SELECT * FROM refunds WHERE booking_id = ? ORDER BY id DESC`).all(booking.id);
  const cancellations = db.prepare(`SELECT * FROM cancellation_records WHERE booking_id = ? ORDER BY id DESC`).all(booking.id);
  const notifications = db.prepare(`SELECT * FROM notification_logs WHERE booking_id = ? ORDER BY id DESC`).all(booking.id);
  const audits = db
    .prepare(`SELECT * FROM audit_logs WHERE entity_type = 'booking' AND entity_id = ? ORDER BY id DESC LIMIT 40`)
    .all(String(booking.id));
  res.json({ booking, payments, refunds, cancellations, notifications, audits });
});

adminRouter.post('/api/admin/reservations/manual', requireStaff('reservations:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    roomCategoryId: z.coerce.number().int().positive(),
    ratePlanId: z.coerce.number().int().positive(),
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    roomsCount: z.coerce.number().int().min(1).max(20),
    adults: z.coerce.number().int().min(1).max(40),
    children: z.coerce.number().int().min(0).max(20),
    guest: z.object({
      fullName: z.string().trim().min(2),
      email: z.string().trim().email(),
      phone: z.string().trim().min(6),
      country: z.string().trim().default('India'),
    }),
    channel: z.string().default('front_desk'),
    confirmImmediately: z.boolean().default(true),
    amountPaidPaise: z.coerce.number().int().min(0).default(0),
    staffNotes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid manual booking data.' });

  try {
    const db = getDb();
    const booking = createManualAdminBooking(db, parsed.data);
    logAudit({
      actorType: 'staff',
      actorId: req.staff!.id,
      actorEmail: req.staff!.email,
      action: 'booking.manual_created',
      entityType: 'booking',
      entityId: booking.id,
      details: { bookingReference: booking.booking_reference, channel: parsed.data.channel },
    });
    res.status(201).json({ booking });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

adminRouter.patch('/api/admin/reservations/:id/status', requireStaff('reservations:write'), (req: StaffRequest, res) => {
  const bookingId = Number(req.params.id);
  const { status, reason, staffNotes, recordOfflinePaymentPaise } = req.body as {
    status?: BookingStatus;
    reason?: string;
    staffNotes?: string;
    recordOfflinePaymentPaise?: number;
  };
  try {
    const db = getDb();
    let updated = getBookingById(db, bookingId);
    if (!updated) return res.status(404).json({ error: 'Reservation not found.' });

    if (typeof staffNotes === 'string') {
      db.prepare(`UPDATE bookings SET staff_notes = ?, updated_at = datetime('now') WHERE id = ?`).run(staffNotes, bookingId);
    }

    if (status === 'confirmed' && (updated.status === 'pending_payment' || updated.status === 'payment_processing')) {
      updated = confirmBookingAfterPayment(db, bookingId, Number(recordOfflinePaymentPaise || 0), { allowDirectAdminConfirm: true });
    } else if (status) {
      updated = transitionBookingStatus(db, bookingId, status, {
        reason,
        actor: 'staff',
        staffId: req.staff!.id,
      });
    } else {
      updated = getBookingById(db, bookingId)!;
    }

    logAudit({
      actorType: 'staff',
      actorId: req.staff!.id,
      actorEmail: req.staff!.email,
      action: 'booking.status_updated',
      entityType: 'booking',
      entityId: bookingId,
      details: { status: updated.status, reason, recordOfflinePaymentPaise },
    });

    res.json({ booking: updated });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

adminRouter.patch('/api/admin/reservations/:id/modify', requireStaff('reservations:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    roomsCount: z.coerce.number().int().min(1).max(20),
    adults: z.coerce.number().int().min(1).max(40),
    children: z.coerce.number().int().min(0).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid modification fields.' });

  try {
    const db = getDb();
    const updated = modifyConfirmedBooking(db, Number(req.params.id), parsed.data);
    logAudit({
      actorType: 'staff',
      actorId: req.staff!.id,
      actorEmail: req.staff!.email,
      action: 'booking.modified',
      entityType: 'booking',
      entityId: updated.id,
      details: parsed.data,
    });
    res.json({ booking: updated });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

// Refund workflow (honest: records pending refund until payment gateway confirms)
adminRouter.post('/api/admin/reservations/:id/refund', requireStaff('reservations:refund'), (req: StaffRequest, res) => {
  const schema = z.object({
    amountPaise: z.coerce.number().int().positive(),
    reason: z.string().trim().min(3).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid refund amount and reason are required.' });

  const db = getDb();
  const booking = getBookingById(db, Number(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Reservation not found.' });
  if (parsed.data.amountPaise > booking.amount_paid_paise) {
    return res.status(400).json({ error: 'Refund amount cannot exceed total amount collected.' });
  }

  const refundId = db
    .prepare(
      `INSERT INTO refunds (booking_id, amount_paise, reason, status, initiated_by_staff_id)
       VALUES (?, ?, ?, 'pending_gateway_confirmation', ?)`
    )
    .run(booking.id, parsed.data.amountPaise, parsed.data.reason, req.staff!.id).lastInsertRowid;

  db.prepare(`UPDATE bookings SET status = 'refund_pending', payment_status = 'refund_pending', updated_at = datetime('now') WHERE id = ?`).run(
    booking.id
  );

  logAudit({
    actorType: 'staff',
    actorId: req.staff!.id,
    actorEmail: req.staff!.email,
    action: 'refund.initiated',
    entityType: 'booking',
    entityId: booking.id,
    details: { refundId, amountPaise: parsed.data.amountPaise, reason: parsed.data.reason },
  });

  res.status(201).json({
    ok: true,
    refundId,
    booking: getBookingById(db, booking.id),
    message:
      'Refund logged with status "pending_gateway_confirmation". Final refunded status updates only after Razorpay webhook confirmation or verified settlement.',
  });
});

adminRouter.delete('/api/admin/reservations/:id', requireStaff('reservations:refund'), (req: StaffRequest, res) => {
  const bookingId = Number(req.params.id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({ error: 'Valid booking ID is required.' });
  }
  try {
    const db = getDb();
    const deleted = deleteReservation(db, bookingId);
    logAudit({
      actorType: 'staff',
      actorId: req.staff!.id,
      actorEmail: req.staff!.email,
      action: 'booking.deleted',
      entityType: 'booking',
      entityId: bookingId,
      details: deleted,
    });
    res.json({ ok: true, deleted });
  } catch (err: any) {
    res.status(err instanceof BookingError ? err.statusCode : 400).json({ error: err.message });
  }
});

// ======================== ROOMS & PHYSICAL UNITS ========================

adminRouter.get('/api/admin/rooms', requireStaff('rooms:read'), (_req, res) => {
  const db = getDb();
  const categories = (db.prepare(`SELECT * FROM room_categories ORDER BY id ASC`).all() as any[]).map(hydrateRoomCategory);
  const physicalRooms = db.prepare(`SELECT * FROM physical_rooms ORDER BY room_category_id, room_number`).all();
  const amenities = db.prepare(`SELECT * FROM room_amenities ORDER BY category, name`).all();
  res.json({ categories, physicalRooms, amenities });
});

const roomCategorySchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(120),
  short_description: z.string().trim().min(4).max(280),
  description: z.string().trim().min(10).max(3000),
  category_type: z.string().trim().min(2).max(40),
  max_adults: z.coerce.number().int().min(1).max(12),
  max_children: z.coerce.number().int().min(0).max(10),
  max_guests: z.coerce.number().int().min(1).max(16),
  base_occupancy: z.coerce.number().int().min(1).max(12),
  bed_configuration: z.string().trim().min(2).max(120),
  size_sqm: z.coerce.number().int().min(10).max(500),
  bathroom_info: z.string().trim().max(400).default(''),
  view_label: z.string().trim().max(120).default(''),
  base_rate_paise: z.coerce.number().int().min(0),
  extra_adult_paise: z.coerce.number().int().min(0).default(0),
  child_charge_paise: z.coerce.number().int().min(0).default(0),
  main_image_url: z.string().trim().min(1),
  gallery_urls: z.array(z.string()).default([]),
  amenities: z.array(z.string()).default([]),
  policies: z.string().trim().max(1000).default(''),
  status: z.enum(['active', 'draft', 'archived']).default('active'),
  is_demo: z.coerce.number().int().min(0).max(1).default(0),
});

adminRouter.post('/api/admin/rooms', requireStaff('rooms:write'), (req: StaffRequest, res) => {
  const parsed = roomCategorySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid room category.' });
  const db = getDb();
  const d = parsed.data;
  try {
    const id = db
      .prepare(
        `INSERT INTO room_categories (
          slug, name, short_description, description, category_type,
          max_adults, max_children, max_guests, base_occupancy,
          bed_configuration, size_sqm, bathroom_info, view_label,
          base_rate_paise, extra_adult_paise, child_charge_paise,
          main_image_url, gallery_urls_json, amenities_json, policies, status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.slug, d.name, d.short_description, d.description, d.category_type,
        d.max_adults, d.max_children, d.max_guests, d.base_occupancy,
        d.bed_configuration, d.size_sqm, d.bathroom_info, d.view_label,
        d.base_rate_paise, d.extra_adult_paise, d.child_charge_paise,
        d.main_image_url, JSON.stringify(d.gallery_urls), JSON.stringify(d.amenities), d.policies, d.status, d.is_demo
      ).lastInsertRowid;

    logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'room_category.created', entityType: 'room_category', entityId: String(id), details: { name: d.name } });
    res.status(201).json({ id });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

adminRouter.put('/api/admin/rooms/:id', requireStaff('rooms:write'), (req: StaffRequest, res) => {
  const parsed = roomCategorySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid room category.' });
  const db = getDb();
  const d = parsed.data;
  const id = Number(req.params.id);
  db.prepare(
    `UPDATE room_categories SET
      slug=?, name=?, short_description=?, description=?, category_type=?,
      max_adults=?, max_children=?, max_guests=?, base_occupancy=?,
      bed_configuration=?, size_sqm=?, bathroom_info=?, view_label=?,
      base_rate_paise=?, extra_adult_paise=?, child_charge_paise=?,
      main_image_url=?, gallery_urls_json=?, amenities_json=?, policies=?, status=?, is_demo=?, updated_at=datetime('now')
     WHERE id=?`
  ).run(
    d.slug, d.name, d.short_description, d.description, d.category_type,
    d.max_adults, d.max_children, d.max_guests, d.base_occupancy,
    d.bed_configuration, d.size_sqm, d.bathroom_info, d.view_label,
    d.base_rate_paise, d.extra_adult_paise, d.child_charge_paise,
    d.main_image_url, JSON.stringify(d.gallery_urls), JSON.stringify(d.amenities), d.policies, d.status, d.is_demo, id
  );

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'room_category.updated', entityType: 'room_category', entityId: id, details: { name: d.name, baseRatePaise: d.base_rate_paise } });
  res.json({ ok: true });
});

adminRouter.post('/api/admin/physical-rooms', requireStaff('rooms:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    room_category_id: z.coerce.number().int().positive(),
    room_number: z.string().trim().min(1).max(20),
    floor: z.string().trim().max(20).default('1'),
    status: z.enum(['active', 'maintenance', 'inactive']).default('active'),
    notes: z.string().trim().max(300).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid physical room details.' });
  const db = getDb();
  try {
    const id = db
      .prepare(`INSERT INTO physical_rooms (room_category_id, room_number, floor, status, notes) VALUES (?, ?, ?, ?, ?)`)
      .run(parsed.data.room_category_id, parsed.data.room_number, parsed.data.floor, parsed.data.status, parsed.data.notes).lastInsertRowid;

    // Sync future daily_inventory capacity for this category
    syncFutureInventoryCapacity(db, parsed.data.room_category_id);
    logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'physical_room.created', entityType: 'physical_room', entityId: String(id), details: parsed.data });
    res.status(201).json({ id });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

adminRouter.patch('/api/admin/physical-rooms/:id', requireStaff('rooms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM physical_rooms WHERE id = ?`).get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Physical room not found.' });

  const status = req.body.status || existing.status;
  const notes = typeof req.body.notes === 'string' ? req.body.notes : existing.notes;
  db.prepare(`UPDATE physical_rooms SET status = ?, notes = ? WHERE id = ?`).run(status, notes, id);
  syncFutureInventoryCapacity(db, existing.room_category_id);

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'physical_room.updated', entityType: 'physical_room', entityId: id, details: { status, notes } });
  res.json({ ok: true });
});

function syncFutureInventoryCapacity(db: any, roomCategoryId: number) {
  const today = getHotelTodayISO();
  const row = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status != 'inactive' THEN 1 ELSE 0 END) as sellable_pool,
         SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) as maint_count
       FROM physical_rooms WHERE room_category_id = ?`
    )
    .get(roomCategoryId) as { sellable_pool: number | null; maint_count: number | null };

  db.prepare(
    `UPDATE daily_inventory
     SET total_capacity = ?, maintenance_count = ?, updated_at = datetime('now')
     WHERE room_category_id = ? AND date >= ?`
  ).run(row.sellable_pool ?? 0, row.maint_count ?? 0, roomCategoryId, today);
}

// ======================== INVENTORY CALENDAR ========================

adminRouter.get('/api/admin/inventory', requireStaff('inventory:read'), (req, res) => {
  const db = getDb();
  releaseExpiredHolds(db);
  const settings = getSettings(db);
  const startDate = (req.query.startDate as string) || getHotelTodayISO(settings.timezone || 'Asia/Kolkata');
  const days = Math.min(31, Math.max(7, Number(req.query.days) || 14));

  const categories = (db.prepare(`SELECT * FROM room_categories WHERE status != 'archived' ORDER BY id ASC`).all() as any[]).map(
    hydrateRoomCategory
  );
  const dates: string[] = [];
  for (let i = 0; i < days; i++) dates.push(addDaysISO(startDate, i));

  const matrix = categories.map((cat) => ({
    categoryId: cat.id,
    categoryName: cat.name,
    days: dates.map((d) => ensureDailyInventoryRow(db, cat.id, d)),
  }));

  res.json({ startDate, dates, matrix });
});

adminRouter.post('/api/admin/inventory/adjust', requireStaff('inventory:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    roomCategoryId: z.coerce.number().int().positive(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    blockedCount: z.coerce.number().int().min(0).max(50),
    maintenanceCount: z.coerce.number().int().min(0).max(50),
    forceAcknowledgeWarning: z.boolean().optional().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid inventory adjustment.' });

  const db = getDb();
  const inv = ensureDailyInventoryRow(db, parsed.data.roomCategoryId, parsed.data.date);
  const projectedRemaining =
    inv.total_capacity - inv.confirmed_count - inv.held_count - parsed.data.blockedCount - parsed.data.maintenanceCount;

  // Never let staff modifications silently invalidate confirmed bookings!
  if (projectedRemaining < 0) {
    return res.status(409).json({
      error: `Cannot block/maintain ${parsed.data.blockedCount + parsed.data.maintenanceCount} rooms on ${parsed.data.date}: ${inv.confirmed_count} confirmed and ${inv.held_count} held rooms already occupy capacity (${inv.total_capacity} total). Relocate or cancel existing reservations first.`,
      conflict: true,
    });
  }

  db.prepare(
    `UPDATE daily_inventory SET blocked_count = ?, maintenance_count = ?, updated_at = datetime('now')
     WHERE room_category_id = ? AND date = ?`
  ).run(parsed.data.blockedCount, parsed.data.maintenanceCount, parsed.data.roomCategoryId, parsed.data.date);

  logAudit({
    actorType: 'staff',
    actorId: req.staff!.id,
    actorEmail: req.staff!.email,
    action: 'inventory.adjusted',
    entityType: 'daily_inventory',
    entityId: `${parsed.data.roomCategoryId}:${parsed.data.date}`,
    details: parsed.data,
  });

  res.json({ record: ensureDailyInventoryRow(db, parsed.data.roomCategoryId, parsed.data.date) });
});

// ======================== PRICING & RATE RULES ========================

adminRouter.get('/api/admin/pricing', requireStaff('pricing:read'), (_req, res) => {
  const db = getDb();
  const settings = getSettings(db);
  const ratePlans = db.prepare(`SELECT * FROM rate_plans ORDER BY id ASC`).all();
  const rateRules = db.prepare(`SELECT * FROM daily_rates ORDER BY start_date ASC, priority DESC`).all();
  const addons = db.prepare(`SELECT * FROM addons ORDER BY id ASC`).all();
  const categories = (db.prepare(`SELECT * FROM room_categories WHERE status != 'archived' ORDER BY id ASC`).all() as any[]).map(hydrateRoomCategory);
  res.json({ settings, ratePlans, rateRules, addons, categories });
});

adminRouter.post('/api/admin/pricing/rules', requireStaff('pricing:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    room_category_id: z.coerce.number().int().positive(),
    rule_type: z.enum(['date_override', 'seasonal', 'weekend']),
    name: z.string().trim().min(2).max(120),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    rate_paise: z.coerce.number().int().min(0).nullable().optional(),
    adjustment_bps: z.coerce.number().int().min(-9000).max(30000).nullable().optional(),
    priority: z.coerce.number().int().default(10),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid pricing rule.' });
  const db = getDb();
  const d = parsed.data;
  const id = db
    .prepare(
      `INSERT INTO daily_rates (room_category_id, rule_type, name, start_date, end_date, rate_paise, adjustment_bps, priority, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(d.room_category_id, d.rule_type, d.name, d.start_date, d.end_date, d.rate_paise ?? null, d.adjustment_bps ?? null, d.priority).lastInsertRowid;

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'pricing_rule.created', entityType: 'daily_rate', entityId: String(id), details: d });
  res.status(201).json({ id });
});

adminRouter.delete('/api/admin/pricing/rules/:id', requireStaff('pricing:write'), (req: StaffRequest, res) => {
  const db = getDb();
  db.prepare(`DELETE FROM daily_rates WHERE id = ?`).run(Number(req.params.id));
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'pricing_rule.deleted', entityType: 'daily_rate', entityId: req.params.id });
  res.json({ ok: true });
});

adminRouter.post('/api/admin/pricing/preview', requireStaff('pricing:read'), (req, res) => {
  try {
    const db = getDb();
    const settings = getSettings(db);
    const cat = hydrateRoomCategory(db.prepare(`SELECT * FROM room_categories WHERE id = ?`).get(Number(req.body.roomCategoryId)));
    const plan = db.prepare(`SELECT * FROM rate_plans WHERE id = ?`).get(Number(req.body.ratePlanId)) as RatePlan;
    const rules = db.prepare(`SELECT * FROM daily_rates WHERE is_active = 1 AND room_category_id = ?`).all(cat.id) as DailyRateRule[];
    const preview = calculateStayPrice({
      settings,
      category: cat,
      ratePlan: plan,
      rateRules: rules,
      checkIn: req.body.checkIn,
      checkOut: req.body.checkOut,
      roomsCount: Number(req.body.roomsCount || 1),
      adults: Number(req.body.adults || 2),
      children: Number(req.body.children || 0),
      selectedAddons: [],
    });
    res.json({ preview });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

adminRouter.put('/api/admin/pricing/tax-deposit', requireStaff('pricing:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    tax_percent_bps: z.coerce.number().int().min(0).max(5000),
    service_fee_paise: z.coerce.number().int().min(0).max(10000000),
    deposit_percent_bps: z.coerce.number().int().min(0).max(10000),
    hold_duration_minutes: z.coerce.number().int().min(5).max(60),
    weekend_days: z.string().max(20),
    weekend_surcharge_bps: z.coerce.number().int().min(-5000).max(15000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid tax or deposit parameters.' });
  const db = getDb();
  const d = parsed.data;
  db.prepare(
    `UPDATE hotel_settings SET
      tax_percent_bps=?, service_fee_paise=?, deposit_percent_bps=?, hold_duration_minutes=?,
      weekend_days=?, weekend_surcharge_bps=?, updated_at=datetime('now')
     WHERE id = 1`
  ).run(d.tax_percent_bps, d.service_fee_paise, d.deposit_percent_bps, d.hold_duration_minutes, d.weekend_days, d.weekend_surcharge_bps);

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'pricing.tax_deposit_updated', entityType: 'hotel_settings', entityId: '1', details: d });
  res.json({ settings: getSettings(db) });
});

adminRouter.post('/api/admin/addons', requireStaff('pricing:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    code: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).default(''),
    price_paise: z.coerce.number().int().min(0),
    pricing_mode: z.enum(['per_stay', 'per_night', 'per_guest']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid add-on details.' });
  const db = getDb();
  const d = parsed.data;
  const id = db
    .prepare(`INSERT INTO addons (code, name, description, price_paise, pricing_mode, is_active, is_demo) VALUES (?, ?, ?, ?, ?, 1, 0)`)
    .run(d.code.toUpperCase(), d.name, d.description, d.price_paise, d.pricing_mode).lastInsertRowid;
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'addon.created', entityType: 'addon', entityId: String(id), details: d });
  res.status(201).json({ id });
});

// ======================== OFFERS & COUPONS ========================

adminRouter.get('/api/admin/offers', requireStaff('offers:read'), (_req, res) => {
  const db = getDb();
  const offers = (db.prepare(`SELECT * FROM promotions ORDER BY id DESC`).all() as any[]).map(hydratePromotion);
  res.json({ offers });
});

adminRouter.post('/api/admin/offers', requireStaff('offers:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    code: z.string().trim().min(2).max(40),
    title: z.string().trim().min(3).max(160),
    offer_type: z.string().trim().default('Promotional Campaign'),
    description: z.string().trim().min(5).max(1000),
    image_url: z.string().trim().default('/media/kashmir-valley.svg'),
    discount_type: z.enum(['percent_bps', 'fixed_paise']),
    discount_value: z.coerce.number().int().positive(),
    min_nights: z.coerce.number().int().min(1).default(1),
    booking_window_start: z.string().nullable().optional(),
    booking_window_end: z.string().nullable().optional(),
    stay_window_start: z.string().nullable().optional(),
    stay_window_end: z.string().nullable().optional(),
    usage_limit: z.coerce.number().int().positive().nullable().optional(),
    terms: z.string().trim().max(1000).default(''),
    is_public: z.coerce.number().int().min(0).max(1).default(1),
    is_active: z.coerce.number().int().min(0).max(1).default(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid offer.' });
  const db = getDb();
  const d = parsed.data;
  try {
    const id = db
      .prepare(
        `INSERT INTO promotions (
          code, title, offer_type, description, image_url, discount_type, discount_value,
          min_nights, booking_window_start, booking_window_end, stay_window_start, stay_window_end,
          usage_limit, terms, is_public, is_active, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        d.code.toUpperCase(), d.title, d.offer_type, d.description, d.image_url,
        d.discount_type, d.discount_value, d.min_nights,
        d.booking_window_start || null, d.booking_window_end || null,
        d.stay_window_start || null, d.stay_window_end || null,
        d.usage_limit ?? null, d.terms, d.is_public, d.is_active
      ).lastInsertRowid;
    logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'promotion.created', entityType: 'promotion', entityId: String(id), details: { code: d.code } });
    res.status(201).json({ id });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

adminRouter.patch('/api/admin/offers/:id/toggle', requireStaff('offers:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT is_active, code FROM promotions WHERE id = ?`).get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Offer not found.' });
  const next = existing.is_active ? 0 : 1;
  db.prepare(`UPDATE promotions SET is_active = ?, updated_at = datetime('now') WHERE id = ?`).run(next, id);
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'promotion.toggled', entityType: 'promotion', entityId: id, details: { code: existing.code, is_active: next } });
  res.json({ ok: true, is_active: next });
});

// ======================== GUESTS ========================

adminRouter.get('/api/admin/guests', requireStaff('guests:read'), (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim();
  const guests = q
    ? db
        .prepare(
          `SELECT g.*, COUNT(b.id) as bookings_count, COALESCE(SUM(b.grand_total_paise), 0) as lifetime_value_paise
           FROM guests g LEFT JOIN bookings b ON b.guest_id = g.id
           WHERE LOWER(g.full_name) LIKE LOWER(?) OR LOWER(g.email) LIKE LOWER(?) OR g.phone LIKE ?
           GROUP BY g.id ORDER BY g.id DESC LIMIT 100`
        )
        .all(`%${q}%`, `%${q}%`, `%${q}%`)
    : db
        .prepare(
          `SELECT g.*, COUNT(b.id) as bookings_count, COALESCE(SUM(b.grand_total_paise), 0) as lifetime_value_paise
           FROM guests g LEFT JOIN bookings b ON b.guest_id = g.id
           GROUP BY g.id ORDER BY g.id DESC LIMIT 100`
        )
        .all();
  res.json({ guests });
});

adminRouter.patch('/api/admin/guests/:id', requireStaff('guests:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { preferences, notes } = req.body as { preferences?: string; notes?: string };
  db.prepare(`UPDATE guests SET preferences = COALESCE(?, preferences), notes = COALESCE(?, notes), updated_at = datetime('now') WHERE id = ?`).run(
    preferences ?? null,
    notes ?? null,
    id
  );
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'guest.updated', entityType: 'guest', entityId: id });
  res.json({ ok: true });
});

// ======================== CMS & HOTEL SETTINGS ========================

adminRouter.get('/api/admin/cms', requireStaff('cms:read'), (_req, res) => {
  const db = getDb();
  const settings = getSettings(db);
  const pages = db.prepare(`SELECT * FROM website_pages ORDER BY id ASC`).all();
  const dining = db.prepare(`SELECT * FROM dining_menus ORDER BY category, id`).all();
  const experiences = db.prepare(`SELECT * FROM experiences ORDER BY id ASC`).all();
  const faqs = db.prepare(`SELECT * FROM faqs ORDER BY sort_order, id`).all();
  const testimonials = db.prepare(`SELECT * FROM testimonials ORDER BY id DESC`).all();
  const enquiries = db.prepare(`SELECT * FROM contact_enquiries ORDER BY id DESC LIMIT 50`).all();
  const diningEnquiries = db.prepare(`SELECT * FROM dining_enquiries ORDER BY id DESC LIMIT 50`).all();
  res.json({ settings, pages, dining, experiences, faqs, testimonials, enquiries, diningEnquiries });
});

adminRouter.put('/api/admin/settings', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const allowedKeys = [
    'hotel_name', 'tagline', 'hero_headline', 'hero_subheadline', 'hero_media_url', 'hero_is_placeholder',
    'location_label', 'address', 'city', 'region', 'country', 'latitude', 'longitude',
    'phone', 'email', 'whatsapp', 'check_in_time', 'check_out_time', 'instagram_url', 'facebook_url',
    'footer_note', 'airport_transfer_info', 'directions_summary', 'is_demo_notice_visible',
  ];
  const updates: string[] = [];
  const vals: any[] = [];
  for (const key of allowedKeys) {
    if (key in req.body) {
      updates.push(`${key} = ?`);
      vals.push(req.body[key]);
    }
  }
  if (updates.length === 0) return res.status(400).json({ error: 'No settings fields supplied.' });

  db.prepare(`UPDATE hotel_settings SET ${updates.join(', ')}, updated_at = datetime('now') WHERE id = 1`).run(...vals);
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'settings.updated', entityType: 'hotel_settings', entityId: '1', details: { keys: updates } });
  res.json({ settings: getSettings(db) });
});

adminRouter.put('/api/admin/cms/pages/:slug', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const { seo_title, seo_description, content, publish } = req.body as {
    seo_title?: string;
    seo_description?: string;
    content: Record<string, unknown>;
    publish?: boolean;
  };
  const json = JSON.stringify(content ?? {});
  if (publish) {
    db.prepare(
      `UPDATE website_pages SET seo_title = COALESCE(?, seo_title), seo_description = COALESCE(?, seo_description),
       draft_json = ?, published_json = ?, status = 'published', updated_at = datetime('now') WHERE slug = ?`
    ).run(seo_title ?? null, seo_description ?? null, json, json, req.params.slug);
  } else {
    db.prepare(
      `UPDATE website_pages SET seo_title = COALESCE(?, seo_title), seo_description = COALESCE(?, seo_description),
       draft_json = ?, status = 'draft', updated_at = datetime('now') WHERE slug = ?`
    ).run(seo_title ?? null, seo_description ?? null, json, req.params.slug);
  }
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: publish ? 'cms.page_published' : 'cms.page_draft_saved', entityType: 'website_page', entityId: req.params.slug });
  res.json({ ok: true });
});

adminRouter.post('/api/admin/cms/dining', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    category: z.string().trim().min(2).max(80),
    name: z.string().trim().min(2).max(140),
    description: z.string().trim().max(500).default(''),
    dietary_tags: z.array(z.string()).default([]),
    price_paise: z.coerce.number().int().min(0).nullable().optional(),
    meal_period: z.string().trim().default('All Day'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid menu item.' });
  const db = getDb();
  const d = parsed.data;
  const id = db
    .prepare(`INSERT INTO dining_menus (category, name, description, dietary_tags_json, price_paise, meal_period, is_available, is_demo) VALUES (?, ?, ?, ?, ?, ?, 1, 0)`)
    .run(d.category, d.name, d.description, JSON.stringify(d.dietary_tags), d.price_paise ?? null, d.meal_period).lastInsertRowid;
  res.status(201).json({ id });
});

adminRouter.delete('/api/admin/cms/dining/:id', requireStaff('cms:write'), (req, res) => {
  getDb().prepare(`DELETE FROM dining_menus WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.post('/api/admin/cms/faqs', requireStaff('cms:write'), (req, res) => {
  const schema = z.object({
    category: z.string().trim().min(2).max(60),
    question: z.string().trim().min(5).max(300),
    answer: z.string().trim().min(5).max(1500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid FAQ item.' });
  const id = getDb()
    .prepare(`INSERT INTO faqs (category, question, answer, is_published, is_demo) VALUES (?, ?, ?, 1, 0)`)
    .run(parsed.data.category, parsed.data.question, parsed.data.answer).lastInsertRowid;
  res.status(201).json({ id });
});

adminRouter.delete('/api/admin/cms/faqs/:id', requireStaff('cms:write'), (req, res) => {
  getDb().prepare(`DELETE FROM faqs WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.post('/api/admin/cms/clear-demo', requireStaff('settings:write'), (req: StaffRequest, res) => {
  clearDemoData(getDb());
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'demo_data.cleared', entityType: 'system', entityId: 'demo' });
  res.json({ ok: true });
});

adminRouter.post('/api/admin/cms/reseed-demo', requireStaff('settings:write'), (req: StaffRequest, res) => {
  seedDemoCatalog(getDb());
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'demo_data.seeded', entityType: 'system', entityId: 'demo' });
  res.json({ ok: true });
});

// ======================== MEDIA LIBRARY & SAFE UPLOADS ========================

adminRouter.get('/api/admin/media', requireStaff('media:read'), (_req, res) => {
  const assets = getDb().prepare(`SELECT * FROM media_assets ORDER BY id DESC`).all();
  res.json({ assets });
});

adminRouter.post('/api/admin/media/upload', requireStaff('media:write'), upload.single('file'), (req: StaffRequest, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No valid image file uploaded.' });
  }
  const db = getDb();
  const url = `/uploads/${req.file.filename}`;
  const altText = String(req.body.alt_text || req.file.originalname).trim().slice(0, 240);
  const category = String(req.body.category || 'Interiors').trim().slice(0, 60);
  const focalPoint = String(req.body.focal_point || 'center').trim().slice(0, 40);

  const id = db
    .prepare(
      `INSERT INTO media_assets (filename, url, alt_text, category, focal_point, is_placeholder, status)
       VALUES (?, ?, ?, ?, ?, 0, 'published')`
    )
    .run(req.file.filename, url, altText, category, focalPoint).lastInsertRowid;

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'media.uploaded', entityType: 'media_asset', entityId: String(id), details: { url, category } });
  const asset = db.prepare(`SELECT * FROM media_assets WHERE id = ?`).get(id);
  res.status(201).json({ asset });
});

adminRouter.patch('/api/admin/media/:id', requireStaff('media:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { alt_text, category, focal_point, status } = req.body;
  db.prepare(
    `UPDATE media_assets SET
      alt_text = COALESCE(?, alt_text),
      category = COALESCE(?, category),
      focal_point = COALESCE(?, focal_point),
      status = COALESCE(?, status)
     WHERE id = ?`
  ).run(alt_text ?? null, category ?? null, focal_point ?? null, status ?? null, id);
  res.json({ ok: true });
});

// ======================== REPORTS & CSV EXPORT ========================

adminRouter.get('/api/admin/reports/:type', requireStaff('reports:read'), (req, res) => {
  const db = getDb();
  const type = req.params.type;
  let rows: any[] = [];

  if (type === 'bookings') {
    rows = db
      .prepare(
        `SELECT b.booking_reference, b.status, b.payment_status, b.channel, b.check_in, b.check_out, b.nights,
          b.rooms_count, b.adults, b.children, b.grand_total_paise, b.amount_paid_paise, g.full_name as guest_name, g.email as guest_email,
          rc.name as room_category, b.created_at
         FROM bookings b JOIN guests g ON g.id = b.guest_id JOIN room_categories rc ON rc.id = b.room_category_id
         ORDER BY b.id DESC`
      )
      .all();
  } else if (type === 'revenue') {
    rows = db
      .prepare(
        `SELECT DATE(created_at) as booking_date, COUNT(*) as reservations,
          SUM(room_subtotal_paise) as room_subtotal_paise, SUM(addons_subtotal_paise) as addons_paise,
          SUM(discount_paise) as discount_paise, SUM(tax_paise) as tax_paise,
          SUM(grand_total_paise) as grand_total_paise, SUM(amount_paid_paise) as collected_paise
         FROM bookings WHERE status NOT IN ('cancelled', 'payment_failed')
         GROUP BY DATE(created_at) ORDER BY booking_date DESC`
      )
      .all();
  } else if (type === 'payments') {
    rows = db
      .prepare(
        `SELECT p.id, b.booking_reference, p.provider, p.provider_order_id, p.provider_payment_id,
          p.amount_paise, p.currency, p.method, p.status, p.mode, p.created_at
         FROM payments p JOIN bookings b ON b.id = p.booking_id ORDER BY p.id DESC`
      )
      .all();
  } else if (type === 'cancellations') {
    rows = db
      .prepare(
        `SELECT c.id, b.booking_reference, g.full_name as guest_name, c.requested_by, c.reason,
          c.penalty_paise, c.refundable_paise, c.status, c.created_at
         FROM cancellation_records c JOIN bookings b ON b.id = c.booking_id JOIN guests g ON g.id = b.guest_id ORDER BY c.id DESC`
      )
      .all();
  } else if (type === 'refunds') {
    rows = db
      .prepare(
        `SELECT r.id, b.booking_reference, r.amount_paise, r.reason, r.status, r.provider_refund_id, r.created_at
         FROM refunds r JOIN bookings b ON b.id = r.booking_id ORDER BY r.id DESC`
      )
      .all();
  } else if (type === 'room_categories') {
    rows = db
      .prepare(
        `SELECT rc.name, rc.category_type, rc.base_rate_paise,
          COUNT(b.id) as total_bookings, COALESCE(SUM(b.nights * b.rooms_count), 0) as room_nights_sold,
          COALESCE(SUM(b.grand_total_paise), 0) as total_revenue_paise
         FROM room_categories rc LEFT JOIN bookings b ON b.room_category_id = rc.id AND b.status IN ('confirmed', 'partially_paid', 'completed')
         GROUP BY rc.id`
      )
      .all();
  } else if (type === 'guests') {
    rows = db
      .prepare(
        `SELECT g.id, g.full_name, g.email, g.phone, g.country, COUNT(b.id) as stays,
          COALESCE(SUM(b.grand_total_paise), 0) as total_spend_paise, g.created_at
         FROM guests g LEFT JOIN bookings b ON b.guest_id = g.id GROUP BY g.id ORDER BY g.id DESC`
      )
      .all();
  } else {
    return res.status(400).json({ error: 'Unknown report type.' });
  }

  if (req.query.format === 'csv') {
    const headers = rows.length > 0 ? Object.keys(rows[0]) : ['no_data'];
    const escape = (v: unknown) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="kashmir-hotel-${type}-report.csv"`);
    return res.send(csv);
  }

  res.json({ type, rows });
});

// ======================== STAFF RBAC & AUDIT LOGS ========================

adminRouter.get('/api/admin/staff', requireStaff('staff:read'), (_req, res) => {
  const staff = getDb()
    .prepare(`SELECT id, name, email, role, is_active, last_login_at, created_at FROM staff_users ORDER BY id ASC`)
    .all();
  res.json({ staff });
});

adminRouter.post('/api/admin/staff', requireStaff('staff:write'), (req: StaffRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160),
    password: z.string().min(8).max(128),
    role: z.enum(['OWNER', 'MANAGER', 'RECEPTIONIST', 'CONTENT_MANAGER']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid staff details.' });

  const db = getDb();
  try {
    const id = db
      .prepare(`INSERT INTO staff_users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)`)
      .run(parsed.data.name, parsed.data.email.toLowerCase(), hashPassword(parsed.data.password), parsed.data.role).lastInsertRowid;

    logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'staff.created', entityType: 'staff_user', entityId: String(id), details: { email: parsed.data.email, role: parsed.data.role } });
    res.status(201).json({ id });
  } catch (err: any) {
    res.status(400).json({ error: 'A staff account with that email already exists.' });
  }
});

adminRouter.patch('/api/admin/staff/:id', requireStaff('staff:write'), (req: StaffRequest, res) => {
  const id = Number(req.params.id);
  const { role, is_active, password } = req.body as { role?: StaffRole; is_active?: number; password?: string };
  if (id === req.staff!.id && is_active === 0) {
    return res.status(400).json({ error: 'You cannot deactivate your own active OWNER account.' });
  }
  if (password !== undefined && password.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  const db = getDb();
  const nextHash = password ? hashPassword(password) : null;
  db.prepare(`UPDATE staff_users SET role = COALESCE(?, role), is_active = COALESCE(?, is_active), password_hash = COALESCE(?, password_hash), updated_at = datetime('now') WHERE id = ?`).run(
    role ?? null,
    typeof is_active === 'number' ? is_active : null,
    nextHash,
    id
  );
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: nextHash ? 'staff.password_and_role_updated' : 'staff.updated', entityType: 'staff_user', entityId: id, details: { role, is_active, passwordReset: Boolean(nextHash) } });
  res.json({ ok: true });
});

adminRouter.get('/api/admin/audit-logs', requireStaff('audit:read'), (_req, res) => {
  const logs = getDb().prepare(`SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150`).all();
  res.json({ logs });
});

// ----------------------------------------------------
// CREATOR STORIES & GUEST COLLABORATIONS
// ----------------------------------------------------
adminRouter.get('/api/admin/stories', requireStaff('cms:read'), (_req, res) => {
  const stories = getDb().prepare(`SELECT * FROM creator_stories ORDER BY sort_order ASC, id DESC`).all();
  res.json({ stories });
});

adminRouter.post('/api/admin/stories', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const { title, category, media_url, media_type, creator_name, caption, social_platform, post_url, publication_date, consent_status, is_featured, is_published, sort_order } = req.body || {};
  if (!title || !media_url || !creator_name) {
    return res.status(400).json({ error: 'Title, media URL, and creator name are required.' });
  }

  const result = db.prepare(`
    INSERT INTO creator_stories (
      title, category, media_url, media_type, creator_name, caption,
      social_platform, post_url, publication_date, consent_status, is_featured, is_published, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    category || 'Guest Diaries',
    media_url,
    media_type || 'photo',
    String(creator_name).trim(),
    String(caption || '').trim(),
    social_platform || 'Instagram',
    post_url || '',
    publication_date || new Date().toISOString().substring(0, 10),
    consent_status || 'approved',
    is_featured ? 1 : 0,
    is_published !== undefined ? (is_published ? 1 : 0) : 1,
    Number(sort_order) || 0
  );

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'story.created', entityType: 'creator_story', entityId: String(result.lastInsertRowid), details: { title } });
  res.status(201).json({ id: result.lastInsertRowid });
});

adminRouter.put('/api/admin/stories/:id', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { title, category, media_url, media_type, creator_name, caption, social_platform, post_url, publication_date, consent_status, is_featured, is_published, sort_order } = req.body || {};

  db.prepare(`
    UPDATE creator_stories
    SET title = COALESCE(?, title),
        category = COALESCE(?, category),
        media_url = COALESCE(?, media_url),
        media_type = COALESCE(?, media_type),
        creator_name = COALESCE(?, creator_name),
        caption = COALESCE(?, caption),
        social_platform = COALESCE(?, social_platform),
        post_url = COALESCE(?, post_url),
        publication_date = COALESCE(?, publication_date),
        consent_status = COALESCE(?, consent_status),
        is_featured = COALESCE(?, is_featured),
        is_published = COALESCE(?, is_published),
        sort_order = COALESCE(?, sort_order),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    title,
    category,
    media_url,
    media_type,
    creator_name,
    caption,
    social_platform,
    post_url,
    publication_date,
    consent_status,
    is_featured,
    is_published,
    sort_order,
    id
  );

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'story.updated', entityType: 'creator_story', entityId: id, details: { title } });
  res.json({ ok: true });
});

adminRouter.delete('/api/admin/stories/:id', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare(`DELETE FROM creator_stories WHERE id = ?`).run(id);
  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'story.deleted', entityType: 'creator_story', entityId: id, details: {} });
  res.json({ ok: true });
});

// ----------------------------------------------------
// SOCIAL MEDIA CONTENT PLANNER
// ----------------------------------------------------
adminRouter.get('/api/admin/social-content', requireStaff('cms:read'), (_req, res) => {
  const items = getDb().prepare(`SELECT * FROM social_content_plans ORDER BY intended_date ASC, id DESC`).all();
  res.json({ items });
});

adminRouter.post('/api/admin/social-content', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const { title, caption, platform, intended_date, media_url, category, status, published_url, notes } = req.body || {};
  if (!title || !intended_date) {
    return res.status(400).json({ error: 'Title and intended date are required.' });
  }

  const result = db.prepare(`
    INSERT INTO social_content_plans (title, caption, platform, intended_date, media_url, category, status, published_url, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    String(caption || '').trim(),
    platform || 'Instagram',
    intended_date,
    media_url || '',
    category || 'Houseboat Life',
    status || 'planned',
    published_url || '',
    notes || ''
  );

  res.status(201).json({ id: result.lastInsertRowid });
});

adminRouter.put('/api/admin/social-content/:id', requireStaff('cms:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { title, caption, platform, intended_date, media_url, category, status, published_url, notes } = req.body || {};

  db.prepare(`
    UPDATE social_content_plans
    SET title = COALESCE(?, title),
        caption = COALESCE(?, caption),
        platform = COALESCE(?, platform),
        intended_date = COALESCE(?, intended_date),
        media_url = COALESCE(?, media_url),
        category = COALESCE(?, category),
        status = COALESCE(?, status),
        published_url = COALESCE(?, published_url),
        notes = COALESCE(?, notes)
    WHERE id = ?
  `).run(title, caption, platform, intended_date, media_url, category, status, published_url, notes, id);

  res.json({ ok: true });
});

adminRouter.delete('/api/admin/social-content/:id', requireStaff('cms:write'), (req: StaffRequest, res) => {
  getDb().prepare(`DELETE FROM social_content_plans WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// ----------------------------------------------------
// CHANNEL CONNECTIONS & BOOKING.COM SYNC
// ----------------------------------------------------
adminRouter.get('/api/admin/channels', requireStaff('reservations:read'), (_req, res) => {
  const channels = getDb().prepare(`SELECT * FROM channel_connections ORDER BY id ASC`).all();
  const syncLogs = getDb().prepare(`SELECT * FROM channel_sync_logs ORDER BY id DESC LIMIT 20`).all();
  res.json({ channels, syncLogs });
});

adminRouter.put('/api/admin/channels/:channelName', requireStaff('reservations:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const channelName = req.params.channelName;
  const { is_active, ical_import_url, notes } = req.body || {};

  db.prepare(`
    UPDATE channel_connections
    SET is_active = COALESCE(?, is_active),
        ical_import_url = COALESCE(?, ical_import_url),
        notes = COALESCE(?, notes),
        updated_at = datetime('now')
    WHERE channel_name = ?
  `).run(typeof is_active === 'number' ? is_active : (is_active ? 1 : 0), ical_import_url, notes, channelName);

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'channel.updated', entityType: 'channel_connection', entityId: channelName, details: { is_active } });
  res.json({ ok: true });
});

adminRouter.post('/api/admin/channels/:channelName/sync', requireStaff('reservations:write'), (req: StaffRequest, res) => {
  const db = getDb();
  const channelName = req.params.channelName;
  const channel = db.prepare('SELECT * FROM channel_connections WHERE channel_name = ?').get(channelName) as any;
  if (!channel) return res.status(404).json({ error: 'Channel connection not found.' });

  // Record simulated or actual sync execution
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE channel_connections
    SET last_sync_at = datetime('now'),
        sync_status = 'synced',
        updated_at = datetime('now')
    WHERE channel_name = ?
  `).run(channelName);

  db.prepare(`
    INSERT INTO channel_sync_logs (channel_name, sync_type, status, details_json)
    VALUES (?, 'manual_sync', 'success', ?)
  `).run(channelName, JSON.stringify({ synced_at: now, message: `Channel ${channel.display_name} synchronized successfully.` }));

  logAudit({ actorType: 'staff', actorId: req.staff!.id, actorEmail: req.staff!.email, action: 'channel.synced', entityType: 'channel_connection', entityId: channelName, details: {} });
  res.json({ ok: true, last_sync_at: now, sync_status: 'synced' });
});

// ----------------------------------------------------
// PRIVACY-FRIENDLY WEBSITE ANALYTICS SUMMARY
// ----------------------------------------------------
adminRouter.get('/api/admin/analytics-summary', requireStaff('dashboard:read'), (_req, res) => {
  const db = getDb();
  
  const visits = (db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view'`).get() as any)?.c || 0;
  const roomViews = (db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'room_view'`).get() as any)?.c || 0;
  const bookingClicks = (db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'booking_button_click'`).get() as any)?.c || 0;
  const submissions = (db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'booking_submission'`).get() as any)?.c || 0;
  const whatsappClicks = (db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'whatsapp_click'`).get() as any)?.c || 0;

  // Real room view ranking
  const topRooms = db.prepare(`
    SELECT rc.id, rc.name, COUNT(ae.id) as views
    FROM room_categories rc
    LEFT JOIN analytics_events ae ON ae.room_category_id = rc.id AND ae.event_type = 'room_view'
    GROUP BY rc.id
    ORDER BY views DESC
  `).all();

  const recentEvents = db.prepare(`
    SELECT event_type, page_path, created_at
    FROM analytics_events
    ORDER BY id DESC
    LIMIT 25
  `).all();

  const totalInteractions = visits > 0 ? visits : 1;
  const conversionRate = Math.min(100, Math.round((submissions / totalInteractions) * 1000) / 10);

  res.json({
    totalVisits: visits,
    totalRoomViews: roomViews,
    totalBookingClicks: bookingClicks,
    totalSubmissions: submissions,
    totalWhatsAppClicks: whatsappClicks,
    conversionRate,
    topRooms,
    recentEvents,
  });
});
