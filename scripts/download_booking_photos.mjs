import fs from 'fs';
import path from 'path';
import https from 'https';

const IMAGES = [
  {
    filename: 'houseboat-deck.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/904258470.jpg?k=556cdd8e6c448be723ff30906fe0cb6b319c64088849c3c6d26299a1757e8145&o=',
    desc: 'Balcony with seating, bench and traditional red Kashmiri rug',
  },
  {
    filename: 'houseboat-exterior.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/890311448.jpg?k=c391d03caf3c5228498d9fa7d93b8f6f2af1c7cb1dc42b45b2b8799d4f43dc0a&o=',
    desc: 'Balcony overlooking Dal Lake with wooden carved railings',
  },
  {
    filename: 'houseboat-porch.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/899826213.jpg?k=88d38ee7a47916bc268876a682274f71067f36b54bfec328f34000f8631ea6ab&o=',
    desc: 'Large rug laid out on carved cedarwood balcony porch',
  },
  {
    filename: 'lake-view.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/899771696.jpg?k=c880f4f2793a2334a19092c9a8a3964bfc49d60689d36f6906401381bb10a967&o=',
    desc: 'View from balcony facing the Dal Lake waters',
  },
  {
    filename: 'room-deluxe.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/904261732.jpg?k=d8c893ca8e9e83e0bd89ec83c09474df2a9a22c0f04d0f6e20a791e97edf81cd&o=',
    desc: 'Master Bedroom with double bed, embroidered tapestry and window',
  },
  {
    filename: 'room-suite.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/904259273.jpg?k=eaa546e333452621cba6f1f5aed3d7f87055ab38f8335f8520600bdd45f5de8a&o=',
    desc: 'Bedroom with double bed, side chair, mirror and mountain window view',
  },
  {
    filename: 'room-woodwork.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/904258476.jpg?k=2bd0f532895797805878970c505208014c6ce548d01c85fc9921e0b8cf4b00b9&o=',
    desc: 'Carved wood panelled bedroom with double bed',
  },
  {
    filename: 'room-family.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/899363352.jpg?k=d01bdeea7a77cb70b52736289dc40062d06cd6e13455c0f81c44030fed8a66a7&o=',
    desc: 'Spacious twin bedroom with sofa chair and Khatamband ceiling',
  },
  {
    filename: 'room-bukhari.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/890740314.jpg?k=4ab1023cc4d022c096c148a5a8caea836dcab7d0da422dcda662d2a33f888a5d&o=',
    desc: 'Bedroom equipped with traditional winter Bukhari heater stove',
  },
  {
    filename: 'room-twin.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/890311055.jpg?k=a2562774b364f32579b86d373eb3fe9245ab1f89d3c4492dcd5ddc04654221ab&o=',
    desc: 'Twin bedroom with two beds, pillows and framed painting',
  },
  {
    filename: 'houseboat-salon.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/890311337.jpg?k=3f58ecb8711b3f014492d17e79f9a27544d6d0f7cef4720bb3ffe79f31ca9b5d&o=',
    desc: 'Lounge with glass chandelier and Khatamband geometric ceiling',
  },
  {
    filename: 'houseboat-living-room.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/904242275.jpg?k=835e228991257399e0ca2dce650f5b97b4f66d6b22e89defb5ec3c36572a690e&o=',
    desc: 'Living room with sofa set, coffee table, and wood paneling',
  },
  {
    filename: 'houseboat-lounge-red.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/772013593.jpg?k=015496aba715ba4ebbd5d3640733af7c2b0c480e1b12441853132acd98d473fa&o=',
    desc: 'Living room lounge with red velvet sofa and coffee table',
  },
  {
    filename: 'dining-hearth.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/904259073.jpg?k=f9859461c3479a6142c6fa3c52c9624ee3c1fbf6db5c748c5e11d255611d6d03&o=',
    desc: 'Dining room with table, chairs, sideboard and flower vase',
  },
  {
    filename: 'dining-candlelight.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/772603002.jpg?k=fc56d8de0a196456ab5b5c9e52ec43084218646a61f0e460f9f8913db1323679&o=',
    desc: 'Candlelight dinner setup on dining table',
  },
  {
    filename: 'breakfast-kahwa.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/899393479.jpg?k=212568c3d7c6fb4a36fb07c89c8b4718f937b93fbc4e159930953355a01838bd&o=',
    desc: 'Breakfast spread with multiple dishes, jams and tea',
  },
  {
    filename: 'bathroom-suite.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/906817566.jpg?k=e71caa8c8d15d22397e1e1e1b11dee73b0887ab225a8aa3f462b03fa3d175af8&o=',
    desc: 'Ensuite bathroom with bathtub, blue washbasin, toilet, and wooden walls',
  },
  {
    filename: 'snow-winter.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/774753805.jpg?k=fe52891713131f51378a352fca12f465cb9bc899465af72761da75963e737132&o=',
    desc: 'Winter Dal Lake exterior with snow on railings and frozen water edge',
  },
  {
    filename: 'houseboat-night.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/771861106.jpg?k=2dfbbde96946fd2014b8dd40ef00edd22196aa57c9050115dcbfe6daa9c86dc6&o=',
    desc: 'Night view of Dal Lake houseboats illuminated with evening lights',
  },
  {
    filename: 'experience-dal.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/771861518.jpg?k=1f3b049b4f4ea6083540c3a547b9e225a9775afd971e75cf56d19c30a0f0045e&o=',
    desc: 'Houseboats and Shikaras docked on Dal Lake with Pir Panjal mountains',
  },
  {
    filename: 'guests-porch.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/778777573.jpg?k=a5c3c04ff89148bbc00c4bbad6aabb4ac5dfaa60d9b3b5db4d23e3a4faa12f2f&o=',
    desc: 'Guests relaxing on the front porch bench',
  },
  {
    filename: 'guests-dinner.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/899362233.jpg?k=6464f86f594e5d4eb607320a0f6f62c8083b06413b37d8bfdf7988a28b9322c0&o=',
    desc: 'Guests having candlelight dinner inside houseboat',
  },
  {
    filename: 'kashmir-valley.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/772161101.jpg?k=446e5869fad8971263d53e65b502cc391d26b1af3c2a5d2be9bf66d16ff3a007&o=',
    desc: 'Rainbow across Dal Lake sky and mountain backdrop',
  },
  {
    filename: 'experience-craft.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/772012163.jpg?k=50673092621de2f384a7cb0d92957c0537ebbd9c72605d0136cdce4d22802492&o=',
    desc: 'Traditional Kashmiri hospitality and cultural setting',
  },
  {
    filename: 'lobby-courtyard.jpg',
    url: 'https://cf.bstatic.com/xdata/images/hotel/max1024x768/771858745.jpg?k=4fede67cba7378498c4fc26254b7fbb269fa14fb7e5692b4a54b1d33f704e2b0&o=',
    desc: 'Living room overview with traditional Kashmiri rugs',
  },
];

const destDir = path.resolve('public/media');
if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

function downloadImage(item) {
  return new Promise((resolve, reject) => {
    const destPath = path.join(destDir, item.filename);
    const file = fs.createWriteStream(destPath);
    https.get(item.url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to download ${item.filename}: HTTP ${res.statusCode}`));
        return;
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          const stat = fs.statSync(destPath);
          console.log(`Saved ${item.filename} (${stat.size} bytes) - ${item.desc}`);
          resolve({ ...item, size: stat.size });
        });
      });
    }).on('error', (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

async function run() {
  console.log(`Downloading ${IMAGES.length} authentic Booking.com photographs into ${destDir}...`);
  for (const item of IMAGES) {
    try {
      await downloadImage(item);
    } catch (e) {
      console.error(`Error downloading ${item.filename}:`, e.message);
    }
  }
  console.log('Download complete!');
}

run();
