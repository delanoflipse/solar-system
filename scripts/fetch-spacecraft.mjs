// Fetches spacecraft trajectories from JPL Horizons into public/spacecraft.json.
//
// Each craft has position + velocity samples (ecliptic J2000, km and km/s, time in days since J2000 TDB) relative to
// a centre body. Around each planetary flyby there are also dense samples relative to the planet and the planet's own
// true position: the app's planets come from approximate elements that can be ~100,000 km off, so near a planet the
// craft is placed relative to the planet as drawn instead. The first such window is the departure from Earth: each
// trajectory starts at the first moment Horizons has, an hour or so after launch.
//
//   node scripts/fetch-spacecraft.mjs

import { writeFile } from 'node:fs/promises';

const J2000_JD = 2451545.0;
const FLYBY_HALF_WIDTH_DAYS = 10;
const CLOSE_HALF_WIDTH_DAYS = 1;

const SPACECRAFT = [
  {
    name: 'Voyager 1',
    id: '-31',
    centre: '10',
    start: '1977-09-05 14:00',
    stop: '2050-01-01',
    flybys: [
      { body: 'Jupiter', id: '599', at: '1979-03-05 12:05' },
      { body: 'Saturn', id: '699', at: '1980-11-12 23:46' },
    ],
  },
  {
    name: 'Voyager 2',
    id: '-32',
    centre: '10',
    start: '1977-08-20 15:33',
    stop: '2050-01-01',
    flybys: [
      { body: 'Jupiter', id: '599', at: '1979-07-09 22:29' },
      { body: 'Saturn', id: '699', at: '1981-08-26 03:24' },
      { body: 'Uranus', id: '799', at: '1986-01-24 17:59' },
      { body: 'Neptune', id: '899', at: '1989-08-25 03:56' },
    ],
  },
  {
    name: 'New Horizons',
    id: '-98',
    centre: '10',
    start: '2006-01-19 19:52',
    stop: '2050-01-01',
    flybys: [
      { body: 'Jupiter', id: '599', at: '2007-02-28 05:43' },
      { body: 'Pluto', id: '999', at: '2015-07-14 11:49' },
    ],
  },
  // Near L2, 1.5 million km beyond Earth: kept relative to Earth throughout.
  { name: 'JWST', id: '-170', centre: '399', start: '2021-12-25 13:02', stop: '2031-11-15', step: '2d', flybys: [] },
  // Horizons has no Apollo command module, but it has the third stage: it flew with the crew from translunar injection
  // until they separated, then swung past the Moon into orbit around the Sun. Dense steps keep it on its curve near Earth.
  {
    name: 'Apollo 11 S-IVB',
    id: '-399110',
    centre: '399',
    start: '1969-07-16 16:41',
    stop: '1969-07-27 23:59',
    step: '10m',
    flybys: [],
    departure: false,
  },
];

const CENTRE_NAMES = { 10: 'Sun', 399: 'Earth' };

const round = (value, decimals) => Number(value.toFixed(decimals));

async function vectors(command, centre, start, stop, step) {
  const query = new URLSearchParams({
    format: 'json',
    COMMAND: `'${command}'`,
    CENTER: `'500@${centre}'`,
    EPHEM_TYPE: "'VECTORS'",
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    OUT_UNITS: "'KM-S'",
    START_TIME: `'${start}'`,
    STOP_TIME: `'${stop}'`,
    STEP_SIZE: `'${step}'`,
    VEC_TABLE: "'2'",
    CSV_FORMAT: "'YES'",
  });
  const response = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${query}`);
  if (!response.ok) {
    throw new Error(`Horizons failed for ${command}: ${response.status}`);
  }
  const { result } = await response.json();
  if (!result.includes('$$SOE')) {
    throw new Error(`Horizons returned no vectors for ${command}:\n${result}`);
  }
  const table = result.slice(result.indexOf('$$SOE') + 5, result.indexOf('$$EOE')).trim();
  return table.split('\n').map((line) => {
    const fields = line.split(',').map((field) => field.trim());
    const position = fields.slice(2, 5).map((value) => round(Number(value), 1));
    const velocity = fields.slice(5, 8).map((value) => round(Number(value), 6));
    return [round(Number(fields[0]) - J2000_JD, 6), ...position, ...velocity];
  });
}

const shiftDays = (at, days) =>
  new Date(Date.parse(`${at.replace(' ', 'T')}Z`) + days * 86400000).toISOString().slice(0, 16).replace('T', ' ');

function mergeByTime(...tables) {
  const byDay = new Map(tables.flat().map((row) => [row[0], row]));
  return [...byDay.values()].sort((first, second) => first[0] - second[0]);
}

const daysSinceJ2000 = (at) => round(Date.parse(`${at.replace(' ', 'T')}Z`) / 86400000 + 2440587.5 - J2000_JD, 6);

/** Dense samples around closest approach `at`; a departure has nothing before `at`. */
async function flyby(craft, { body, id, at, departure = false }) {
  const before = (halfWidthDays) => (departure ? at : shiftDays(at, -halfWidthDays));
  const stop = shiftDays(at, FLYBY_HALF_WIDTH_DAYS);
  const wide = await vectors(craft.id, id, before(FLYBY_HALF_WIDTH_DAYS), stop, '3h');
  const close = await vectors(craft.id, id, before(CLOSE_HALF_WIDTH_DAYS), shiftDays(at, CLOSE_HALF_WIDTH_DAYS), '5m');
  const bodyFromSun = await vectors(id, '10', before(FLYBY_HALF_WIDTH_DAYS), stop, '1d');
  return { body, closestDay: daysSinceJ2000(at), halfWidthDays: FLYBY_HALF_WIDTH_DAYS, samples: mergeByTime(wide, close), bodyFromSun };
}

const trajectories = {};
for (const craft of SPACECRAFT) {
  const flybys = [];
  const departure = craft.departure === false ? [] : [{ body: 'Earth', id: '399', at: craft.start, departure: true }];
  for (const pass of [...departure, ...craft.flybys]) {
    flybys.push(await flyby(craft, pass));
  }
  trajectories[craft.name] = {
    centre: CENTRE_NAMES[craft.centre],
    samples: await vectors(craft.id, craft.centre, craft.start, craft.stop, craft.step ?? '10d'),
    flybys,
  };
  console.log(craft.name, trajectories[craft.name].samples.length, 'samples,', flybys.length, 'flybys');
}

await writeFile(new URL('../public/spacecraft.json', import.meta.url), JSON.stringify(trajectories));
