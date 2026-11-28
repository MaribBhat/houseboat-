import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve('data/kashmir_hotel.db');
const db = new Database(dbPath);

console.log('Updating database with authentic Booking.com listing photographs...');

// 1. Hotel Settings Hero
db.prepare(`
  UPDATE hotel_settings
  SET hero_media_url = '/media/houseboat-deck.jpg',
      hero_is_placeholder = 0,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = 1
`).run();

// 2. Room Categories
db.prepare(`
  UPDATE room_categories
  SET main_image_url = '/media/room-deluxe.jpg',
      gallery_urls_json = ?,
      is_demo = 0,
      updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'heritage-deluxe-cedar-room'
`).run(JSON.stringify([
  '/media/room-deluxe.jpg',
  '/media/room-woodwork.jpg',
  '/media/bathroom-suite.jpg',
  '/media/houseboat-deck.jpg'
]));

db.prepare(`
  UPDATE room_categories
  SET main_image_url = '/media/room-suite.jpg',
      gallery_urls_json = ?,
      is_demo = 0,
      updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'royal-dal-lakefront-suite'
`).run(JSON.stringify([
  '/media/room-suite.jpg',
  '/media/houseboat-deck.jpg',
  '/media/houseboat-salon.jpg',
  '/media/lake-view.jpg',
  '/media/bathroom-suite.jpg'
]));

db.prepare(`
  UPDATE room_categories
  SET main_image_url = '/media/room-family.jpg',
      gallery_urls_json = ?,
      is_demo = 0,
      updated_at = CURRENT_TIMESTAMP
  WHERE slug = 'maharaja-family-houseboat-suite'
`).run(JSON.stringify([
  '/media/room-family.jpg',
  '/media/room-twin.jpg',
  '/media/room-bukhari.jpg',
  '/media/houseboat-living-room.jpg',
  '/media/houseboat-deck.jpg'
]));

// 3. Creator Stories
db.prepare(`
  UPDATE creator_stories
  SET media_url = '/media/houseboat-deck.jpg'
  WHERE title LIKE '%Morning Chai%' OR id = 1
`).run();

db.prepare(`
  UPDATE creator_stories
  SET media_url = '/media/guests-dinner.jpg'
  WHERE title LIKE '%Wazwan%' OR id = 2
`).run();

db.prepare(`
  UPDATE creator_stories
  SET media_url = '/media/guests-porch.jpg'
  WHERE title LIKE '%Floating Market%' OR id = 3
`).run();

db.prepare(`
  UPDATE creator_stories
  SET media_url = '/media/snow-winter.jpg'
  WHERE title LIKE '%Chinar%' OR id = 4
`).run();

// 4. Experiences
db.prepare(`UPDATE experiences SET image_url = '/media/experience-dal.jpg' WHERE id = 1`).run();
db.prepare(`UPDATE experiences SET image_url = '/media/experience-craft.jpg' WHERE id = 2`).run();
db.prepare(`UPDATE experiences SET image_url = '/media/dining-hearth.jpg' WHERE id = 3`).run();

// 5. Media Assets Archive
db.prepare('DELETE FROM media_assets').run();
const mediaList = [
  { url: '/media/houseboat-deck.jpg', alt: 'THE Bombay Group Houseboat front deck verandah with red Kashmiri rug overlooking Dal Lake', category: 'exterior' },
  { url: '/media/houseboat-exterior.jpg', alt: 'Carved cedarwood houseboat balcony overlooking Dal Lake with wooden railings', category: 'exterior' },
  { url: '/media/houseboat-porch.jpg', alt: 'Handcrafted Deodar porch with traditional carpet and carved cedar arches', category: 'exterior' },
  { url: '/media/room-deluxe.jpg', alt: 'Heritage Deluxe Room with embroidered Kashmiri wall tapestry and window view', category: 'rooms' },
  { url: '/media/room-suite.jpg', alt: 'Royal Dal Lakefront Suite with double bed, armchair and mountain view', category: 'rooms' },
  { url: '/media/room-woodwork.jpg', alt: 'Intricate cedarwood wall paneling in guest suite', category: 'rooms' },
  { url: '/media/room-family.jpg', alt: 'Maharaja Family Suite with Khatamband ceiling and spacious twin setup', category: 'rooms' },
  { url: '/media/room-bukhari.jpg', alt: 'Traditional winter Bukhari heating stove inside guest bedroom', category: 'rooms' },
  { url: '/media/houseboat-salon.jpg', alt: 'Grand sitting salon with glass chandelier and Khatamband geometric woodwork', category: 'heritage' },
  { url: '/media/houseboat-living-room.jpg', alt: 'Houseboat sitting lounge with plush sofa set and Kashmiri carpet', category: 'heritage' },
  { url: '/media/dining-hearth.jpg', alt: 'Houseboat dining room with table, carved chairs and sideboard', category: 'dining' },
  { url: '/media/dining-candlelight.jpg', alt: 'Candlelight dinner table arrangement inside houseboat dining room', category: 'dining' },
  { url: '/media/breakfast-kahwa.jpg', alt: 'Traditional breakfast spread with tea, bread and homemade jams', category: 'dining' },
  { url: '/media/bathroom-suite.jpg', alt: 'Ensuite bathroom with full-size bathtub and cedarwood walls', category: 'rooms' },
  { url: '/media/lake-view.jpg', alt: 'Panoramic morning view of Dal Lake from private houseboat deck', category: 'experiences' },
  { url: '/media/snow-winter.jpg', alt: 'Snow-covered Dal Lake houseboat railings during Kashmiri winter', category: 'experiences' },
  { url: '/media/houseboat-night.jpg', alt: 'Night illumination of THE Bombay Group of House Boat on Dal Lake', category: 'exterior' },
  { url: '/media/experience-dal.jpg', alt: 'Traditional Shikaras docked at Dal Lake against snowcapped mountain vistas', category: 'experiences' },
  { url: '/media/guests-porch.jpg', alt: 'Guests relaxing on the front verandah bench enjoying the lake breeze', category: 'experiences' },
  { url: '/media/guests-dinner.jpg', alt: 'Guests enjoying a traditional meal inside the cedarwood dining salon', category: 'dining' },
];

const insertMedia = db.prepare(`
  INSERT INTO media_assets (filename, url, alt_text, category, focal_point, is_placeholder, status, created_at)
  VALUES (@filename, @url, @alt, @category, 'center', 0, 'published', CURRENT_TIMESTAMP)
`);

for (const m of mediaList) {
  insertMedia.run({
    ...m,
    filename: path.basename(m.url),
  });
}

console.log(`Updated database with ${mediaList.length} authentic Booking.com photo assets.`);
