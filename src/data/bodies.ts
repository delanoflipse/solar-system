import type { Elements } from '../astro/kepler';
import { ECLIPTIC_POLE, type Rotation } from '../astro/rotation';

export interface Body {
  name: string;
  radiusKm: number;
  texture?: string; // omitted = plain colour (e.g. Titan's featureless haze)
  rotation?: Rotation; // omitted for moons, which turn with their orbit
  color: string;
  albedo?: number; // geometric albedo, drives apparent brightness
  tint?: string; // multiplies the texture
  elements?: Elements;
  rates?: Elements;
}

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
    name: 'Venus', radiusKm: 6051.8, texture: '2k_venus_atmosphere.jpg', rotation: spin(272.76, 67.16, 160.2, -1.4813688), color: '#e8c58a', albedo: 0.689,
    elements: el(0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255),
    rates: el(0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418),
  },
  {
    // Elements are for the Earth-Moon barycenter; offset (~4700 km) is ignored.
    name: 'Earth', radiusKm: 6371, texture: '2k_earth_daymap.jpg', rotation: spin(0, 90, 190.147, 360.9856235), color: '#5fa8ff', albedo: 0.434,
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

// Moons: circular orbits in the parent's equatorial plane (Earth's Moon: the ecliptic), tidally locked.
export interface Moon extends Body {
  parent: string;
  orbitKm: number;
  periodDays: number;
  inclDeg: number;
}

const moon = (
  parent: string,
  name: string,
  radiusKm: number,
  orbitKm: number,
  periodDays: number,
  inclDeg = 0,
  albedo = DEFAULT_ALBEDO,
  texture: string | undefined = `${name.toLowerCase()}.jpg`,
  color = '#bbbbbb',
): Moon => ({ parent, name, radiusKm, orbitKm, periodDays, inclDeg, albedo, texture, color });

// oxfmt-ignore
export const MOONS: Moon[] = [
  moon('Earth', 'Moon', 1737.4, 384400, 27.321661, 5.145, 0.12, '2k_moon.jpg', '#cccccc'),
  moon('Mars', 'Phobos', 11.27, 9376, 0.31891, 1.08, 0.071),
  moon('Mars', 'Deimos', 6.2, 23463, 1.26244, 1.79, 0.068),
  moon('Jupiter', 'Io', 1821.6, 421700, 1.769138, 0.05, 0.63, 'io.jpg', '#e8d36a'),
  moon('Jupiter', 'Europa', 1560.8, 671034, 3.551181, 0.47, 0.67),
  moon('Jupiter', 'Ganymede', 2634.1, 1070412, 7.154553, 0.2, 0.43),
  moon('Jupiter', 'Callisto', 2410.3, 1882709, 16.689017, 0.28, 0.22),
  moon('Saturn', 'Mimas', 198.2, 185539, 0.942422, 1.57, 0.96),
  moon('Saturn', 'Enceladus', 252.1, 237948, 1.370218, 0.01, 1.375),
  moon('Saturn', 'Tethys', 531.1, 294619, 1.887802, 1.12, 1.229),
  moon('Saturn', 'Dione', 561.4, 377396, 2.736915, 0.02, 0.998),
  moon('Saturn', 'Rhea', 763.8, 527108, 4.518212, 0.35, 0.949),
  moon('Saturn', 'Titan', 2574.7, 1221870, 15.945, 0.35, 0.22, undefined, '#d9a35b'),
  moon('Saturn', 'Iapetus', 734.5, 3560820, 79.3215, 15.47, 0.25),
  moon('Uranus', 'Miranda', 235.8, 129390, 1.413479, 4.23, 0.32),
  moon('Uranus', 'Ariel', 578.9, 191020, 2.520379, 0.26, 0.53),
  moon('Uranus', 'Umbriel', 584.7, 266300, 4.144177, 0.13, 0.26),
  moon('Uranus', 'Titania', 788.4, 435910, 8.705872, 0.34, 0.35),
  moon('Uranus', 'Oberon', 761.4, 583520, 13.463239, 0.06, 0.31),
  moon('Neptune', 'Triton', 1353.4, 354759, 5.876854, 156.9, 0.76), // retrograde
  moon('Pluto', 'Charon', 606, 19591, 6.387221, 0, 0.38),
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
