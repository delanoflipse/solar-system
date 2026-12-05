import type { Elements } from '../astro/kepler';
import { ECLIPTIC_POLE, type Rotation } from '../astro/rotation';
import { siderealPeriodDays, type Libration, type MoonOrbit } from '../astro/moonOrbit';

export interface Body {
  name: string;
  radiusKm: number;
  texture?: string; // omitted = plain colour (e.g. Titan's featureless haze)
  rotation?: Rotation; // omitted for moons, which turn with their orbit
  atmosphere?: Atmosphere;
  color: string;
  albedo?: number; // geometric albedo, drives apparent brightness
  tint?: string; // multiplies the texture
  elements?: Elements;
  rates?: Elements;
}

/**
 * Air or haze that scatters sunlight, in two parts: gas (Rayleigh) and a haze of larger particles that scatters
 * mostly forwards (asymmetry g of a Henyey–Greenstein phase function). Coefficients are at the base of the shell,
 * per km, for red, green and blue; both thin out exponentially with their scale height.
 */
export interface Atmosphere {
  heightKm: number; // top of the drawn shell above the surface
  rayleighPerKm: [number, number, number];
  rayleighHeightKm: number;
  hazeScatteringPerKm: [number, number, number];
  hazeExtinctionPerKm: [number, number, number];
  hazeHeightKm: number;
  hazeAsymmetry: number;
}

// Earth: Bruneton & Neyret 2008, "Precomputed Atmospheric Scattering" (sea level, 680/550/440 nm).
const EARTH_AIR: Atmosphere = {
  heightKm: 100,
  rayleighPerKm: [5.8e-3, 13.5e-3, 33.1e-3],
  rayleighHeightKm: 8,
  hazeScatteringPerKm: [21e-3, 21e-3, 21e-3],
  hazeExtinctionPerKm: [23.3e-3, 23.3e-3, 23.3e-3],
  hazeHeightKm: 1.2,
  hazeAsymmetry: 0.76,
};

// Venus: the upper haze above the cloud tops the texture shows: optical depth ~0.2, scale height ~4–5 km
// (Venus Express SPICAV/SOIR, Wilquet et al. 2009); the gas above the clouds scatters little.
const VENUS_HAZE: Atmosphere = {
  heightKm: 80,
  rayleighPerKm: [0, 0, 0],
  rayleighHeightKm: 1,
  hazeScatteringPerKm: [0.044, 0.042, 0.038],
  hazeExtinctionPerKm: [0.045, 0.045, 0.045],
  hazeHeightKm: 4.5,
  hazeAsymmetry: 0.7,
};

// Titan: an orange photochemical haze, optically thick and bluer-absorbing: vertical optical depth ~2 (red) to
// ~5 (blue), scale height ~65 km (Huygens DISR, Tomasko et al. 2005/2008). It hides the surface entirely.
const TITAN_HAZE: Atmosphere = {
  heightKm: 600,
  rayleighPerKm: [0, 0, 0],
  rayleighHeightKm: 1,
  hazeScatteringPerKm: [0.027, 0.041, 0.054],
  hazeExtinctionPerKm: [0.028, 0.046, 0.077],
  hazeHeightKm: 65,
  hazeAsymmetry: 0.65,
};

/** Geometric albedo assumed when a body has none listed. */
export const DEFAULT_ALBEDO = 0.3;

const el = (
  semiMajorAxis: number,
  eccentricity: number,
  inclination: number,
  meanLongitude: number,
  perihelion: number,
  ascendingNode: number,
): Elements => ({ semiMajorAxis, eccentricity, inclination, meanLongitude, perihelion, ascendingNode });

const spin = (poleRaDeg: number, poleDecDeg: number, meridianDeg: number, degPerDay: number): Rotation => ({
  poleRaDeg,
  poleDecDeg,
  meridianDeg,
  degPerDay,
});

// Rotational elements: IAU WGCCRE (Archinal et al. 2018), mean values at J2000.

export const SUN: Body = {
  name: 'Sun',
  radiusKm: 696000,
  texture: '2k_sun.jpg',
  rotation: spin(286.13, 63.87, 84.176, 14.1844),
  color: '#ffcc55',
};

// Planets: Keplerian elements at J2000 plus per-century rates.
// Source: E.M. Standish, JPL "Approximate Positions of the Planets", Table 1 (valid 1800–2050).
// oxfmt-ignore
export const PLANETS: Body[] = [
  {
    name: 'Mercury', radiusKm: 2439.7, texture: '2k_mercury.jpg', rotation: spin(281.0103, 61.4155, 329.5988, 6.1385108), color: '#b0a090', albedo: 0.142,
    elements: el(0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593),
    rates: el(0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081),
  },
  {
    name: 'Venus', radiusKm: 6051.8, texture: '2k_venus_atmosphere.jpg', rotation: spin(272.76, 67.16, 160.2, -1.4813688), color: '#e8c58a', albedo: 0.689, atmosphere: VENUS_HAZE,
    elements: el(0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255),
    rates: el(0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418),
  },
  {
    // Elements are for the Earth-Moon barycenter; offset (~4700 km) is ignored.
    name: 'Earth', radiusKm: 6371, texture: '2k_earth_daymap.jpg', rotation: spin(0, 90, 190.147, 360.9856235), color: '#5fa8ff', albedo: 0.434, atmosphere: EARTH_AIR,
    elements: el(1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0),
    rates: el(0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0),
  },
  {
    name: 'Mars', radiusKm: 3389.5, texture: '2k_mars.jpg', rotation: spin(317.68143, 52.8865, 176.63, 350.89198226), color: '#e0603a', albedo: 0.17,
    elements: el(1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891),
    rates: el(0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343),
  },
  {
    name: 'Jupiter', radiusKm: 69911, texture: '2k_jupiter.jpg', rotation: spin(268.056595, 64.495303, 284.95, 870.536), color: '#d9a066', albedo: 0.538,
    elements: el(5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909),
    rates: el(-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106),
  },
  {
    name: 'Saturn', radiusKm: 58232, texture: '2k_saturn.jpg', rotation: spin(40.589, 83.537, 38.9, 810.7939024), color: '#e6cf8f', albedo: 0.499,
    elements: el(9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448),
    rates: el(-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794),
  },
  {
    name: 'Uranus', radiusKm: 25362, texture: '2k_uranus.jpg', rotation: spin(257.311, -15.175, 203.81, -501.1600928), color: '#9fe3e8', albedo: 0.488,
    elements: el(19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503),
    rates: el(-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589),
  },
  {
    name: 'Neptune', radiusKm: 24622, texture: '2k_neptune.jpg', rotation: spin(299.36, 43.46, 253.18, 536.3128492), color: '#5577ff', albedo: 0.442,
    elements: el(30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574),
    rates: el(0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.03250744, -0.01262318),
  },
  {
    name: 'Pluto', radiusKm: 1188.3, texture: 'pluto.jpg', rotation: spin(132.993, -6.163, 302.695, 56.3625225), color: '#c9b59a', albedo: 0.52,
    elements: el(39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684),
    rates: el(-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482),
  },
];

// Moons. Earth's Moon follows a lunar theory (astro/lunarTheory.ts); the others follow mean orbits fitted to JPL
// Horizons by scripts/fit-moons.mjs (re-run it to refresh the rows). Every moon is tidally locked.
export interface Moon extends Body {
  parent: string;
  orbitKm: number;
  periodDays: number; // sidereal
  orbit?: MoonOrbit; // omitted for Earth's Moon
}

const LUNAR_ORBIT_KM = 384400;
const LUNAR_PERIOD_DAYS = 27.321661;

const orbit = (
  pole: [number, number],
  semiMajorAxisKm: number,
  eccentricity: number,
  inclination: number,
  node: number,
  argPeriapsis: number,
  meanAnomaly: number,
  meanAnomalyDegPerDay: number,
  apsisDegPerYear: number,
  nodeDegPerYear: number,
  libration?: Libration,
): MoonOrbit => ({
  pole,
  semiMajorAxisKm,
  eccentricity,
  inclination,
  node,
  argPeriapsis,
  meanAnomaly,
  meanAnomalyDegPerDay,
  apsisDegPerYear,
  nodeDegPerYear,
  libration,
});

const moon = (
  parent: string,
  name: string,
  radiusKm: number,
  albedo: number,
  moonOrbit: MoonOrbit | undefined,
  texture: string | undefined = `${name.toLowerCase()}.jpg`,
  color = '#bbbbbb',
): Moon => ({
  parent,
  name,
  radiusKm,
  albedo,
  texture,
  color,
  orbit: moonOrbit,
  orbitKm: moonOrbit?.semiMajorAxisKm ?? LUNAR_ORBIT_KM,
  periodDays: moonOrbit ? siderealPeriodDays(moonOrbit) : LUNAR_PERIOD_DAYS,
});

// Worst error against Horizons over 2000–2050 in the comments.
// oxfmt-ignore
export const MOONS: Moon[] = [
  moon('Earth', 'Moon', 1737.4, 0.12, undefined, '2k_moon.jpg', '#cccccc'),
  moon('Mars', 'Phobos', 11.27, 0.071, orbit([317.7, 52.9], 9375, 0.015, 1.1, 169.2, 216.3, 189.4366, 1129.31233917, -327.27273, 156.52174)), // 2.7°
  moon('Mars', 'Deimos', 6.2, 0.068, orbit([316.6, 53.5], 23457, 0, 1.8, 54.3, 0, 205.4252, 285.17939614, 0, -6.40569)), // 0.4°
  moon('Jupiter', 'Io', 1821.6, 0.63, orbit([268.1, 64.5], 421800, 0.004, 0, 0, 49.1, 330.8082, 204.228362875, -270.06752, 0), 'io.jpg', '#e8d36a'), // 0.1°
  moon('Jupiter', 'Europa', 1560.8, 0.67, orbit([268.1, 64.5], 671100, 0.009, 0.5, 184, 45, 345.4631, 102.114408103, -258.24964, -11.91974)), // 0.2°
  moon('Jupiter', 'Ganymede', 2634.1, 0.43, orbit([268.2, 64.6], 1070400, 0.001, 0.2, 58.5, 198.3, 324.8499, 50.310329173, 5.27079, -2.61225)), // 0.2°
  moon('Jupiter', 'Callisto', 2410.3, 0.22, orbit([268.7, 64.8], 1882700, 0.007, 0.3, 309.1, 43.8, 87.4866, 21.5692338, 1.29533, -0.62363)), // 0.1°
  moon('Saturn', 'Mimas', 198.2, 0.96, orbit([40.6, 83.5], 186000, 0.02, 1.6, 66.2, 160.4, 293.7174, 380.994875168, 730.22312, -365.11156, { amplitudeDeg: 43.65, periodYears: 70.56, phaseDeg: 140.4813 })), // 4.3°
  moon('Saturn', 'Enceladus', 252.1, 1.375, orbit([40.6, 83.5], 238400, 0.005, 0, 0, 119.5, 62.7784, 262.393889286, 123.45679, 0)), // 0.9°
  moon('Saturn', 'Tethys', 531.1, 1.229, orbit([40.6, 83.5], 295000, 0.001, 1.1, 273, 335.3, 300.0998, 191.030764675, 72000, -72.26014, { amplitudeDeg: 2.1, periodYears: 70.56, phaseDeg: 320.4359 })), // 0.3°
  moon('Saturn', 'Dione', 561.4, 0.998, orbit([40.6, 83.5], 377700, 0.002, 0, 0, 116, 60.9005, 131.450674657, 30.77449, 0)), // 0.4°
  moon('Saturn', 'Rhea', 763.8, 0.949, orbit([40.6, 83.5], 527200, 0.001, 0.3, 133.7, 44.3, 234.168, 79.691536025, -10.60727, 10.06289)), // 0.6°
  { ...moon('Saturn', 'Titan', 2574.7, 0.22, orbit([36.4, 84], 1221900, 0.029, 0.3, 78.6, 78.3, 214.9258, 22.57269308, 1.03842, 0.52374), undefined, '#d9a35b'), atmosphere: TITAN_HAZE }, // 3°
  moon('Saturn', 'Iapetus', 734.5, 0.25, orbit([288.7, 78.9], 3561700, 0.028, 7.6, 86.5, 254.5, 219.3879, 4.537666139, 0.21649, -0.115)), // 1.6°
  moon('Uranus', 'Miranda', 235.8, 0.32, orbit([77.311, 15.175], 129846, 0.001, 4.4, 100.9, 154.8, 73.244, 254.63578368, 40.27296, -20.2395)), // 1.7°
  moon('Uranus', 'Ariel', 578.9, 0.53, orbit([77.311, 15.175], 190929, 0.001, 0, 0, 9.6, 193.5197, 142.801545844, 12.45632, 0)), // 0.3°
  moon('Uranus', 'Umbriel', 584.7, 0.26, orbit([77.311, 15.175], 265986, 0.004, 0.1, 174.8, 183.4, 253.0536, 86.861088172, 5.61395, -2.7704)), // 0.2°
  moon('Uranus', 'Titania', 788.4, 0.35, orbit([77.311, 15.175], 436298, 0.002, 0.1, 29.5, 184, 68.0636, 41.349116234, 0.62077, 0.21889)), // 0.3°
  moon('Uranus', 'Oberon', 761.4, 0.31, orbit([77.311, 15.175], 583511, 0.002, 0.1, 76.8, 132.2, 143.5511, 26.738380949, 2.2698, -1.86724)), // 0.3°
  // Triton circles Neptune backwards: its pole here is Neptune's south pole.
  moon('Neptune', 'Triton', 1353.4, 0.76, orbit([119.36, -43.46], 354800, 0, 23.176, 182.1296, 0, 238.6003, 61.258694213, 0, -0.5237)), // 0.02°
  moon('Pluto', 'Charon', 606, 0.38, orbit([132.993, -6.163], 19600, 0, 0, 0, 0, 304.1199, 56.362530653, 0, 0)), // 0.1°
];

// Largest asteroids. Osculating elements from JPL SBDB at epoch JD 2461200.5 (2026-06-29).
export interface Asteroid extends Body {
  lumpiness: number; // 0 = sphere
}

const SBDB_EPOCH_DAYS = 2461200.5 - 2451545.0; // days after J2000
// SBDB columns: a, e, i, om (node), w (argument of perihelion), ma (mean anomaly at epoch), n (deg/day).
const asteroid = (
  name: string,
  diameterKm: number,
  rotation: Rotation,
  lumpiness: number,
  semiMajorAxis: number,
  eccentricity: number,
  inclination: number,
  ascendingNode: number,
  argPerihelion: number,
  meanAnomaly: number,
  degPerDay: number,
  albedo: number,
  texture?: string,
): Asteroid => {
  const perihelion = ascendingNode + argPerihelion;
  return {
    name,
    radiusKm: diameterKm / 2,
    rotation,
    lumpiness,
    albedo,
    color: '#a89c8c',
    // Asteroids without their own map reuse the Moon's cratered surface, darkened.
    texture: texture ?? '2k_moon.jpg',
    tint: texture ? undefined : '#8a8076',
    elements: el(
      semiMajorAxis,
      eccentricity,
      inclination,
      perihelion + meanAnomaly - degPerDay * SBDB_EPOCH_DAYS,
      perihelion,
      ascendingNode,
    ),
    rates: el(0, 0, 0, degPerDay * 36525, 0, 0),
  };
};

/** Rotation about the ecliptic pole, for asteroids whose pole and prime meridian aren't in the IAU report. */
const eclipticSpin = (rotationHours: number): Rotation => spin(ECLIPTIC_POLE.raDeg, ECLIPTIC_POLE.decDeg, 0, (360 * 24) / rotationHours);

// oxfmt-ignore
export const ASTEROIDS: Asteroid[] = [
  asteroid('Ceres', 939.4, spin(291.418, 66.764, 170.65, 952.1532), 0, 2.765552595034094, 0.07969229514816586, 10.58802780183462, 80.24862682043221, 73.29421453021587, 274.4193463761342, 0.21430445064843, 0.09, '2k_ceres_fictional.jpg'),
  asteroid('Vesta', 522.77, spin(309.031, 42.235, 285.39, 1617.3329428), 0.08, 2.361365965127599, 0.09020374382834395, 7.143925545058711, 103.701293265032, 151.4686478221564, 81.19015607686903, 0.2716183613599909, 0.4228),
  asteroid('Pallas', 513, eclipticSpin(7.8132214), 0.06, 2.769559010737709, 0.2307000995648547, 34.93279321851542, 172.8866193357694, 310.9699161652136, 254.2496521742734, 0.2138396029251949, 0.155),
  asteroid('Hygiea', 407.12, eclipticSpin(13.828), 0.04, 3.150974033963701, 0.1067092741240963, 3.829529946447122, 283.1198927508594, 312.4242387344704, 252.0344242359649, 0.1762125505792448, 0.0717),
  asteroid('Interamnia', 306.31, eclipticSpin(8.727), 0.1, 3.056811711282865, 0.1550586536072489, 17.31528178196839, 280.1672242333686, 94.06172596616008, 221.144848377515, 0.1844170374508765, 0.078),
  asteroid('Davida', 270.33, eclipticSpin(5.1297), 0.15, 3.161792846903028, 0.1893732654213308, 15.94980163416854, 107.5541377792688, 336.5298509620977, 70.43603818535601, 0.1753088960819653, 0.076),
  asteroid('Sylvia', 253.05, eclipticSpin(5.184), 0.18, 3.490930821312107, 0.09424185252826336, 10.84931414002298, 72.94598366200401, 267.1015444388611, 123.9199379392146, 0.1511096535833, 0.046),
  asteroid('Juno', 246.6, eclipticSpin(7.21), 0.18, 2.670989527103278, 0.2556999836681878, 12.98659236598085, 169.8115953492418, 247.8950743075613, 262.7322944883855, 0.2257853690721904, 0.214),
  asteroid('Eunomia', 231.69, eclipticSpin(6.083), 0.2, 2.641958730730434, 0.1877707677912555, 11.76139314431215, 292.8807830122993, 98.46131825798194, 159.6891049210672, 0.2295170904959873, 0.248),
  asteroid('Psyche', 222, eclipticSpin(4.196), 0.18, 2.925720466462538, 0.1349324738201893, 3.098749116151128, 149.9753859305033, 230.0326782748359, 79.76939505329617, 0.1969494758105845, 0.1203),
];

export const SATURN_RING_KM = { inner: 74500, outer: 140220 };
