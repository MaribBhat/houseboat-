import fs from 'fs';
import path from 'path';
import https from 'https';

// Curated authentic full-resolution MakeMyTrip URLs extracted from:
// https://www.makemytrip.com/hotels/new_bombay_heritage_group_of_houseboats-details-srinagar.html
// Categories mapped verbatim from MakeMyTrip Property Photos (step_45, step_49, step_51):
// Room (0..49), Common Area (50), Bathroom (51..55), Views (56..66), Facade (67..69), Entrance (70), Restaurant/Dining (71..79), Others (80..84)

const MMT_IMAGES = [
  // Primary Hero / Views (indices 56..66)
  { filename: 'mmt-hero-lake.jpg', url: 'https://r1imghtlak.mmtcdn.com/9149f12434c211eebfda0a58a9feac02.jpg', desc: 'MMT Primary Property Hero & Dal Lake View' },
  { filename: 'mmt-view-1.jpg', url: 'https://r1imghtlak.mmtcdn.com/c474c141-ca17-4223-8d16-1d263896f641.jpg', desc: 'Dal Lake & Houseboat View' },
  { filename: 'mmt-view-2.jpg', url: 'https://r1imghtlak.mmtcdn.com/faa6d7304c9111ea82a70242ac110005.png', desc: 'Scenic Lake Panorama' },
  { filename: 'mmt-view-3.jpg', url: 'https://r1imghtlak.mmtcdn.com/9ad4813e434d11ee9cf20a58a9feac02.jpg', desc: 'Dal Lake Waterfront View' },
  { filename: 'mmt-view-4.jpg', url: 'https://r1imghtlak.mmtcdn.com/bc0c99ea434d11ee8a960a58a9feac02.jpg', desc: 'Lakeside Reflection & Mountains' },
  { filename: 'mmt-view-5.jpg', url: 'https://r1imghtlak.mmtcdn.com/5b0485ae45b411eeba9c0a58a9feac02.jpg', desc: 'Houseboat Balcony & Lake Horizon' },
  { filename: 'mmt-view-6.jpg', url: 'https://r1imghtlak.mmtcdn.com/52ab2c5c367611eead370a58a9feac02.jpg', desc: 'Dal Lake Twilight / Dusk View' },
  { filename: 'mmt-view-7.jpg', url: 'https://r1imghtlak.mmtcdn.com/62ae1ab7-7f77-4bd9-bd70-184833b3755e.jpg', desc: 'Scenic Kashmir Mountains & Lake' },

  // Facade & Entrance (indices 67..70)
  { filename: 'mmt-facade-1.jpg', url: 'https://r1imghtlak.mmtcdn.com/a0569d7e760b11e78e88025f77df004f.jpg', desc: 'Houseboat Carved Facade Exterior' },
  { filename: 'mmt-facade-2.jpg', url: 'https://r1imghtlak.mmtcdn.com/9f390274760b11e7ab9d025f77df004f.jpg', desc: 'Heritage Wooden Houseboat Exterior' },
  { filename: 'mmt-facade-3.jpg', url: 'https://r1imghtlak.mmtcdn.com/57a7969e652611ee8ffb0a58a9feac02.jpg', desc: 'Houseboat Front Deck Facade' },
  { filename: 'mmt-entrance.jpg', url: 'https://r1imghtlak.mmtcdn.com/9f281040760b11e7a8600a4cef95d023.jpg', desc: 'Houseboat Carved Entrance Porch' },

  // Common Area / Lounge Salon (index 50 + deck/salon views)
  { filename: 'mmt-common-salon.jpg', url: 'https://r1imghtlak.mmtcdn.com/4f08a6b2368311ee9c830a58a9feac02.jpg', desc: 'Traditional Houseboat Common Living Salon' },

  // Rooms (indices 0..49)
  { filename: 'mmt-room-1.jpg', url: 'https://r1imghtlak.mmtcdn.com/2087229d-f50a-4129-a9ca-8ba423361721.jpg', desc: 'Budget Standard Room Primary View' },
  { filename: 'mmt-room-2.jpg', url: 'https://r1imghtlak.mmtcdn.com/606a6f67-2bc1-494a-999e-38b738ee99fc.jpg', desc: 'Houseboat Guest Bedroom Interior' },
  { filename: 'mmt-room-3.jpg', url: 'https://r1imghtlak.mmtcdn.com/6f81e100-5e0f-4aa4-ad0d-0b39493fc2b7.jpg', desc: 'Carved Cedarwood Cabin Suite' },
  { filename: 'mmt-room-4.jpg', url: 'https://r2imghtlak.mmtcdn.com/r2-mmt-htl-image/htl-imgs/201511201117063546-d48fd352-5ea0-4bb7-bfd7-558c9ba5858e.jpg', desc: 'Deluxe Houseboat Room Heritage Decor' },
  { filename: 'mmt-room-5.jpg', url: 'https://r1imghtlak.mmtcdn.com/57c988da652611eeaf7d0a58a9feac02.jpg', desc: 'Deluxe Room Cedarwood Bed & Furnishings' },
  { filename: 'mmt-room-6.jpg', url: 'https://r1imghtlak.mmtcdn.com/5353bb74367611ee80e40a58a9feac02.jpg', desc: 'Houseboat Suite Seating & Window View' },
  { filename: 'mmt-room-7.jpg', url: 'https://r1imghtlak.mmtcdn.com/57cfc600652611eeb79c0a58a9feac02.jpg', desc: 'Twin / Family Houseboat Bedroom' },
  { filename: 'mmt-room-8.jpg', url: 'https://r1imghtlak.mmtcdn.com/6c56132c652611ee878d0a58a9feac02.jpg', desc: 'Deluxe Cabin Interior & Kashmiri Carpet' },

  // Bathrooms (indices 51..55)
  { filename: 'mmt-bath-1.jpg', url: 'https://r1imghtlak.mmtcdn.com/9e93a068760b11e7a8600a4cef95d023.jpg', desc: 'Ensuite Bathroom with Bathtub & Geyser' },
  { filename: 'mmt-bath-2.jpg', url: 'https://r1imghtlak.mmtcdn.com/37884f52434d11eea7130a58a9feac02.jpg', desc: 'Houseboat Modernized Washroom' },
  { filename: 'mmt-bath-3.jpg', url: 'https://r1imghtlak.mmtcdn.com/5558d30a367611ee84150a58a9feac02.jpg', desc: 'Private Bathroom & Shower Facilities' },

  // Restaurant & Dining (indices 71..79)
  { filename: 'mmt-dining-1.png', url: 'https://r1imghtlak.mmtcdn.com/1fd3e1244c9211ea9e790242ac110003.png', desc: 'Houseboat Dining Hall' },
  { filename: 'mmt-dining-2.jpg', url: 'https://r1imghtlak.mmtcdn.com/bc303e2e-1048-4f9d-8d72-116c34a0f9fd.jpg', desc: 'In-House Dining & Kashmiri Hospitality' },
  { filename: 'mmt-dining-3.jpg', url: 'https://r1imghtlak.mmtcdn.com/786c967c434d11eebf3b0a58a9feac02.jpg', desc: 'Homemade Meals & Breakfast Service' },

  // Others (indices 80..84)
  { filename: 'mmt-other-1.jpg', url: 'https://r1imghtlak.mmtcdn.com/729ceaca368311eea8510a58a9feac02.jpg', desc: 'Houseboat Sun Deck & Crafts' },
  { filename: 'mmt-other-2.jpg', url: 'https://r1imghtlak.mmtcdn.com/aacb8dad-b17a-4523-9892-a2c9e585069f.jpg', desc: 'Dal Lake Houseboat Atmosphere' },
];

const destDir = path.resolve('public/media');
if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

function downloadImage(item, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    const destPath = path.join(destDir, item.filename);
    const req = https.get(
      item.url,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Referer: 'https://www.makemytrip.com/',
        },
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectCount < 3) {
          return resolve(downloadImage({ ...item, url: res.headers.location }, redirectCount + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${item.filename}`));
        }
        const file = fs.createWriteStream(destPath);
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => {
            const stat = fs.statSync(destPath);
            console.log(`Saved ${item.filename} (${stat.size} bytes)`);
            resolve({ ...item, size: stat.size });
          });
        });
      }
    );
    req.on('error', reject);
  });
}

async function run() {
  console.log(`Downloading ${MMT_IMAGES.length} full-resolution MakeMyTrip photos...`);
  const results = [];
  for (const item of MMT_IMAGES) {
    try {
      const r = await downloadImage(item);
      results.push(r);
    } catch (err) {
      console.error(`Failed ${item.filename}:`, err.message);
    }
  }
  console.log(`Done: ${results.length}/${MMT_IMAGES.length} saved.`);
}

run();
