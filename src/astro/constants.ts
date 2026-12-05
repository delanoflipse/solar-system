export const KM = 1 / 1000; // scene units per km (1 unit = 1000 km)
export const AU = 149597870.7 * KM;
export const DEG = Math.PI / 180;
export const DAY_MS = 86400000;
export const YEAR_MS = 365.25 * DAY_MS;

// Orbits and rotations run on Terrestrial Time; the clock keeps UTC. TT − UTC = 32.184 s + 37 leap seconds (since 2017).
// shortcut: one offset for every date, so earlier dates are off by the leap seconds since (≤ 27 s back to 1972: Io moves
// 0.06° in that time); use a leap second table if that matters.
const TT_MINUS_UTC_MS = 69184;
const J2000_MS = Date.UTC(2000, 0, 1, 12) - TT_MINUS_UTC_MS; // 2000-01-01 12:00 TT, as a UTC timestamp
export const daysSinceJ2000 = (utcMs: number): number => (utcMs - J2000_MS) / DAY_MS;
export const centuriesSinceJ2000 = (utcMs: number): number => daysSinceJ2000(utcMs) / 36525;
