import { DAY_MS } from './astro/constants';
import { nextLunarEclipse, nextMarsCloseApproach, nextPlanetParade, nextSolarEclipse } from './astro/events';

/** A moment worth seeing, and the body to look at. */
export interface SkyEvent {
  atMs: number;
  focus: string;
  /** Look from the Sun's side, e.g. to see a shadow fall. */
  fromSun?: boolean;
  /** Simulated seconds per real second to run at once there; omitted = paused, to take the moment in. */
  speed?: number;
}

const PARADE_SPAN_DEG = 30;
// Searching from a day on, so picking "next" again moves on to the one after.
const AFTER_MS = DAY_MS;

const upcoming =
  (find: (fromMs: number) => number | undefined, focus: string, fromSun = false) =>
  (nowMs: number): SkyEvent | undefined => {
    const atMs = find(nowMs + AFTER_MS);
    return atMs === undefined ? undefined : { atMs, focus, fromSun };
  };
const historic = (atMs: number, focus: string, speed?: number) => (): SkyEvent => ({ atMs, focus, speed });
const HOUR_PER_SECOND = 3600; // the trip to the Moon in about a minute

/** Recurring events: the next one after `nowMs`. */
export const UPCOMING_EVENTS: Record<string, (nowMs: number) => SkyEvent | undefined> = {
  'Next solar eclipse': upcoming(nextSolarEclipse, 'Earth', true),
  'Next lunar eclipse': upcoming(nextLunarEclipse, 'Moon', true),
  'Next planet parade': upcoming((fromMs) => nextPlanetParade(fromMs, PARADE_SPAN_DEG), 'Earth'),
  'Next Mars close approach': upcoming(nextMarsCloseApproach, 'Mars'),
};

// Launches are shown from the first moment Horizons tracks each craft, about an hour after lift-off.
export const HISTORIC_EVENTS: Record<string, () => SkyEvent> = {
  // Tracked from ~20 minutes after the burn that sent it to the Moon (launch was at 13:32).
  '1969: Apollo 11 heads for the Moon': historic(Date.UTC(1969, 6, 16, 16, 45), 'Apollo 11 S-IVB', HOUR_PER_SECOND),
  '1977: Voyager 2 launches': historic(Date.UTC(1977, 7, 20, 15, 40), 'Voyager 2'),
  '1977: Voyager 1 launches': historic(Date.UTC(1977, 8, 5, 14, 5), 'Voyager 1'),
  '1979: Voyager 1 passes Jupiter': historic(Date.UTC(1979, 2, 5, 12, 5), 'Voyager 1'),
  '1981: Voyager 2 passes Saturn': historic(Date.UTC(1981, 7, 26, 3, 24), 'Voyager 2'),
  '1989: Voyager 2 passes Neptune': historic(Date.UTC(1989, 7, 25, 3, 56), 'Voyager 2'),
  '2006: New Horizons launches': historic(Date.UTC(2006, 0, 19, 20, 0), 'New Horizons'),
  '2015: New Horizons passes Pluto': historic(Date.UTC(2015, 6, 14, 11, 49), 'New Horizons'),
  '2021: JWST launches': historic(Date.UTC(2021, 11, 25, 13, 10), 'JWST'),
  '2022: JWST arrives at L2': historic(Date.UTC(2022, 0, 24, 19, 0), 'JWST'),
};

/** Every event by name. */
export const EVENTS: Record<string, (nowMs: number) => SkyEvent | undefined> = { ...UPCOMING_EVENTS, ...HISTORIC_EVENTS };
