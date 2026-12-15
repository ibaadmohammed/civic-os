const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const images = [
  {
    id: 1,
    category: "POTHOLE",
    filename: "pothole_daylight.jpg",
    url: "https://www.photos-public-domain.com/wp-content/uploads/2011/11/pothole-in-the-road.jpg",
    expected: "ACCEPT"
  },
  {
    id: 2,
    category: "POTHOLE",
    filename: "pothole_rainy.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/a/a1/A_Pothole_on_road_with_water.jpg",
    expected: "ACCEPT"
  },
  {
    id: 3,
    category: "POTHOLE",
    filename: "pothole_night.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/e/e2/Night_work_%2830277711982%29.jpg",
    expected: "ACCEPT"
  },
  {
    id: 4,
    category: "GARBAGE",
    filename: "street_garbage.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/6/61/Improper_garbage_dumping.jpg",
    expected: "ACCEPT"
  },
  {
    id: 5,
    category: "GARBAGE",
    filename: "illegal_dumping.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/0/0e/Illegally_dumped_trash.jpg",
    expected: "ACCEPT"
  },
  {
    id: 6,
    category: "STREETLIGHT",
    filename: "streetlight_broken.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/8a/Small_HPS_street_lamp.jpg",
    expected: "ACCEPT"
  },
  {
    id: 7,
    category: "STREETLIGHT",
    filename: "streetlight_damaged_pole.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/4/4e/Damaged_dangerous_street_light_pole_20180524.jpg",
    expected: "ACCEPT"
  },
  {
    id: 8,
    category: "DRAINAGE",
    filename: "sewage_drainage.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/f/f7/Opened_sewage_drainage..jpg",
    expected: "ACCEPT"
  },
  {
    id: 9,
    category: "REJECTION_TEST",
    filename: "rejection_selfie.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/5/5c/Guy_taking_a_Selfie.jpg",
    expected: "REJECT"
  },
  {
    id: 10,
    category: "REJECTION_TEST",
    filename: "rejection_food.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/5/59/Food_plate.jpg",
    expected: "REJECT"
  }
];

const testDir = path.join(process.cwd(), 'test-images');

if (!fs.existsSync(testDir)) {
  fs.mkdirSync(testDir);
}

function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    
    protocol.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        downloadImage(response.headers.location, filepath).then(resolve).catch(reject);
        return;
      }
      
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: ${response.statusCode}`));
        return;
      }
      
      const fileStream = fs.createWriteStream(filepath);
      response.pipe(fileStream);
      
      fileStream.on('finish', () => {
        fileStream.close();
        resolve();
      });
      
      fileStream.on('error', (err) => {
        fs.unlink(filepath, () => {});
        reject(err);
      });
    }).on('error', reject);
  });
}

async function downloadAll() {
  console.log('- Downloading test images...\n');
  
  let success = 0;
  let failed = 0;
  
  for (const img of images) {
    const filepath = path.join(testDir, img.filename);
    
    try {
      process.stdout.write(`   ${img.id}. ${img.filename} ... `);
      await downloadImage(img.url, filepath);
      const stats = fs.statSync(filepath);
      console.log(`- ${(stats.size / 1024).toFixed(0)} KB`);
      success++;
    } catch (error) {
      console.log(`- ${error.message}`);
      failed++;
    }
  }
  
  console.log(`\n- Downloaded ${success} images`);
  if (failed > 0) {
    console.log(`- Failed ${failed} images`);
  }
  console.log(`\n- Images saved to: ${testDir}`);
  console.log('\n- Test with:');
  console.log('   npx tsx scripts/try-ml-upload.ts test-images/pothole_daylight.jpg');
}

downloadAll().catch(console.error);
