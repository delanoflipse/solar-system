// Converts the HYG star catalogue (CC BY-SA 4.0, https://github.com/astronexus/HYG-Database)
// into public/stars.json: flat [raHours, decDeg, mag, colorIndexBV, ...] for stars down to magnitude 7.
// Usage: node scripts/build-stars.mjs <hygdata_v40.csv.gz>
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const MAG_LIMIT = 7;
const [header, ...rows] = gunzipSync(readFileSync(process.argv[2])).toString('utf8').trim().split('\n');
const cells = (line) => [...line.matchAll(/("[^"]*"|[^,]*)(,|$)/g)].map((match) => match[1].replace(/^"|"$/g, ''));
const col = Object.fromEntries(cells(header).map((name, index) => [name, index]));

const out = [];
for (const row of rows) {
  const cell = cells(row);
  const mag = Number(cell[col.mag]);
  if (cell[col.id] === '0' || !(mag <= MAG_LIMIT)) {
    continue;
  } // skip the Sun
  const ci = cell[col.ci] === '' ? 0.6 : Number(cell[col.ci]); // missing colour index: assume Sun-like
  out.push(+Number(cell[col.ra]).toFixed(5), +Number(cell[col.dec]).toFixed(4), mag, ci);
}
console.assert(out.length / 4 > 8000 && out.length / 4 < 25000, `unexpected star count ${out.length / 4}`);
writeFileSync(new URL('../public/stars.json', import.meta.url), JSON.stringify(out));
console.log(`${out.length / 4} stars written`);
