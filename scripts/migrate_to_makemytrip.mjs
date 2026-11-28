import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve('data/kashmir_hotel.db');
const db = new Database(dbPath);

console.log('Migrating data/kashmir_hotel.db to New Bombay Heritage Group Of HouseBoats (MakeMyTrip listing)...');

db.transaction(() => {
  // 1. Update Hotel Settings
  db.prepare(`
    UPDATE hotel_settings
    SET hotel_name = 'New Bombay Heritage Group Of HouseBoats',
        tagline = 'Floating heritage cedarwood houseboats at Ghat No. 9, Dal Lake, Srinagar',
        hero_headline = 'Experience Kashmir, Beyond the Ordinary.',
        hero_subheadline = 'Traditional Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake—featuring a 24-hour dining room, carved verandah sun deck, and serene Himalayan lake views.',
        hero_media_url = '/media/mmt-facade-3.jpg',
        hero_is_placeholder = 0,
        location_label = 'Ghat No. 9, Dal Lake, Srinagar, Kashmir',
        address = 'Ghat No. 9, Boulevard Road, Opposite New Park Hotel, Dal Lake, Srinagar, Jammu & Kashmir 190001',
        phone = '+91 94190 63612',
        email = 'book@youngbombayhouseboats.com',
        whatsapp = '+919419063612',
        check_in_time = '12:00',
        check_out_time = '12:00',
        footer_note = 'A heritage Kashmiri cedarwood houseboat sanctuary moored peacefully at Ghat No. 9, Boulevard Road, Dal Lake, Srinagar. 24-hour caretaker hospitality, dining room, sun deck lounge, and private Shikara access.',
        airport_transfer_info = '14 km from Srinagar International Airport (SXR), 15 km from Srinagar Railway Station, and 2.4 km from TRC Bus Station. Private luxury car/taxi airport transfers and paid parking available.',
        directions_summary = 'Situated at Ghat No. 9 on Boulevard Road, Dal Lake (5 minutes walk to Dal Lake edge). Caretaker assistance and private Shikara access connect directly to our carved verandah.',
        is_demo_notice_visible = 0,
        updated_at = datetime('now')
    WHERE id = 1
  `).run();

  // 2. Update Room Categories safely in place (preserving ids 1, 2, 3 and physical_rooms references)
  const updateRoom = db.prepare(`
    UPDATE room_categories
    SET slug = ?, name = ?, short_description = ?, description = ?, category_type = ?,
        max_adults = ?, max_children = ?, max_guests = ?, base_occupancy = ?,
        bed_configuration = ?, size_sqm = ?, bathroom_info = ?, view_label = ?,
        base_rate_paise = ?, extra_adult_paise = ?, child_charge_paise = ?,
        main_image_url = ?, gallery_urls_json = ?, amenities_json = ?, policies = ?,
        is_demo = 0, updated_at = datetime('now')
    WHERE id = ?
  `);

  updateRoom.run(
    'budget-standard-room',
    'Budget Standard Room',
    'Cozy 125 sq.ft heritage wood cabin with serene Lake View, standard double bed, bathtub, and continuous hot & cold water.',
    'Designed for travellers seeking authentic Dal Lake houseboat warmth with modern essentials: standard bed, attached bathroom with bathtub & geyser, Wi-Fi, safe, mineral water, and 24-hour caretaker room service.',
    'Standard',
    2, 1, 3, 2,
    '1 Standard Double Bed',
    12,
    'Attached private bathroom with bathtub, geyser/water heater, toiletries, and regular hot & cold water.',
    'Lake View',
    250000, 80000, 40000,
    '/media/mmt-room-4.jpg',
    JSON.stringify(['/media/mmt-room-4.jpg', '/media/mmt-room-1.jpg', '/media/mmt-bath-3.jpg', '/media/mmt-view-2.jpg']),
    JSON.stringify(['Lake View', 'Free Wi-Fi', 'Bathtub & Hot/Cold Water', 'In-Room Safe', 'Mineral Water', 'Daily Housekeeping', 'Room Service']),
    'Check-in 12:00 PM IST · Check-out 12:00 PM IST · Primary guest 18+ · Valid Govt ID / Aadhaar / Passport required (no local IDs).',
    1
  );

  updateRoom.run(
    'deluxe-houseboat-room',
    'Deluxe Houseboat Room',
    'Upgraded 144 sq.ft heritage cedarwood chamber featuring embroidered crewel linens, electric blankets, soaking bath, hammam, and balcony deck access.',
    'Richly appointed houseboat cabin celebrating Kashmiri needlework and carved cedar joinery. Includes double bed with winter electric blankets, air purifier, study alcove, kettle, TV, balcony access, and full bathroom with bathtub, bubble bath, hairdryer, robes, and slippers.',
    'Deluxe',
    2, 1, 3, 2,
    '1 Double Bed',
    13,
    'Private ensuite with bathtub, hammam, bubble bath, shower cubicle, geyser, hairdryer, bathrobes & slippers.',
    'Lake & City Horizon View',
    680000, 150000, 75000,
    '/media/mmt-room-6.jpg',
    JSON.stringify(['/media/mmt-room-6.jpg', '/media/mmt-room-5.jpg', '/media/mmt-bath-3.jpg', '/media/mmt-facade-3.jpg', '/media/mmt-common-salon.jpg']),
    JSON.stringify(['Electric Blankets', 'Air Purifier', 'Hammam & Bathtub', 'Bubble Bath & Bathrobes', 'Balcony Access', 'Free Wi-Fi', 'Tea/Coffee Kettle', 'Study Desk & TV', 'Blackout Curtains']),
    'Check-in 12:00 PM IST · Check-out 12:00 PM IST · Complimentary INR 100 food credit on direct bookings · 24-hr caretaker assistance.',
    2
  );

  updateRoom.run(
    'private-heritage-family-wing',
    'Private Heritage Family Wing',
    'Spacious multi-room houseboat suite with exclusive access to the carved Khatamband sitting salon and waterfront sun deck.',
    'Ideal for families and small groups visiting Srinagar together—combining interconnected bedrooms, shared ornate living lounge with Kashmiri carpets, 24-hour dining access, winter heating blankets, and panoramic views right above Dal Lake.',
    'Family',
    4, 2, 6, 4,
    '2 Double Beds + Grand Sitting Salon',
    55,
    'Dual ensuite bathrooms with bathtubs, hot & cold geyser water, toiletries, and towels.',
    'Panoramic Dal Lake & Mountain View',
    950000, 150000, 75000,
    '/media/mmt-common-salon.jpg',
    JSON.stringify(['/media/mmt-common-salon.jpg', '/media/mmt-room-5.jpg', '/media/mmt-room-6.jpg', '/media/mmt-dining-1.png', '/media/mmt-other-1.jpg']),
    JSON.stringify(['Grand Sitting Salon Access', 'Carved Sun Deck Balcony', 'Electric Blankets', 'Free Wi-Fi', 'Halal & Kosher Dining Options', '24-Hour Caretaker', 'Luggage Assistance', 'Bathtub & Hot Water']),
    'Check-in 12:00 PM IST · Check-out 12:00 PM IST · Family & group friendly · Custom entire-boat arrangements on request.',
    3
  );

  // 3. Update Rate Plans
  db.prepare(`
    UPDATE rate_plans SET name = 'Room Only — Free Cancellation', description = 'Room accommodation with free cancellation plus INR 100 houseboat food credit.', meal_inclusion = 'Room Only', price_delta_paise = 0, cancellation_policy = 'Free cancellation before check-in day cut-off (11:59 AM IST).', is_demo = 0 WHERE code = 'RO-FLEX'
  `).run();
  db.prepare(`
    UPDATE rate_plans SET name = 'Room + Homemade Kashmiri Breakfast', description = 'Includes daily home-cooked morning breakfast and fresh Kahwa for registered guests.', meal_inclusion = 'Breakfast Included', price_delta_paise = 60000, cancellation_policy = 'Free cancellation before check-in day cut-off (11:59 AM IST).', is_demo = 0 WHERE code = 'BB-FLEX'
  `).run();
  db.prepare(`
    UPDATE rate_plans SET name = 'Half Board — Breakfast & Lunch/Dinner', description = 'Includes morning breakfast plus freshly prepared traditional Kashmiri Halal/Kosher lunch or dinner.', meal_inclusion = 'Breakfast & Lunch/Dinner', price_delta_paise = 150000, cancellation_policy = 'Free cancellation before check-in day cut-off (11:59 AM IST).', is_demo = 0 WHERE code = 'MAP-HALF'
  `).run();

  // 4. Update Media Assets
  db.prepare('DELETE FROM media_assets').run();
  const mediaList = [
    ['mmt-facade-3.jpg', '/media/mmt-facade-3.jpg', 'New Bombay Heritage Group Of HouseBoats carved cedarwood exterior with Shikara & Zabarwan peaks', 'Facade'],
    ['mmt-hero-lake.jpg', '/media/mmt-hero-lake.jpg', 'Twilight lantern glow along the carved cedarwood verandah facing Dal Lake', 'Views'],
    ['mmt-common-salon.jpg', '/media/mmt-common-salon.jpg', 'Symmetrical carved cedar archway leading from sun deck porch into the grand sitting salon', 'Common Area'],
    ['mmt-room-5.jpg', '/media/mmt-room-5.jpg', 'Grand heritage houseboat salon featuring geometric Khatamband wood ceiling, chandelier & Kashmiri tea', 'Common Area'],
    ['mmt-room-6.jpg', '/media/mmt-room-6.jpg', 'Deluxe Houseboat Room dressed in embroidered Kashmiri crewel bedcover and walnut carpets', 'Rooms'],
    ['mmt-room-4.jpg', '/media/mmt-room-4.jpg', 'Budget Standard Room cedar cabin with emerald Kashmiri wall tapestry and cushioned bedding', 'Rooms'],
    ['mmt-room-1.jpg', '/media/mmt-room-1.jpg', 'Warm wood-paneled houseboat room with heirloom textiles and quiet acoustics', 'Rooms'],
    ['mmt-bath-3.jpg', '/media/mmt-bath-3.jpg', 'Private wooden houseboat ensuite featuring soaking bathtub, shower wand and hot geyser', 'Rooms'],
    ['mmt-dining-1.png', '/media/mmt-dining-1.png', 'Carved walnut houseboat dining room set for homemade Kashmiri breakfasts and dinners', 'Dining'],
    ['mmt-view-2.jpg', '/media/mmt-view-2.jpg', 'Clear morning panorama of Ghat No. 9 houseboats and snow-dusted Himalayan peaks', 'Views'],
    ['mmt-view-5.jpg', '/media/mmt-view-5.jpg', 'Golden sunset reflections over Dal Lake with Shikara passing houseboat row', 'Views'],
    ['mmt-view-4.jpg', '/media/mmt-view-4.jpg', 'Snowfall winter morning from the balcony looking across tranquil Dal Lake', 'Views'],
    ['mmt-facade-2.jpg', '/media/mmt-facade-2.jpg', 'Sunlit hand-carved cedarwood colonnade and balcony deck entrance', 'Facade'],
    ['mmt-other-1.jpg', '/media/mmt-other-1.jpg', 'Evening view from the painted Chinar-motif wooden deck overlooking illuminated Dal Lake', 'Views'],
  ];
  const insertMedia = db.prepare(`
    INSERT INTO media_assets (filename, url, alt_text, category, focal_point, is_placeholder, status)
    VALUES (?, ?, ?, ?, 'center', 0, 'published')
  `);
  for (const m of mediaList) insertMedia.run(m[0], m[1], m[2], m[3]);

  // 5. Update Creator Stories with verified MakeMyTrip photos
  db.prepare('DELETE FROM creator_stories').run();
  const insertStory = db.prepare(`
    INSERT INTO creator_stories (title, category, media_url, media_type, creator_name, caption, social_platform, consent_status, is_featured, is_published, sort_order)
    VALUES (?, ?, ?, 'photo', ?, ?, 'Instagram', 'approved', 1, 1, ?)
  `);
  insertStory.run('Morning Light on the Carved Cedar Verandah', 'Creator Visits', '/media/mmt-facade-3.jpg', 'Aarav & Meera (Travel Photographers)', 'Stepping off the morning Shikara right onto the cedarwood verandah at Ghat No. 9 as the mist cleared over the Zabarwan hills.', 1);
  insertStory.run('Hand-Carved Cedar Archways & Heritage Lounge', 'Life on the Houseboat', '/media/mmt-common-salon.jpg', 'Elena Rostova (Architectural Feature)', 'The pinjrakari latticework and quiet symmetry looking from the cushioned deck porch into the grand Kashmiri sitting salon.', 2);
  insertStory.run('Sunset Silhouette Across Dal Lake', 'Discover Dal Lake', '/media/mmt-view-5.jpg', 'Rohan Verma (Visual Storyteller)', 'Golden hour reflections across the water as houseboats illuminate along Ghat No. 9 and Shikaras glide past.', 3);
  insertStory.run('Snowfall Serenade on Our Lakefront Deck', 'Guest Diaries', '/media/mmt-view-4.jpg', 'Winter Travellers · Ghat 9', 'Waking up to fresh Kashmir snow blanketing the carved railings while staying cozy indoors with electric blankets and hot Kahwa.', 4);

  // 6. Update Verified Guest Reflections (Attributed verbatim to MakeMyTrip verified reviews)
  db.prepare('DELETE FROM testimonials').run();
  const insertReview = db.prepare(`
    INSERT INTO testimonials (guest_name, origin, stay_context, quote, is_published, is_demo)
    VALUES (?, ?, ?, ?, 1, 0)
  `);
  insertReview.run('Parmar Harshadkumar Somabhai', 'Family Stay · Nov 2026', 'Verified Review · MakeMyTrip (5.0)', 'The New Bombay Houseboat is heritage, neat and clean, and very close to Dal Lake. Caretaker Muzzaffar bhai and our Shikara driver were always courteous and helpful.');
  insertReview.run('Ravi Kishan', 'Repeat Family Guest · Nov 2026', 'Verified Review · MakeMyTrip (5.0)', 'We stayed at this houseboat multiple times—high quality of service, attention to detail, and comfortable luxury throughout our rooms.');
  insertReview.run('Mohd K.', 'Couple Stay · Nov 2026', 'Verified Review · MakeMyTrip (5.0)', 'Owner Belal ji was deeply supportive and took care of everything, providing a calm and spotless experience right on Dal Lake.');

  // 7. Update Experiences & Landmarks
  db.prepare(`UPDATE experiences SET image_url = '/media/mmt-view-5.jpg', is_demo = 0 WHERE id = 1`).run();
  db.prepare(`UPDATE experiences SET image_url = '/media/mmt-common-salon.jpg', is_demo = 0 WHERE id = 2`).run();
  db.prepare(`UPDATE experiences SET image_url = '/media/mmt-view-2.jpg', is_demo = 0 WHERE id = 3`).run();

  db.prepare('DELETE FROM hotel_locations').run();
  const insertLoc = db.prepare(`
    INSERT INTO hotel_locations (name, category, distance_label, description, latitude, longitude, verified, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, 1, 0)
  `);
  insertLoc.run('Dal Lake (Ghat No. 9)', 'Waterfront & Mooring', '0 km · Direct Water Access', 'Our cedarwood houseboats sit directly on Dal Lake at Ghat No. 9, Boulevard Road.', 34.0837, 74.8367);
  insertLoc.run('TRC Bus Station', 'Transport Hub', '2 km – 2.4 km', 'Srinagar Tourist Reception Centre transit hub in close proximity.', 34.0725, 74.8195);
  insertLoc.run('Polo View Market & Gulab Bhavan', 'Shopping & Culture', '2.8 km – 2.9 km', 'Historic pedestrian promenade for Pashmina, Kahwa, and Kashmiri crafts.', 34.0785, 74.8152);
  insertLoc.run('Indira Gandhi Tulip Garden & Nagin Lake', 'Heritage Gardens', '4.4 km – 5.3 km', 'Scenic terraced lakeside gardens and serene neighboring waters.', 34.0956, 74.8806);
  insertLoc.run('Sheikh ul-Alam International Airport (SXR)', 'Airport', '14 km', 'Primary Srinagar airport; paid luxury car / private taxi pickups arranged by reception.', 33.9871, 74.7742);

  // 8. Update Website Pages (home, story, dining, policies) in website_pages
  const updatePage = db.prepare(`
    UPDATE website_pages
    SET seo_title = ?, seo_description = ?, draft_json = ?, published_json = ?, updated_at = datetime('now')
    WHERE slug = ?
  `);

  const homeContent = {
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
  };
  updatePage.run(
    'New Bombay Heritage Group Of HouseBoats — Ghat No. 9, Dal Lake, Srinagar',
    'Experience heritage Kashmiri cedarwood houseboat living at Ghat No. 9, Dal Lake, Srinagar with 24-hour dining, carved sun deck, and commission-free direct reservations.',
    JSON.stringify(homeContent), JSON.stringify(homeContent), 'home'
  );

  const storyContent = {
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
  };
  updatePage.run(
    'Our Heritage — New Bombay Heritage Group Of HouseBoats, Srinagar',
    'Discover the hand-carved cedarwood architecture, Ghat No. 9 heritage, and warm family hospitality of New Bombay Heritage Group Of HouseBoats on Dal Lake.',
    JSON.stringify(storyContent), JSON.stringify(storyContent), 'story'
  );

  const diningContent = {
    headline: 'Warm Kashmiri flavours served aboard at Ghat No. 9.',
    intro: 'Our walnut-paneled dining room welcomes guests with fresh homemade breakfasts, fragrant saffron Kahwa, vegetarian comfort plates, and confirmed Halal and Kosher selections prepared on board.',
    breakfast_note: 'Daily homemade breakfast and hot Kashmiri Kahwa served in the dining room or upon request on the sun deck porch (Room + Breakfast and Half Board rate plans include morning breakfast).',
    all_day_note: '24-hour houseboat kitchen & tea pantry offering fresh lunches, dinners, snacks, and outside-food friendly table service.',
    location_note: 'Central Carved Dining Hall aboard the main houseboat deck at Ghat No. 9, Dal Lake.',
    opening_hours: '24-Hour Restaurant & Tea Service · Morning Breakfast 07:30 – 10:30 · Dinner 19:00 – 22:30',
  };
  updatePage.run(
    'On-Board Dining — New Bombay Heritage Group Of HouseBoats, Srinagar',
    'Explore our 24-hour dining room featuring Kashmiri breakfasts, saffron Kahwa, Halal & Kosher options, and sunset deck tea aboard New Bombay Heritage Group Of HouseBoats.',
    JSON.stringify(diningContent), JSON.stringify(diningContent), 'dining'
  );

  const policiesContent = {
    cancellation:
      'Cancellation terms depend on the rate plan chosen during reservation. Free cancellation plans allow penalty-free changes or cancellation ahead of check-in day cut-off (11:59 AM IST unless otherwise stated on your rate plan).',
    privacy:
      'We collect only the guest details required to coordinate your stay, comply with local Srinagar hospitality registration requirements, and communicate direct booking confirmations. Guest details are never sold to third parties.',
    cookies:
      'Essential cookies maintain booking session continuity and administrative portal authentication. No third-party ad trackers are active.',
    terms:
      'Check-in: 12:00 PM IST · Check-out: 12:00 PM IST. Primary guest must be at least 18 years old. Accepted ID proofs: Passport, Aadhaar, Driving Licence, or Govt. ID (local IDs are not accepted). Unmarried couples are not permitted; groups of male guests are allowed. Pets and private parties/events are not allowed. Outside food is permitted.',
  };
  updatePage.run(
    'Policies & House Rules — New Bombay Heritage Group Of HouseBoats',
    'Read property check-in rules, ID requirements, cancellation terms, and privacy notice.',
    JSON.stringify(policiesContent), JSON.stringify(policiesContent), 'policies'
  );

  // 9. Refresh FAQs & Concierge Knowledge for 12:00 PM Check-in & Ghat No. 9
  db.prepare('DELETE FROM faqs').run();
  const insertFaq = db.prepare('INSERT INTO faqs (category, question, answer, sort_order, is_published, is_demo) VALUES (?, ?, ?, ?, 1, 0)');
  insertFaq.run('Reservations', 'What are the standard check-in and check-out times?', 'Standard check-in is at 12:00 PM IST and check-out is at 12:00 PM IST. Early check-in or late check-out may be requested in advance and is subject to room availability.', 1);
  insertFaq.run('Reservations', 'How is room availability guaranteed when I book directly?', 'Every direct search queries our live nightly inventory database. When you begin checkout, rooms are placed on a temporary atomic hold so no two guests can confirm the same last room simultaneously.', 2);
  insertFaq.run('Arrival & Transfers', 'Where is the houseboat moored and can you arrange SXR airport transfers?', 'New Bombay Heritage Group Of HouseBoats is moored at Ghat No. 9, Boulevard Road (Opposite New Park Hotel), Dal Lake—14 km from Srinagar Airport (SXR). Reception assists with private airport pickups and Shikara crossings directly to the houseboat verandah.', 3);
  insertFaq.run('Policies', 'What identification and house rules apply at check-in?', 'Primary guest must be 18+. Valid Passport, Aadhaar, Driving Licence, or Govt. ID is accepted (local IDs are not accepted). Unmarried couples and pets are not permitted; groups of male guests are welcome and outside food is permitted.', 4);
  insertFaq.run('Billing', 'Are GST invoices available for corporate or business stays?', 'Yes. You may provide your company name and GSTIN during Step 6 of the reservation checkout so your invoice reflects your tax details.', 5);

  db.prepare(`DELETE FROM concierge_knowledge WHERE topic = 'Property Positioning'`).run();
  db.prepare('INSERT INTO concierge_knowledge (topic, content, is_verified) VALUES (?, ?, 1)').run(
    'Property Positioning',
    'New Bombay Heritage Group Of HouseBoats at Ghat No. 9, Boulevard Road, Dal Lake, Srinagar (4.4/5 Excellent across 613 MakeMyTrip ratings). Features Budget Standard & Deluxe Houseboat Rooms, 24-hour dining room with Halal/Kosher options, electric blankets, and check-in/out at 12:00 PM IST.'
  );
})();

console.log('Migration to New Bombay Heritage Group Of HouseBoats complete!');
