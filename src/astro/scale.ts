/** Plain-language distances and travel times, to make true-scale sizes graspable. */

export const LIGHT_KM_PER_SECOND = 299792.458;
export const AIRLINER_KM_PER_HOUR = 900;

const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;
const SECONDS_PER_YEAR = 365.25 * SECONDS_PER_DAY;
const MILLION = 1e6;
const BILLION = 1e9;
const SIGNIFICANT_DIGITS = 2;
const KM_DIGITS = 4; // "384,400 km" rather than "380,000 km"

const plural = (value: number, unit: string): string => `${value} ${unit}${value === 1 ? '' : 's'}`;
const rounded = (value: number): number => Number(value.toPrecision(SIGNIFICANT_DIGITS));
const grouped = (value: number): string => Math.round(value).toLocaleString('en-US');

/** "3.7 m", "384,400 km", "630 million km", "6 billion km". */
export function formatDistance(km: number): string {
  if (km < 1) {
    return `${rounded(km * 1000)} m`;
  }
  if (km < MILLION) {
    return `${grouped(Number(km.toPrecision(KM_DIGITS)))} km`;
  }
  if (km < BILLION) {
    return `${rounded(km / MILLION)} million km`;
  }
  return `${rounded(km / BILLION)} billion km`;
}

/** "1.3 seconds", "8.3 minutes", "4 hours", "18 days", "80 years". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return plural(rounded(seconds), 'second');
  }
  if (seconds < SECONDS_PER_HOUR) {
    return plural(rounded(seconds / 60), 'minute');
  }
  if (seconds < SECONDS_PER_DAY) {
    return plural(rounded(seconds / SECONDS_PER_HOUR), 'hour');
  }
  if (seconds < SECONDS_PER_YEAR) {
    return plural(rounded(seconds / SECONDS_PER_DAY), 'day');
  }
  return `${grouped(rounded(seconds / SECONDS_PER_YEAR))} years`;
}

export const lightTravelSeconds = (km: number): number => km / LIGHT_KM_PER_SECOND;
export const airlinerTravelSeconds = (km: number): number => (km / AIRLINER_KM_PER_HOUR) * SECONDS_PER_HOUR;
