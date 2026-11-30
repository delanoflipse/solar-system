// Fetches every numbered asteroid brighter than absolute magnitude H < 13 (roughly ≥ 15 km) from the
// JPL Small-Body Database query API into public/asteroids.json, as flat rows in the Standish form used by orbits.ts:
// [a AU, e, I deg, L at J2000 deg, peri deg, node deg, mean motion deg/century, H, ...]
// Usage: node scripts/build-asteroids.mjs
import { writeFileSync } from 'node:fs';

const H_LIMIT = 13;
const SHOWN_AS_BODIES = new Set([1, 2, 3, 4, 10, 704, 511, 87, 15, 16]); // already in bodies.ts ASTEROIDS
const query = new URLSearchParams({
  fields: 'spkid,a,e,i,om,w,ma,n,epoch,H',
  'sb-kind': 'a',
  'sb-ns': 'n',
  'sb-cdata': JSON.stringify({ AND: [`H|LT|${H_LIMIT}`] }),
  'full-prec': 'true',
});
const res = await fetch(`https://ssd-api.jpl.nasa.gov/sbdb_query.api?${query}`);
if (!res.ok) {
  throw new Error(`SBDB query failed: ${res.status} ${await res.text()}`);
}
const { data } = await res.json();

const out = [];
for (const row of data) {
  const [spkid, semiMajorAxis, eccentricity, inclination, ascendingNode, argPerihelion, meanAnomaly, degPerDay, epoch, absMag] =
    row.map(Number);
  if (SHOWN_AS_BODIES.has(spkid - 20000000) || !(semiMajorAxis > 0 && eccentricity < 1)) {
    continue;
  }
  const perihelion = ascendingNode + argPerihelion;
  const meanLongitude = perihelion + meanAnomaly - degPerDay * (epoch - 2451545.0); // wound back to J2000
  const round = (value, digits) => +value.toFixed(digits);
  // oxfmt-ignore
  out.push(
    round(semiMajorAxis, 6), round(eccentricity, 6), round(inclination, 4), round(((meanLongitude % 360) + 360) % 360, 4),
    round(perihelion % 360, 4), round(ascendingNode, 4), round(degPerDay * 36525, 3), absMag,
  );
}
console.assert(out.length / 8 > 5000, `unexpected asteroid count ${out.length / 8}`);
writeFileSync(new URL('../public/asteroids.json', import.meta.url), JSON.stringify(out));
console.log(`${out.length / 8} asteroids written`);
