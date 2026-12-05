export const KM = 1 / 1000; // scene units per km (1 unit = 1000 km)
export const AU = 149597870.7 * KM;
export const DEG = Math.PI / 180;
export const DAY_MS = 86400000;
export const YEAR_MS = 365.25 * DAY_MS;

const J2000_MS = Date.UTC(2000, 0, 1, 12);
export const centuriesSinceJ2000 = (ms: number): number => (ms - J2000_MS) / (36525 * DAY_MS);
export const daysSinceJ2000 = (ms: number): number => (ms - J2000_MS) / DAY_MS;
