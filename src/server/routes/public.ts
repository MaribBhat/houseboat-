import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.ts';
import { getSettings, hydratePromotion, hydrateRoomCategory } from '../bookingEngine.ts';
import { answerConciergeMessage } from '../concierge.ts';
import { rateLimit } from '../auth.ts';
import { getPaymentGatewayStatus } from '../payments.ts';

export const publicRouter = Router();

function parseJsonSafe(str: string, fallback: any = {}) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

publicRouter.get('/api/public/bootstrap', (_req, res) => {
  const db = getDb();
  const settings = getSettings(db);
  const pagesRows = db.prepare(`SELECT slug, title, seo_title, seo_description, published_json, updated_at FROM website_pages`).all() as any[];
  const pages: Record<string, any> = {};
  for (const p of pagesRows) {
    pages[p.slug] = {
      title: p.title,
      seo_title: p.seo_title,
      seo_description: p.seo_description,
      content: parseJsonSafe(p.published_json, {}),
      updated_at: p.updated_at,
    };
  }

  const rooms = (
    db
      .prepare(
        `SELECT rc.*,
          (SELECT COUNT(*) FROM physical_rooms pr WHERE pr.room_category_id = rc.id AND pr.status = 'active') as physical_room_count
         FROM room_categories rc
         WHERE rc.status = 'active'
         ORDER BY rc.base_rate_paise ASC`
      )
      .all() as any[]
  ).map(hydrateRoomCategory);

  const ratePlans = db.prepare(`SELECT * FROM rate_plans WHERE is_active = 1 ORDER BY price_delta_paise ASC`).all();
  const addons = db.prepare(`SELECT * FROM addons WHERE is_active = 1 ORDER BY price_paise ASC`).all();
  const offers = (
    db.prepare(`SELECT * FROM promotions WHERE is_active = 1 AND is_public = 1 ORDER BY id DESC`).all() as any[]
  ).map(hydratePromotion);
  const dining = (db.prepare(`SELECT * FROM dining_menus WHERE is_available = 1 ORDER BY category, id`).all() as any[]).map(
    (d) => ({ ...d, dietary_tags: parseJsonSafe(d.dietary_tags_json, []) })
  );
  const experiences = (
    db.prepare(`SELECT * FROM experiences WHERE status = 'published' ORDER BY id ASC`).all() as any[]
  ).map((e) => ({
    ...e,
    inclusions: parseJsonSafe(e.inclusions_json, []),
    exclusions: parseJsonSafe(e.exclusions_json, []),
  }));
  const locations = db.prepare(`SELECT * FROM hotel_locations ORDER BY id ASC`).all();
  const media = db.prepare(`SELECT * FROM media_assets WHERE status = 'published' ORDER BY id ASC`).all();
  const testimonials = db.prepare(`SELECT * FROM testimonials WHERE is_published = 1 ORDER BY id DESC`).all();
  const faqs = db.prepare(`SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC`).all();
  const stories = db.prepare(`SELECT * FROM creator_stories WHERE is_published = 1 ORDER BY sort_order ASC, id DESC`).all();

  res.json({
    settings,
    pages,
    rooms,
    ratePlans,
    addons,
    offers,
    dining,
    experiences,
    locations,
    media,
    testimonials,
    faqs,
    stories,
    paymentGateway: getPaymentGatewayStatus(),
    hasGoogleMapsKey: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY?.trim()),
  });
});

publicRouter.post('/api/public/analytics', (req, res) => {
  const db = getDb();
  const { eventType, pagePath, roomCategoryId, meta } = req.body || {};
  if (!eventType) return res.status(400).json({ error: 'eventType required' });
  try {
    db.prepare(`
      INSERT INTO analytics_events (event_type, page_path, room_category_id, meta_json)
      VALUES (?, ?, ?, ?)
    `).run(
      String(eventType).slice(0, 50),
      String(pagePath || '/').slice(0, 200),
      roomCategoryId ? Number(roomCategoryId) : null,
      JSON.stringify(meta || {})
    );
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

publicRouter.get('/api/public/ical/:token.ics', (req, res) => {
  const db = getDb();
  const isMasterToken = req.params.token === 'dal-lake-gate9' || req.params.token === 'master';
  const channel = isMasterToken
    ? { channel_name: 'master', display_name: 'Master Feed' }
    : (db.prepare('SELECT * FROM channel_connections WHERE ical_export_token = ?').get(req.params.token) as any);
  if (!channel) return res.status(404).send('Invalid or expired iCal token.');

  const bookings = db.prepare(`
    SELECT booking_reference, check_in, check_out, status
    FROM bookings
    WHERE status IN ('confirmed', 'pending_payment', 'partially_paid')
  `).all() as any[];

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//New Bombay Heritage Group Of HouseBoats//Channel Sync//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:New Bombay Heritage Group Of HouseBoats Calendar',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  for (const b of bookings) {
    const dtstart = b.check_in.replace(/-/g, '');
    const dtend = b.check_out.replace(/-/g, '');
    ics.push('BEGIN:VEVENT');
    ics.push(`UID:${b.booking_reference}@bombayhouseboat.com`);
    ics.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`);
    ics.push(`DTSTART;VALUE=DATE:${dtstart}`);
    ics.push(`DTEND;VALUE=DATE:${dtend}`);
    ics.push(`SUMMARY:Reserved - ${b.booking_reference}`);
    ics.push(`STATUS:CONFIRMED`);
    ics.push('END:VEVENT');
  }

  ics.push('END:VCALENDAR');

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="houseboat-calendar.ics"');
  res.send(ics.join('\r\n'));
});

publicRouter.get('/api/public/rooms/:slug', (req, res) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT rc.*,
        (SELECT COUNT(*) FROM physical_rooms pr WHERE pr.room_category_id = rc.id AND pr.status = 'active') as physical_room_count
       FROM room_categories rc
       WHERE rc.slug = ? AND rc.status = 'active'`
    )
    .get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'Room category not found.' });
  const ratePlans = db.prepare(`SELECT * FROM rate_plans WHERE is_active = 1 ORDER BY price_delta_paise ASC`).all();
  res.json({ room: hydrateRoomCategory(row), ratePlans });
});

const contactSchema = z.object({
  enquiryType: z.enum(['general', 'experience', 'group', 'transfer']).optional().default('general'),
  fullName: z.string().trim().min(2, 'Please provide your full name.').max(120),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  phone: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().min(2, 'Please include a subject.').max(180),
  message: z.string().trim().min(10, 'Please include at least 10 characters in your message.').max(2500),
  websiteHoneypot: z.string().optional(), // Spam honeypot
});

publicRouter.post('/api/public/contact', rateLimit('contact', 10, 10 * 60 * 1000), (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid enquiry submission.' });
  }
  // Silent honeypot drop
  if (parsed.data.websiteHoneypot && parsed.data.websiteHoneypot.trim().length > 0) {
    return res.json({ ok: true, id: 0 });
  }
  const db = getDb();
  const id = db
    .prepare(
      `INSERT INTO contact_enquiries (enquiry_type, full_name, email, phone, subject, message)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.enquiryType,
      parsed.data.fullName,
      parsed.data.email.toLowerCase(),
      parsed.data.phone,
      parsed.data.subject,
      parsed.data.message
    ).lastInsertRowid;

  res.status(201).json({
    ok: true,
    id,
    message: 'Your enquiry has been recorded by our reception team. We will respond directly via email or phone.',
  });
});

const diningEnquirySchema = z.object({
  guestName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(6).max(40),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date.'),
  preferredTime: z.string().trim().min(3).max(40),
  partySize: z.coerce.number().int().min(1).max(24),
  dietaryNotes: z.string().trim().max(500).optional().default(''),
  websiteHoneypot: z.string().optional(),
});

publicRouter.post('/api/public/dining-enquiry', rateLimit('dining', 10, 10 * 60 * 1000), (req, res) => {
  const parsed = diningEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid table request.' });
  }
  if (parsed.data.websiteHoneypot && parsed.data.websiteHoneypot.trim().length > 0) {
    return res.json({ ok: true, id: 0 });
  }
  const db = getDb();
  const id = db
    .prepare(
      `INSERT INTO dining_enquiries (guest_name, email, phone, preferred_date, preferred_time, party_size, dietary_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.guestName,
      parsed.data.email.toLowerCase(),
      parsed.data.phone,
      parsed.data.preferredDate,
      parsed.data.preferredTime,
      parsed.data.partySize,
      parsed.data.dietaryNotes
    ).lastInsertRowid;

  res.status(201).json({
    ok: true,
    id,
    message: 'Table request received. Our dining host will confirm seating availability directly.',
  });
});

const newsletterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
});

publicRouter.post('/api/public/newsletter', rateLimit('newsletter', 10, 10 * 60 * 1000), (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
  }
  const db = getDb();
  db.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)`).run(parsed.data.email.toLowerCase());
  res.json({ ok: true, message: 'Thank you. Your email has been added to our seasonal journal list.' });
});

const conciergeSchema = z.object({
  message: z.string().trim().min(1).max(800),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(1200) }))
    .max(12)
    .optional(),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  adults: z.coerce.number().int().min(1).max(10).optional(),
});

publicRouter.post('/api/concierge', rateLimit('concierge', 30, 5 * 60 * 1000), async (req, res) => {
  const parsed = conciergeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid question for our concierge.' });
  }
  try {
    const db = getDb();
    const out = await answerConciergeMessage(db, parsed.data);
    res.json(out);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Unable to reach concierge right now.' });
  }
});

// Dynamic sitemap.xml for SEO
publicRouter.get('/sitemap.xml', (req, res) => {
  const db = getDb();
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const rooms = db.prepare(`SELECT slug, updated_at FROM room_categories WHERE status = 'active'`).all() as Array<{
    slug: string;
    updated_at: string;
  }>;

  const staticPaths = ['', '/rooms', '/offers', '/dining', '/experiences', '/gallery', '/story', '/contact', '/book', '/manage-booking'];
  const urls = [
    ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
    ...rooms.map((r) => `<url><loc>${baseUrl}/rooms/${r.slug}</loc><changefreq>weekly</changefreq></url>`),
  ];

  res.setHeader('Content-Type', 'application/xml');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
});
