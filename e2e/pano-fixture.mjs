import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const spots = JSON.parse(readFileSync('data/spots.geojson', 'utf8')).features;
const image = await sharp({ create: { width: 1024, height: 512, channels: 3, background: '#468' } }).webp().toBuffer();
const index = Object.fromEntries(spots.map((f) => [f.properties.pos, { year: 2019, holder: null }]));

export async function fake(page, { fail = false, requests = [] } = {}) {
  await page.route('**/pano/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('index.json')) return route.fulfill({ json: index });
    requests.push(url);
    if (fail && !url.includes('thumb')) return route.abort();
    return route.fulfill({ body: image, contentType: 'image/webp' });
  });
}
