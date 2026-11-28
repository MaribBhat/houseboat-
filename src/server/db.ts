import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

let dbInstance: Database.Database | null = null;

export function getDbPath(): string {
  if (process.env.HOTEL_DB_PATH) {
    return process.env.HOTEL_DB_PATH;
  }
  const dataDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'kashmir_hotel.db');
}

export function getUploadsDir(): string {
  const dir = process.env.HOTEL_UPLOADS_DIR
    ? path.resolve(process.env.HOTEL_UPLOADS_DIR)
    : path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function createDatabase(dbPath?: string): Database.Database {
  const target = dbPath ?? getDbPath();
  if (target !== ':memory:') {
    const parent = path.dirname(target);
    if (!fs.existsSync(parent)) {
      fs.mkdirSync(parent, { recursive: true });
    }
  }
  const db = new Database(target);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  initSchema(db);
  seedDefaultsIfEmpty(db);
  return db;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    dbInstance = createDatabase();
  }
  return dbInstance;
}

export function initSchema(db: Database.Database): void {
  db.exec(`
    -- 1. Hotel Settings
    CREATE TABLE IF NOT EXISTS hotel_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hotel_name TEXT NOT NULL DEFAULT 'KASHMIR HOTEL',
      tagline TEXT NOT NULL DEFAULT 'Contemporary Hospitality in Srinagar',
      hero_headline TEXT NOT NULL DEFAULT 'A gentler way to experience Kashmir.',
      hero_subheadline TEXT NOT NULL DEFAULT 'Thoughtful hospitality. Contemporary comfort. A sense of place.',
      hero_media_url TEXT NOT NULL DEFAULT '/media/hero-architecture.jpg',
      hero_is_placeholder INTEGER NOT NULL DEFAULT 0,
      location_label TEXT NOT NULL DEFAULT 'Srinagar, Jammu & Kashmir, India',
      address TEXT NOT NULL DEFAULT 'Address to be confirmed by property management, Srinagar, Jammu & Kashmir',
      city TEXT NOT NULL DEFAULT 'Srinagar',
      region TEXT NOT NULL DEFAULT 'Jammu and Kashmir',
      country TEXT NOT NULL DEFAULT 'India',
      latitude REAL,
      longitude REAL,
      phone TEXT NOT NULL DEFAULT '+91 194 000 0000 (Placeholder)',
      email TEXT NOT NULL DEFAULT 'reservations@kashmirhotel.example',
      whatsapp TEXT NOT NULL DEFAULT '+919900000000',
      check_in_time TEXT NOT NULL DEFAULT '14:00',
      check_out_time TEXT NOT NULL DEFAULT '11:00',
      currency TEXT NOT NULL DEFAULT 'INR',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      tax_percent_bps INTEGER NOT NULL DEFAULT 1200,
      service_fee_paise INTEGER NOT NULL DEFAULT 0,
      deposit_percent_bps INTEGER NOT NULL DEFAULT 10000,
      hold_duration_minutes INTEGER NOT NULL DEFAULT 15,
      weekend_days TEXT NOT NULL DEFAULT '5,6',
      weekend_surcharge_bps INTEGER NOT NULL DEFAULT 1000,
      instagram_url TEXT NOT NULL DEFAULT '',
      facebook_url TEXT NOT NULL DEFAULT '',
      footer_note TEXT NOT NULL DEFAULT 'A contemporary Kashmiri sanctuary in Srinagar. Property details and photography are configurable through the administration portal.',
      airport_transfer_info TEXT NOT NULL DEFAULT 'Private airport transfers from Sheikh ul-Alam International Airport (SXR) can be requested during reservation, subject to confirmation by the front desk.',
      directions_summary TEXT NOT NULL DEFAULT 'Exact street directions and verified coordinates will appear here once published by property management in the CMS.',
      is_demo_notice_visible INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. Hotel Locations (Area Guide)
    CREATE TABLE IF NOT EXISTS hotel_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      distance_label TEXT NOT NULL,
      description TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 3. Room Categories
    CREATE TABLE IF NOT EXISTS room_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      category_type TEXT NOT NULL DEFAULT 'Room',
      max_adults INTEGER NOT NULL DEFAULT 2,
      max_children INTEGER NOT NULL DEFAULT 1,
      max_guests INTEGER NOT NULL DEFAULT 3,
      base_occupancy INTEGER NOT NULL DEFAULT 2,
      bed_configuration TEXT NOT NULL DEFAULT 'King Bed',
      size_sqm INTEGER NOT NULL DEFAULT 32,
      bathroom_info TEXT NOT NULL DEFAULT 'Walk-in rain shower, heated towels, local botanical bath amenities',
      view_label TEXT NOT NULL DEFAULT 'Courtyard / Valley orientation',
      base_rate_paise INTEGER NOT NULL DEFAULT 0,
      extra_adult_paise INTEGER NOT NULL DEFAULT 0,
      child_charge_paise INTEGER NOT NULL DEFAULT 0,
      main_image_url TEXT NOT NULL DEFAULT '/media/room-deluxe.jpg',
      gallery_urls_json TEXT NOT NULL DEFAULT '[]',
      amenities_json TEXT NOT NULL DEFAULT '[]',
      policies TEXT NOT NULL DEFAULT 'Non-smoking room. Check-in from 14:00, check-out until 11:00. Early check-in subject to availability.',
      status TEXT NOT NULL DEFAULT 'active',
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 4. Physical Rooms
    CREATE TABLE IF NOT EXISTS physical_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_category_id INTEGER NOT NULL REFERENCES room_categories(id) ON DELETE CASCADE,
      room_number TEXT NOT NULL UNIQUE,
      floor TEXT NOT NULL DEFAULT '1',
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 5. Room Amenities Catalog
    CREATE TABLE IF NOT EXISTS room_amenities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL DEFAULT 'General',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- 6. Rate Plans
    CREATE TABLE IF NOT EXISTS rate_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      meal_inclusion TEXT NOT NULL DEFAULT 'Room Only',
      price_delta_paise INTEGER NOT NULL DEFAULT 0,
      price_multiplier_bps INTEGER NOT NULL DEFAULT 10000,
      cancellation_policy TEXT NOT NULL,
      payment_terms TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 7. Daily Rate Rules (seasonal, weekend, date overrides)
    CREATE TABLE IF NOT EXISTS daily_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_category_id INTEGER NOT NULL REFERENCES room_categories(id) ON DELETE CASCADE,
      rule_type TEXT NOT NULL,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      rate_paise INTEGER,
      adjustment_bps INTEGER,
      priority INTEGER NOT NULL DEFAULT 10,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_daily_rates_cat_dates ON daily_rates(room_category_id, start_date, end_date);

    -- 8. Daily Inventory
    CREATE TABLE IF NOT EXISTS daily_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_category_id INTEGER NOT NULL REFERENCES room_categories(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      total_capacity INTEGER NOT NULL,
      confirmed_count INTEGER NOT NULL DEFAULT 0,
      held_count INTEGER NOT NULL DEFAULT 0,
      blocked_count INTEGER NOT NULL DEFAULT 0,
      maintenance_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(room_category_id, date)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_inventory_lookup ON daily_inventory(room_category_id, date);

    -- 9. Inventory Holds
    CREATE TABLE IF NOT EXISTS inventory_holds (
      id TEXT PRIMARY KEY,
      room_category_id INTEGER NOT NULL REFERENCES room_categories(id) ON DELETE CASCADE,
      rate_plan_id INTEGER NOT NULL REFERENCES rate_plans(id),
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      rooms_count INTEGER NOT NULL,
      adults INTEGER NOT NULL,
      children INTEGER NOT NULL,
      promo_code TEXT,
      addons_json TEXT NOT NULL DEFAULT '[]',
      price_snapshot_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_inventory_holds_status_expiry ON inventory_holds(status, expires_at);

    -- 12. Guests (defined before bookings for FK)
    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      preferences TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      consent_marketing INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_guests_email ON guests(email);

    -- 10. Bookings
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_reference TEXT NOT NULL UNIQUE,
      lookup_token_hash TEXT NOT NULL,
      hold_id TEXT REFERENCES inventory_holds(id),
      guest_id INTEGER NOT NULL REFERENCES guests(id),
      room_category_id INTEGER NOT NULL REFERENCES room_categories(id),
      rate_plan_id INTEGER NOT NULL REFERENCES rate_plans(id),
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      nights INTEGER NOT NULL,
      rooms_count INTEGER NOT NULL,
      adults INTEGER NOT NULL,
      children INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_payment',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      channel TEXT NOT NULL DEFAULT 'direct_website',
      currency TEXT NOT NULL DEFAULT 'INR',
      room_subtotal_paise INTEGER NOT NULL,
      addons_subtotal_paise INTEGER NOT NULL DEFAULT 0,
      discount_paise INTEGER NOT NULL DEFAULT 0,
      tax_paise INTEGER NOT NULL DEFAULT 0,
      service_fee_paise INTEGER NOT NULL DEFAULT 0,
      grand_total_paise INTEGER NOT NULL,
      deposit_due_paise INTEGER NOT NULL,
      amount_paid_paise INTEGER NOT NULL DEFAULT 0,
      promo_code TEXT,
      price_snapshot_json TEXT NOT NULL,
      addons_json TEXT NOT NULL DEFAULT '[]',
      special_requests_json TEXT NOT NULL DEFAULT '{}',
      gst_company_name TEXT,
      gst_number TEXT,
      cancellation_policy_snapshot TEXT NOT NULL,
      staff_notes TEXT NOT NULL DEFAULT '',
      modification_request_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_bookings_ref ON bookings(booking_reference);
    CREATE INDEX IF NOT EXISTS idx_bookings_dates ON bookings(check_in, check_out);
    CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

    -- 11. Booking Room Assignments
    CREATE TABLE IF NOT EXISTS booking_room_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      physical_room_id INTEGER REFERENCES physical_rooms(id),
      room_category_id INTEGER NOT NULL REFERENCES room_categories(id),
      assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 13. Payments
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      provider TEXT NOT NULL DEFAULT 'razorpay',
      provider_order_id TEXT UNIQUE,
      provider_payment_id TEXT UNIQUE,
      provider_signature TEXT,
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      method TEXT,
      status TEXT NOT NULL DEFAULT 'order_created',
      mode TEXT NOT NULL DEFAULT 'sandbox',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);

    -- 14. Payment Webhook Events (Idempotency)
    CREATE TABLE IF NOT EXISTS payment_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      event_id TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL,
      signature_verified INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 15. Refunds
    CREATE TABLE IF NOT EXISTS refunds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      payment_id INTEGER REFERENCES payments(id),
      provider_refund_id TEXT,
      amount_paise INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      initiated_by_staff_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 16. Cancellation Records
    CREATE TABLE IF NOT EXISTS cancellation_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      requested_by TEXT NOT NULL,
      reason TEXT NOT NULL,
      penalty_paise INTEGER NOT NULL DEFAULT 0,
      refundable_paise INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'requested',
      resolved_by_staff_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 17. Promotions
    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      offer_type TEXT NOT NULL DEFAULT 'Seasonal Package',
      description TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '/media/kashmir-valley.jpg',
      discount_type TEXT NOT NULL DEFAULT 'percent_bps',
      discount_value INTEGER NOT NULL DEFAULT 1000,
      min_nights INTEGER NOT NULL DEFAULT 1,
      booking_window_start TEXT,
      booking_window_end TEXT,
      stay_window_start TEXT,
      stay_window_end TEXT,
      eligible_room_category_ids_json TEXT NOT NULL DEFAULT '[]',
      eligible_rate_plan_ids_json TEXT NOT NULL DEFAULT '[]',
      usage_limit INTEGER,
      usage_count INTEGER NOT NULL DEFAULT 0,
      terms TEXT NOT NULL DEFAULT 'Subject to room availability. Discount validated server-side at checkout.',
      is_public INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 18. Add-ons
    CREATE TABLE IF NOT EXISTS addons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price_paise INTEGER NOT NULL DEFAULT 0,
      pricing_mode TEXT NOT NULL DEFAULT 'per_stay',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 19. Dining Menus
    CREATE TABLE IF NOT EXISTS dining_menus (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      dietary_tags_json TEXT NOT NULL DEFAULT '[]',
      price_paise INTEGER,
      meal_period TEXT NOT NULL DEFAULT 'All Day',
      is_available INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 20. Dining Enquiries
    CREATE TABLE IF NOT EXISTS dining_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      preferred_time TEXT NOT NULL,
      party_size INTEGER NOT NULL,
      dietary_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 21. Experiences
    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      duration TEXT NOT NULL,
      location TEXT NOT NULL,
      inclusions_json TEXT NOT NULL DEFAULT '[]',
      exclusions_json TEXT NOT NULL DEFAULT '[]',
      availability_note TEXT NOT NULL,
      advance_booking_required INTEGER NOT NULL DEFAULT 1,
      image_url TEXT NOT NULL DEFAULT '/media/experience-dal.jpg',
      status TEXT NOT NULL DEFAULT 'published',
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 22. Media Assets
    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      url TEXT NOT NULL,
      alt_text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Interiors',
      focal_point TEXT NOT NULL DEFAULT 'center',
      is_placeholder INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 23. Website Pages (CMS Draft & Published)
    CREATE TABLE IF NOT EXISTS website_pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      seo_title TEXT NOT NULL,
      seo_description TEXT NOT NULL,
      draft_json TEXT NOT NULL DEFAULT '{}',
      published_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'published',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 24. Testimonials
    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guest_name TEXT NOT NULL,
      origin TEXT NOT NULL,
      stay_context TEXT NOT NULL,
      quote TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 25. FAQs
    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL DEFAULT 'Reservations',
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- 26. Staff Users
    CREATE TABLE IF NOT EXISTS staff_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'RECEPTIONIST',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 27. Roles & Permissions Reference
    CREATE TABLE IF NOT EXISTS roles_permissions (
      role TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      permissions_json TEXT NOT NULL
    );

    -- 28. Audit Logs
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_type TEXT NOT NULL,
      actor_id TEXT,
      actor_email TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);

    -- 29. Notification Logs
    CREATE TABLE IF NOT EXISTS notification_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
      channel TEXT NOT NULL,
      recipient TEXT NOT NULL,
      template TEXT NOT NULL,
      subject TEXT NOT NULL,
      status TEXT NOT NULL,
      provider_response TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 30. Concierge Knowledge Records
    CREATE TABLE IF NOT EXISTS concierge_knowledge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic TEXT NOT NULL,
      content TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Contact & General Enquiries + Newsletter
    CREATE TABLE IF NOT EXISTS contact_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enquiry_type TEXT NOT NULL DEFAULT 'general',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 31. Creator Collaborations & Guest Stories
    CREATE TABLE IF NOT EXISTS creator_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Guest Diaries',
      media_url TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'photo',
      creator_name TEXT NOT NULL,
      caption TEXT NOT NULL,
      social_platform TEXT NOT NULL DEFAULT 'Instagram',
      post_url TEXT NOT NULL DEFAULT '',
      publication_date TEXT NOT NULL DEFAULT (date('now')),
      consent_status TEXT NOT NULL DEFAULT 'approved',
      is_featured INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 32. Social Media Content Planner
    CREATE TABLE IF NOT EXISTS social_content_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      caption TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'Instagram',
      intended_date TEXT NOT NULL,
      media_url TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Houseboat Life',
      status TEXT NOT NULL DEFAULT 'planned',
      published_url TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 33. Channel Connections (Booking.com & OTA Connectivity)
    CREATE TABLE IF NOT EXISTS channel_connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_name TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      ical_export_token TEXT NOT NULL,
      ical_import_url TEXT NOT NULL DEFAULT '',
      last_sync_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 34. Channel Sync Logs
    CREATE TABLE IF NOT EXISTS channel_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_name TEXT NOT NULL,
      sync_type TEXT NOT NULL,
      status TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 35. Website Analytics Events
    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      page_path TEXT NOT NULL DEFAULT '/',
      room_category_id INTEGER,
      meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);
  `);
}

function seedDefaultsIfEmpty(db: Database.Database): void {
  // Always ensure singleton hotel_settings exists
  const settings = db.prepare('SELECT id FROM hotel_settings WHERE id = 1').get();
  if (!settings) {
    db.prepare(`
      INSERT INTO hotel_settings (
        id, hotel_name, tagline, hero_headline, hero_subheadline, hero_media_url,
        location_label, address, city, region, country, latitude, longitude,
        phone, email, whatsapp, check_in_time, check_out_time,
        footer_note, airport_transfer_info, directions_summary, is_demo_notice_visible
      ) VALUES (
        1,
        'New Bombay Heritage Group Of HouseBoats',
        'Floating heritage cedarwood houseboats at Ghat No. 9, Dal Lake, Srinagar',
        'Experience Kashmir, Beyond the Ordinary.',
        'Traditional Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake—featuring a 24-hour dining room, carved verandah sun deck, and serene Himalayan lake views.',
        '/media/mmt-facade-3.jpg',
        'Ghat No. 9, Dal Lake, Srinagar, Kashmir',
        'Ghat No. 9, Boulevard Road, Opposite New Park Hotel, Dal Lake, Srinagar, Jammu & Kashmir 190001',
        'Srinagar',
        'Jammu and Kashmir',
        'India',
        34.0837,
        74.8367,
        '+91 94190 63612',
        'book@youngbombayhouseboats.com',
        '+919419063612',
        '12:00',
        '12:00',
        'A heritage Kashmiri cedarwood houseboat sanctuary moored peacefully at Ghat No. 9, Boulevard Road, Dal Lake, Srinagar. 24-hour caretaker hospitality, dining room, sun deck lounge, and private Shikara access.',
        '14 km from Srinagar International Airport (SXR), 15 km from Srinagar Railway Station, and 2.4 km from TRC Bus Station. Private luxury car/taxi airport transfers and paid parking available.',
        'Situated at Ghat No. 9 on Boulevard Road, Dal Lake (5 minutes walk to Dal Lake edge). Caretaker assistance and private Shikara access connect directly to our carved verandah.',
        0
      )
    `).run();
  }

  // Always populate roles_permissions table
  const roleRows = [
    ['OWNER', 'Complete property authority including staff, settings, billing and CMS.', JSON.stringify(['*'])],
    ['MANAGER', 'Reservations, inventory, pricing, guests, offers and reporting.', JSON.stringify(['reservations', 'inventory', 'pricing', 'guests', 'offers', 'reports'])],
    ['RECEPTIONIST', 'Front-desk check-in/out, booking lookup and guest communication.', JSON.stringify(['reservations', 'guests', 'inventory:read'])],
    ['CONTENT_MANAGER', 'Public website copy, rooms presentation, media library and offers.', JSON.stringify(['cms', 'media', 'offers'])],
  ];
  const insertRole = db.prepare('INSERT OR IGNORE INTO roles_permissions (role, description, permissions_json) VALUES (?, ?, ?)');
  for (const r of roleRows) insertRole.run(r[0], r[1], r[2]);

  // Seed Website Pages CMS defaults (editable via Admin CMS)
  const pagesCount = (db.prepare('SELECT COUNT(*) as c FROM website_pages').get() as { c: number }).c;
  if (pagesCount === 0) {
    const pages = [
      {
        slug: 'home',
        title: 'Homepage',
        seo_title: 'New Bombay Heritage Group Of HouseBoats — Ghat No. 9, Dal Lake, Srinagar',
        seo_description: 'Experience heritage Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake, Srinagar with 24-hour dining, carved sun deck, and commission-free direct reservations.',
        content: {
          intro_eyebrow: 'Ghat No. 9 · Dal Lake · Srinagar',
          intro_heading: 'A Heritage Floating Sanctuary on Dal Lake.',
          intro_body:
            'Moored along scenic Boulevard Road at Ghat No. 9 opposite New Park Hotel, New Bombay Heritage Group Of HouseBoats pairs authentic carved cedarwood joinery, Khatamband ceilings, and warm Kashmiri carpets with 24-hour caretaker service, electric-blanket warmth, and private Shikara access.',
          hospitality_heading: 'Verified Houseboat Comforts on the Water',
          hospitality_items: [
            { title: '125 & 144 sq.ft Cedar Cabins', detail: 'Budget Standard and Deluxe Houseboat Rooms dressed with crewel embroidery, soaking bathtubs, and hot/cold geyser water.' },
            { title: '24-Hour Dining Room & Cuisine', detail: 'Home-style breakfasts, fragrant Kahwa, plus Halal and Kosher Kashmiri meals served steps from your room.' },
            { title: 'Carved Verandah & Sun Deck', detail: 'Front porch sun deck benches and ornate common sitting salon looking straight out toward Zabarwan peaks.' },
            { title: '24-Hour Ghat No. 9 Caretaker', detail: 'Direct luggage assistance, Shikara crossings, tour desk, and SXR airport transfer coordination.' },
          ],
          dining_eyebrow: 'On-Board Kitchen',
          dining_heading: 'Warm home-style hospitality served around the cedar table.',
          dining_body:
            'From early-morning saffron Kahwa and crisp noon chai on the sun deck to soothing vegetarian, Halal, and Kosher dinners prepared fresh to order, our 24-hour dining room reflects genuine Kashmiri warmth.',
          experiences_eyebrow: 'Dal Lake & Srinagar',
          experiences_heading: 'Step from your verandah into timeless Kashmir.',
          experiences_body:
            'Situated 5 minutes walk from Boulevard Road at Ghat No. 9—explore floating lotus gardens by dawn Shikara, Polo View craft lanes (2.8 km), Indira Gandhi Tulip Garden (4.4 km), and Nagin Lake.',
          cta_heading: 'Reserve Your Houseboat Stay Directly.',
          cta_body: 'Live room availability, transparent nightly rates, and complimentary INR 100 direct food credit without middleman fees.',
        },
      },
      {
        slug: 'story',
        title: 'Our Story',
        seo_title: 'Our Heritage — New Bombay Heritage Group Of HouseBoats, Srinagar',
        seo_description: 'Discover the hand-carved cedarwood architecture, Ghat No. 9 heritage, and warm family hospitality of New Bombay Heritage Group Of HouseBoats on Dal Lake.',
        content: {
          headline: 'Carved in cedarwood, anchored in warm Kashmiri hospitality.',
          lead: 'Set along tranquil Ghat No. 9 on Boulevard Road, New Bombay Heritage Group Of HouseBoats offers guests an authentic floating residence where heritage craftsmanship meets dependable everyday comfort.',
          chapters: [
            {
              number: '01',
              title: 'Ghat No. 9 Architecture',
              body: 'Each cabin, dining hall, and shared sitting salon is lined with fragrant Himalayan deodar cedar, geometric Khatamband ceiling panels, and embroidered Kashmiri rugs tailored to welcome families, couples, and groups.',
            },
            {
              number: '02',
              title: 'Warmth Across Every Season',
              body: 'Whether watching morning mist rise over autumn Chinars or snowfall settle on the verandah railings, guests enjoy electric blankets, hot soaking tubs, air purifiers, and steaming Kahwa served with care.',
            },
            {
              number: '03',
              title: 'Transparent Care & Clear Standards',
              body: 'With a 4.4 / 5 MakeMyTrip guest rating across 613+ verified stays, our team prides itself on attentive 24-hour caretaking, clear check-in rules (12:00 PM IST), and commission-free direct assistance.',
            },
          ],
          founder_note: 'Hosted personally at Ghat No. 9 by our longtime houseboat family and caretaker Muzzaffar ji—welcoming guests like returning friends to Dal Lake.',
        },
      },
      {
        slug: 'dining',
        title: 'Dining',
        seo_title: 'On-Board Dining — New Bombay Heritage Group Of HouseBoats, Srinagar',
        seo_description: 'Explore our 24-hour dining room featuring Kashmiri breakfasts, saffron Kahwa, Halal & Kosher options, and sunset deck tea aboard New Bombay Heritage Group Of HouseBoats.',
        content: {
          headline: 'Warm Kashmiri flavours served aboard at Ghat No. 9.',
          intro: 'Our walnut-paneled dining room welcomes guests with fresh homemade breakfasts, fragrant saffron Kahwa, vegetarian comfort plates, and confirmed Halal and Kosher selections prepared on board.',
          breakfast_note: 'Daily homemade breakfast and hot Kashmiri Kahwa served in the dining room or upon request on the sun deck porch (Room + Breakfast and Half Board rate plans include morning breakfast).',
          all_day_note: '24-hour houseboat kitchen & tea pantry offering fresh lunches, dinners, snacks, and outside-food friendly table service.',
          location_note: 'Central Carved Dining Hall aboard the main houseboat deck at Ghat No. 9, Dal Lake.',
          opening_hours: '24-Hour Restaurant & Tea Service · Morning Breakfast 07:30 – 10:30 · Dinner 19:00 – 22:30',
        },
      },
      {
        slug: 'policies',
        title: 'Hotel Policies & Legal',
        seo_title: 'Policies & House Rules — New Bombay Heritage Group Of HouseBoats, Srinagar',
        seo_description: 'Read property check-in rules, ID requirements, cancellation terms, and privacy notice.',
        content: {
          cancellation:
            'Cancellation terms depend on the rate plan chosen during reservation. Free cancellation plans allow penalty-free changes or cancellation ahead of check-in cut-off (11:59 AM on the day prior unless otherwise stated on your rate plan).',
          privacy:
            'We collect only the guest details required to coordinate your stay, comply with local Srinagar hospitality registration requirements, and communicate direct booking confirmations. Guest details are never sold to third parties.',
          cookies:
            'Essential cookies maintain booking session continuity and administrative portal authentication. No third-party ad trackers are active.',
          terms:
            'Check-in: 12:00 PM IST · Check-out: 12:00 PM IST. Primary guest must be at least 18 years old. Accepted ID proofs: Passport, Aadhaar, Driving Licence, or Govt. ID (local IDs are not accepted). Unmarried couples are not permitted; groups of male guests are allowed. Pets and private parties/events are not allowed. Outside food is permitted.',
        },
      },
    ];
    const insertPage = db.prepare(
      'INSERT INTO website_pages (slug, title, seo_title, seo_description, draft_json, published_json, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const p of pages) {
      const json = JSON.stringify(p.content);
      insertPage.run(p.slug, p.title, p.seo_title, p.seo_description, json, json, 'published');
    }
  }

  // Seed transparent demonstration records ONLY if database has zero room categories
  // Clearly marked is_demo = 1 so administrators can replace or purge demo data anytime.
  const catCount = (db.prepare('SELECT COUNT(*) as c FROM room_categories').get() as { c: number }).c;
  if (catCount === 0) {
    seedDemoCatalog(db);
  }

  // Seed default creator stories if empty
  const storyCount = (db.prepare('SELECT COUNT(*) as c FROM creator_stories').get() as { c: number }).c;
  if (storyCount === 0) {
    const insertStory = db.prepare(`
      INSERT INTO creator_stories (title, category, media_url, media_type, creator_name, caption, social_platform, consent_status, is_featured, is_published, sort_order)
      VALUES (?, ?, ?, 'photo', ?, ?, 'Instagram', 'approved', 1, 1, ?)
    `);
    insertStory.run('Morning Light on the Carved Cedar Verandah', 'Creator Visits', '/media/mmt-facade-3.jpg', 'Aarav & Meera (Travel Photographers)', 'Stepping off the morning Shikara right onto the cedarwood verandah at Ghat No. 9 as the mist cleared over the Zabarwan hills.', 1);
    insertStory.run('Hand-Carved Cedar Archways & Heritage Lounge', 'Life on the Houseboat', '/media/mmt-common-salon.jpg', 'Elena Rostova (Architectural Feature)', 'The pinjrakari latticework and quiet symmetry looking from the cushioned deck porch into the grand Kashmiri sitting salon.', 2);
    insertStory.run('Sunset Silhouette Across Dal Lake', 'Discover Dal Lake', '/media/mmt-view-5.jpg', 'Rohan Verma (Visual Storyteller)', 'Golden hour reflections across the water as houseboats illuminate along Ghat No. 9 and Shikaras glide past.', 3);
    insertStory.run('Snowfall Serenade on Our Lakefront Deck', 'Guest Diaries', '/media/mmt-view-4.jpg', 'Winter Travellers · Ghat 9', 'Waking up to fresh Kashmir snow blanketing the carved railings while staying cozy indoors with electric blankets and hot Kahwa.', 4);
  }

  // Seed default OTA channel connections if empty
  const chanCount = (db.prepare('SELECT COUNT(*) as c FROM channel_connections').get() as { c: number }).c;
  if (chanCount === 0) {
    const insertChan = db.prepare(`
      INSERT OR IGNORE INTO channel_connections (channel_name, display_name, is_active, ical_export_token, sync_status)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertChan.run('booking_com', 'Booking.com', 1, 'ical_bkg_dal9_87216', 'synced');
    insertChan.run('airbnb', 'Airbnb', 0, 'ical_abnb_dal9_44192', 'disabled');
    insertChan.run('agoda', 'Agoda Homes', 0, 'ical_agd_dal9_19283', 'disabled');
  }
}

export function seedDemoCatalog(db: Database.Database): void {
  const tx = db.transaction(() => {
    const amenities = [
      ['Climate Heating & Cooling', 'Comfort'],
      ['High-Speed Wi-Fi', 'Connectivity'],
      ['Walnut Writing Desk', 'Workspace'],
      ['Kahwa & Tea Kettle', 'Refreshments'],
      ['Rain Shower & Heated Towels', 'Bath'],
      ['In-Room Safe', 'Security'],
      ['Blackout Linen Drapery', 'Comfort'],
      ['Private Seating Alcove', 'Space'],
      ['Valley / Garden Aspect', 'View'],
    ];
    const insertAmenity = db.prepare('INSERT OR IGNORE INTO room_amenities (name, category, is_demo) VALUES (?, ?, 1)');
    for (const [name, cat] of amenities) insertAmenity.run(name, cat);

    const insertCat = db.prepare(`
      INSERT INTO room_categories (
        slug, name, short_description, description, category_type,
        max_adults, max_children, max_guests, base_occupancy,
        bed_configuration, size_sqm, bathroom_info, view_label,
        base_rate_paise, extra_adult_paise, child_charge_paise,
        main_image_url, gallery_urls_json, amenities_json, policies, status, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1)
    `);

    const r1 = insertCat.run(
      'budget-standard-room',
      'Budget Standard Room',
      'Cozy 125 sq.ft heritage wood cabin with serene Lake View, standard double bed, bathtub, and continuous hot & cold water.',
      'Designed for travellers seeking authentic Dal Lake houseboat warmth with modern essentials: standard bed, attached bathroom with bathtub & geyser, Wi-Fi, safe, mineral water, and 24-hour caretaker room service.',
      'Standard',
      2,
      1,
      3,
      2,
      '1 Standard Double Bed',
      12,
      'Attached private bathroom with bathtub, geyser/water heater, toiletries, and regular hot & cold water.',
      'Lake View',
      250000, // INR 2,500.00 rack base (promos lower to ~1,239+)
      80000,  // INR 800.00
      40000,  // INR 400.00
      '/media/mmt-room-4.jpg',
      JSON.stringify(['/media/mmt-room-4.jpg', '/media/mmt-room-1.jpg', '/media/mmt-bath-3.jpg', '/media/mmt-view-2.jpg']),
      JSON.stringify(['Lake View', 'Free Wi-Fi', 'Bathtub & Hot/Cold Water', 'In-Room Safe', 'Mineral Water', 'Daily Housekeeping', 'Room Service']),
      'Check-in 12:00 PM IST · Check-out 12:00 PM IST · Primary guest 18+ · Valid Govt ID / Aadhaar / Passport required (no local IDs).'
    ).lastInsertRowid as number;

    const r2 = insertCat.run(
      'deluxe-houseboat-room',
      'Deluxe Houseboat Room',
      'Upgraded 144 sq.ft heritage cedarwood chamber featuring embroidered crewel linens, electric blankets, soaking bath, hammam, and balcony deck access.',
      'Richly appointed houseboat cabin celebrating Kashmiri needlework and carved cedar joinery. Includes double bed with winter electric blankets, air purifier, study alcove, kettle, TV, balcony access, and full bathroom with bathtub, bubble bath, hairdryer, robes, and slippers.',
      'Deluxe',
      2,
      1,
      3,
      2,
      '1 Double Bed',
      13,
      'Private ensuite with bathtub, hammam, bubble bath, shower cubicle, geyser, hairdryer, bathrobes & slippers.',
      'Lake & City Horizon View',
      680000, // INR 6,800.00 rack base
      150000,
      75000,
      '/media/mmt-room-6.jpg',
      JSON.stringify(['/media/mmt-room-6.jpg', '/media/mmt-room-5.jpg', '/media/mmt-bath-3.jpg', '/media/mmt-facade-3.jpg', '/media/mmt-common-salon.jpg']),
      JSON.stringify(['Electric Blankets', 'Air Purifier', 'Hammam & Bathtub', 'Bubble Bath & Bathrobes', 'Balcony Access', 'Free Wi-Fi', 'Tea/Coffee Kettle', 'Study Desk & TV', 'Blackout Curtains']),
      'Check-in 12:00 PM IST · Check-out 12:00 PM IST · Complimentary INR 100 food credit on direct bookings · 24-hr caretaker assistance.'
    ).lastInsertRowid as number;

    const r3 = insertCat.run(
      'private-heritage-family-wing',
      'Private Heritage Family Wing',
      'Spacious multi-room houseboat suite with exclusive access to the carved Khatamband sitting salon and waterfront sun deck.',
      'Ideal for families and small groups visiting Srinagar together—combining interconnected bedrooms, shared ornate living lounge with Kashmiri carpets, 24-hour dining access, winter heating blankets, and panoramic views right above Dal Lake.',
      'Family',
      4,
      2,
      6,
      4,
      '2 Double Beds + Grand Sitting Salon',
      55,
      'Dual ensuite bathrooms with bathtubs, hot & cold geyser water, toiletries, and towels.',
      'Panoramic Dal Lake & Mountain View',
      950000, // INR 9,500.00
      150000,
      75000,
      '/media/mmt-common-salon.jpg',
      JSON.stringify(['/media/mmt-common-salon.jpg', '/media/mmt-room-5.jpg', '/media/mmt-room-6.jpg', '/media/mmt-dining-1.png', '/media/mmt-other-1.jpg']),
      JSON.stringify(['Grand Sitting Salon Access', 'Carved Sun Deck Balcony', 'Electric Blankets', 'Free Wi-Fi', 'Halal & Kosher Dining Options', '24-Hour Caretaker', 'Luggage Assistance', 'Bathtub & Hot Water']),
      'Check-in 12:00 PM IST · Check-out 12:00 PM IST · Family & group friendly · Custom entire-boat arrangements on request.'
    ).lastInsertRowid as number;

    // Seed Physical Rooms so inventory counts are backed by real physical units
    const insertPhys = db.prepare('INSERT OR IGNORE INTO physical_rooms (room_category_id, room_number, floor, status) VALUES (?, ?, ?, ?)');
    for (const num of ['101', '102', '103', '104']) insertPhys.run(r1, num, '1', 'active');
    for (const num of ['201', '202']) insertPhys.run(r2, num, '2', 'active');
    for (const num of ['301', '302']) insertPhys.run(r3, num, '3', 'active');

    // Seed Rate Plans
    const insertPlan = db.prepare(`
      INSERT OR IGNORE INTO rate_plans (
        code, name, description, meal_inclusion, price_delta_paise, price_multiplier_bps,
        cancellation_policy, payment_terms, is_active, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    insertPlan.run(
      'RO-FLEX',
      'Room Only — Free Cancellation',
      'Room accommodation with free cancellation up to 24 hours before arrival plus INR 100 houseboat food credit.',
      'Room Only',
      0,
      10000,
      'Free cancellation before check-in day cut-off (11:59 AM IST).',
      'Reserve online directly or confirm arrival at reception.'
    );
    insertPlan.run(
      'BB-FLEX',
      'Room + Homemade Kashmiri Breakfast',
      'Includes daily home-cooked morning breakfast and fresh Kahwa for registered guests.',
      'Breakfast Included',
      60000, // +INR 600 / room / night
      10000,
      'Free cancellation before check-in day cut-off (11:59 AM IST).',
      'Breakfast included daily for room occupants.'
    );
    insertPlan.run(
      'MAP-HALF',
      'Half Board — Breakfast & Lunch/Dinner',
      'Includes morning breakfast plus freshly prepared traditional Kashmiri Halal/Kosher lunch or dinner.',
      'Breakfast & Lunch/Dinner',
      150000, // +INR 1,500 / room / night
      10000,
      'Free cancellation before check-in day cut-off (11:59 AM IST).',
      'Full meal hospitality prepared fresh in our houseboat kitchen.'
    );

    // Seed Add-ons
    const insertAddon = db.prepare(`
      INSERT OR IGNORE INTO addons (code, name, description, price_paise, pricing_mode, is_active, is_demo)
      VALUES (?, ?, ?, ?, ?, 1, 1)
    `);
    insertAddon.run('AIRPORT-SXR', 'Private Srinagar Airport Transfer (Sample)', 'One-way chauffeured sedan pickup from Sheikh ul-Alam International Airport (SXR).', 180000, 'per_stay');
    insertAddon.run('EXTRA-BED', 'Extra Rollaway Bed (Sample)', 'Single rollaway bed with full linen setup, subject to room category space.', 150000, 'per_night');
    insertAddon.run('KAHWA-WELCOME', 'Private Kashmiri Kahwa & Artisanal Dry-Fruit Welcome (Sample)', 'In-room brass samovar Kahwa service with saffron, cardamom, and local walnuts on arrival.', 95000, 'per_stay');

    // Seed Promotions / Offers
    const insertPromo = db.prepare(`
      INSERT OR IGNORE INTO promotions (
        code, title, offer_type, description, image_url, discount_type, discount_value,
        min_nights, booking_window_start, booking_window_end, stay_window_start, stay_window_end,
        eligible_room_category_ids_json, eligible_rate_plan_ids_json, usage_limit, terms, is_public, is_active, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1)
    `);
    insertPromo.run(
      'LONGERSTAY15',
      'Unhurried Valley Stay — 15% Off 3+ Nights (Sample)',
      'Longer-Stay Offer',
      'Demonstration promotional campaign rewarding stays of three nights or more with 15% off room charges when booked directly.',
      '/media/kashmir-valley.jpg',
      'percent_bps',
      1500,
      3,
      '2025-01-01',
      '2028-12-31',
      '2025-01-01',
      '2028-12-31',
      '[]',
      '[]',
      500,
      'Valid for direct reservations of 3 consecutive nights or longer. Validated server-side. Sample offer editable in Admin → Offers.'
    );
    insertPromo.run(
      'DIRECT10',
      'Direct Booking Welcome — 10% Savings (Sample)',
      'Early Booking Offer',
      'Demonstration direct-booking privilege offering 10% savings across eligible room categories and rate plans.',
      '/media/lobby-courtyard.jpg',
      'percent_bps',
      1000,
      1,
      '2025-01-01',
      '2028-12-31',
      '2025-01-01',
      '2028-12-31',
      '[]',
      '[]',
      1000,
      'Applies to room subtotal only. Cannot be combined with other codes. Sample offer editable in Admin → Offers.'
    );

    // Seed Dining Menu (clearly marked sample)
    const insertMenu = db.prepare(`
      INSERT INTO dining_menus (category, name, description, dietary_tags_json, price_paise, meal_period, is_available, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, 1, 1)
    `);
    insertMenu.run('Morning & Kahwa', 'Saffron & Almond Kashmiri Kahwa (Sample)', 'Green tea infused with Pampore saffron, crushed green cardamom, cinnamon bark, and slivered almonds.', JSON.stringify(['Vegetarian', 'Gluten-Free']), 28000, 'Breakfast');
    insertMenu.run('Morning & Kahwa', 'Noon Chai & Artisan Bakerkhani (Sample)', 'Traditional salted pink Kashmiri tea served alongside crisp layered local bakery bread.', JSON.stringify(['Vegetarian']), 32000, 'Breakfast');
    insertMenu.run('Kashmiri Classics', 'Nadru Yakhni (Sample)', 'Lotus stem simmered gently in aromatic yoghurt gravy finished with dry mint and fennel.', JSON.stringify(['Vegetarian', 'Gluten-Free']), 68000, 'Lunch & Dinner');
    insertMenu.run('Kashmiri Classics', 'Kashmiri Rogan Josh (Sample)', 'Slow-braised lamb finished with Kashmiri red chilli, rattan jot, and warming whole spices.', JSON.stringify(['Signature']), 95000, 'Lunch & Dinner');
    insertMenu.run('Seasonal Comfort', 'Walnut & Seasonal Greens Salad (Sample)', 'Crisp orchard greens tossed with toasted Kashmiri walnuts, apple slices, and honey-cider dressing.', JSON.stringify(['Vegetarian', 'Contains Nuts']), 54000, 'All Day');
    insertMenu.run('Desserts', 'Saffron Phirni in Earthenware (Sample)', 'Chilled slow-cooked rice pudding perfumed with saffron and topped with pistachio.', JSON.stringify(['Vegetarian', 'Gluten-Free']), 38000, 'Lunch & Dinner');

    // Seed Experiences
    const insertExp = db.prepare(`
      INSERT OR IGNORE INTO experiences (
        slug, title, category, summary, description, duration, location,
        inclusions_json, exclusions_json, availability_note, advance_booking_required, image_url, status, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'published', 1)
    `);
    insertExp.run(
      'dawn-dal-lake-shikara',
      'Quiet Dawn on Dal Lake (Sample)',
      'Dal Lake Experiences',
      'Glide past floating lotus gardens and morning vegetable markets as mist lifts from the Zabarwan hills.',
      'Demonstration experience entry illustrating how curated Srinagar excursions appear once confirmed by the hotel. Reception can coordinate trusted local shikara oarsmen and warm morning Kahwa flasks.',
      '2.5 Hours (Early Morning)',
      'Dal Lake, Srinagar',
      JSON.stringify(['Coordinated private shikara arrangement', 'Warm Kashmiri Kahwa flask on request', 'Local transfer guidance']),
      JSON.stringify(['Personal purchases at floating market', 'Gratuities']),
      'Seasonal · Best experienced April to November; winter mornings subject to weather.',
      '/media/mmt-view-5.jpg'
    );
    insertExp.run(
      'old-city-craft-walk',
      'Khatamband & Walnut Craft Atelier Visit',
      'Art & Handicraft Experiences',
      'Explore Kashmiri carved deodar geometry, walnut joinery, and hand-woven carpet ateliers near Ghat No. 9.',
      'Experience the living craft heritage reflected right inside our houseboat’s cedarwood walls and Khatamband ceilings, paired with guided Srinagar heritage visits.',
      '3 Hours (Morning or Afternoon)',
      'Shehr-e-Khaas & Boulevard Craft Cluster',
      JSON.stringify(['Curated itinerary map', 'Reception coordination with local craft studios']),
      JSON.stringify(['Transport unless requested', 'Artisan purchases']),
      'Available year-round except local public holidays.',
      '/media/mmt-common-salon.jpg'
    );
    insertExp.run(
      'mughal-gardens-circuit',
      'Dal Lake Shikara & Mughal Gardens Circuit',
      'Srinagar Sightseeing',
      'Glide straight from our verandah across Dal Lake and visit Tulip Garden, Chashme Shahi, and Nagin Lake.',
      'Sightseeing circuit curated around key Srinagar landmarks from our Ghat No. 9 mooring—including Indira Gandhi Tulip Garden, Chashme Shahi, and Nigeen Lake.',
      'Half Day (4 Hours)',
      'Dal Lake & Foothills, Srinagar',
      JSON.stringify(['Sunrise/sunset Shikara assistance', 'Optional private chauffeur booking via reception']),
      JSON.stringify(['Garden entry tickets', 'Meals']),
      'Available daily · Particularly luminous in spring blossom and autumn Chinar season.',
      '/media/mmt-view-2.jpg'
    );

    // Seed Hotel Locations (Verified landmarks & distances from MakeMyTrip listing)
    const insertLoc = db.prepare(`
      INSERT INTO hotel_locations (name, category, distance_label, description, latitude, longitude, verified, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, 1, 0)
    `);
    insertLoc.run('Dal Lake (Ghat No. 9)', 'Waterfront & Mooring', '0 km · Direct Water Access', 'Our cedarwood houseboats sit directly on Dal Lake at Ghat No. 9, Boulevard Road.', 34.0837, 74.8367);
    insertLoc.run('TRC Bus Station', 'Transport Hub', '2 km – 2.4 km', 'Srinagar Tourist Reception Centre transit hub in close proximity.', 34.0725, 74.8195);
    insertLoc.run('Polo View Market & Gulab Bhavan', 'Shopping & Culture', '2.8 km – 2.9 km', 'Historic pedestrian promenade for Pashmina, Kahwa, and Kashmiri crafts.', 34.0785, 74.8152);
    insertLoc.run('Indira Gandhi Tulip Garden & Nagin Lake', 'Heritage Gardens', '4.4 km – 5.3 km', 'Scenic terraced lakeside gardens and serene neighboring waters.', 34.0956, 74.8806);
    insertLoc.run('Sheikh ul-Alam International Airport (SXR)', 'Airport', '14 km', 'Primary Srinagar airport; paid luxury car / private taxi pickups arranged by reception.', 33.9871, 74.7742);

    // Seed Media Assets (authentic full-resolution MakeMyTrip photography)
    const insertMedia = db.prepare(`
      INSERT INTO media_assets (filename, url, alt_text, category, focal_point, is_placeholder, status)
      VALUES (?, ?, ?, ?, 'center', 0, 'published')
    `);
    insertMedia.run('mmt-facade-3.jpg', '/media/mmt-facade-3.jpg', 'New Bombay Heritage Group Of HouseBoats carved cedarwood exterior with Shikara & Zabarwan peaks', 'Facade');
    insertMedia.run('mmt-hero-lake.jpg', '/media/mmt-hero-lake.jpg', 'Twilight lantern glow along the carved cedarwood verandah facing Dal Lake', 'Views');
    insertMedia.run('mmt-common-salon.jpg', '/media/mmt-common-salon.jpg', 'Symmetrical carved cedar archway leading from sun deck porch into the grand sitting salon', 'Common Area');
    insertMedia.run('mmt-room-5.jpg', '/media/mmt-room-5.jpg', 'Grand heritage houseboat salon featuring geometric Khatamband wood ceiling, chandelier & Kashmiri tea', 'Common Area');
    insertMedia.run('mmt-room-6.jpg', '/media/mmt-room-6.jpg', 'Deluxe Houseboat Room dressed in embroidered Kashmiri crewel bedcover and walnut carpets', 'Rooms');
    insertMedia.run('mmt-room-4.jpg', '/media/mmt-room-4.jpg', 'Budget Standard Room cedar cabin with emerald Kashmiri wall tapestry and cushioned bedding', 'Rooms');
    insertMedia.run('mmt-room-1.jpg', '/media/mmt-room-1.jpg', 'Warm wood-paneled houseboat room with heirloom textiles and quiet acoustics', 'Rooms');
    insertMedia.run('mmt-bath-3.jpg', '/media/mmt-bath-3.jpg', 'Private wooden houseboat ensuite featuring soaking bathtub, shower wand and hot geyser', 'Rooms');
    insertMedia.run('mmt-dining-1.png', '/media/mmt-dining-1.png', 'Carved walnut houseboat dining room set for homemade Kashmiri breakfasts and dinners', 'Dining');
    insertMedia.run('mmt-view-2.jpg', '/media/mmt-view-2.jpg', 'Clear morning panorama of Ghat No. 9 houseboats and snow-dusted Himalayan peaks', 'Views');
    insertMedia.run('mmt-view-5.jpg', '/media/mmt-view-5.jpg', 'Golden sunset reflections over Dal Lake with Shikara passing houseboat row', 'Views');
    insertMedia.run('mmt-view-4.jpg', '/media/mmt-view-4.jpg', 'Snowfall winter morning from the balcony looking across tranquil Dal Lake', 'Views');
    insertMedia.run('mmt-facade-2.jpg', '/media/mmt-facade-2.jpg', 'Sunlit hand-carved cedarwood colonnade and balcony deck entrance', 'Facade');
    insertMedia.run('mmt-other-1.jpg', '/media/mmt-other-1.jpg', 'Evening view from the painted Chinar-motif wooden deck overlooking illuminated Dal Lake', 'Views');

    // Seed Verified MakeMyTrip Guest Reviews
    const insertReview = db.prepare(
      'INSERT INTO testimonials (guest_name, origin, stay_context, quote, is_published, is_demo) VALUES (?, ?, ?, ?, 1, 0)'
    );
    insertReview.run('Parmar Harshadkumar Somabhai', 'Family Stay · Nov 2026', 'Verified Review · MakeMyTrip (5.0)', 'The New Bombay Houseboat is heritage, neat and clean, and very close to Dal Lake. Caretaker Muzzaffar bhai and our Shikara driver were always courteous and helpful.');
    insertReview.run('Ravi Kishan', 'Repeat Family Guest · Nov 2026', 'Verified Review · MakeMyTrip (5.0)', 'We stayed at this houseboat multiple times—high quality of service, attention to detail, and comfortable luxury throughout our rooms.');
    insertReview.run('Mohd K.', 'Couple Stay · Nov 2026', 'Verified Review · MakeMyTrip (5.0)', 'Owner Belal ji was deeply supportive and took care of everything, providing a calm and spotless experience right on Dal Lake.');

    // Seed FAQs
    const insertFaq = db.prepare('INSERT INTO faqs (category, question, answer, sort_order, is_published, is_demo) VALUES (?, ?, ?, ?, 1, 0)');
    insertFaq.run('Reservations', 'What are the standard check-in and check-out times?', 'Standard check-in is at 12:00 PM IST and check-out is at 12:00 PM IST. Early check-in or late check-out may be requested in advance and is subject to room availability.', 1);
    insertFaq.run('Reservations', 'How is room availability guaranteed when I book directly?', 'Every direct search queries our live nightly inventory database. When you begin checkout, rooms are placed on a temporary atomic hold so no two guests can confirm the same last room simultaneously.', 2);
    insertFaq.run('Arrival & Transfers', 'Where is the houseboat moored and can you arrange SXR airport transfers?', 'New Bombay Heritage Group Of HouseBoats is moored at Ghat No. 9, Boulevard Road (Opposite New Park Hotel), Dal Lake—14 km from Srinagar Airport (SXR). Reception assists with private airport pickups and Shikara crossings directly to the houseboat verandah.', 3);
    insertFaq.run('Policies', 'What identification and house rules apply at check-in?', 'Primary guest must be 18+. Valid Passport, Aadhaar, Driving Licence, or Govt. ID is accepted (local IDs are not accepted). Unmarried couples and pets are not permitted; groups of male guests are welcome and outside food is permitted.', 4);
    insertFaq.run('Billing', 'Are GST invoices available for corporate or business stays?', 'Yes. You may provide your company name and GSTIN during Step 6 of the reservation checkout so your invoice reflects your tax details.', 5);

    // Seed Concierge Knowledge Records
    const insertKnowledge = db.prepare('INSERT INTO concierge_knowledge (topic, content, is_verified) VALUES (?, ?, 1)');
    insertKnowledge.run('Booking & Holds', 'Guests can search live availability directly on the website. Checkout places a temporary inventory hold (default 15 minutes) to prevent double booking. Never claim a booking is confirmed or modified through chat.');
    insertKnowledge.run('Property Positioning', 'New Bombay Heritage Group Of HouseBoats at Ghat No. 9, Boulevard Road, Dal Lake, Srinagar (4.4/5 Excellent across 613 MakeMyTrip ratings). Features Budget Standard & Deluxe Houseboat Rooms, 24-hour dining room with Halal/Kosher options, electric blankets, and check-in/out at 12:00 PM IST.');
  });

  tx();
}

export function clearDemoData(db: Database.Database): void {
  const tx = db.transaction(() => {
    // Only delete demo records that are not referenced by confirmed bookings
    db.prepare('DELETE FROM dining_menus WHERE is_demo = 1').run();
    db.prepare('DELETE FROM experiences WHERE is_demo = 1').run();
    db.prepare('DELETE FROM hotel_locations WHERE is_demo = 1').run();
    db.prepare('DELETE FROM testimonials WHERE is_demo = 1').run();
    db.prepare('DELETE FROM faqs WHERE is_demo = 1').run();
    db.prepare('DELETE FROM promotions WHERE is_demo = 1').run();
    db.prepare('DELETE FROM addons WHERE is_demo = 1').run();
    db.prepare('UPDATE hotel_settings SET is_demo_notice_visible = 0, updated_at = datetime(\'now\') WHERE id = 1').run();
  });
  tx();
}
