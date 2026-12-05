import { DAY_MS } from './astro/constants';
import { nextLunarEclipse, nextMarsCloseApproach, nextPlanetParade, nextSolarEclipse } from './astro/events';

/** A moment worth seeing, and the body to look at. */
export interface SkyEvent {
  atMs: number;
  focus: string;
  /** Look from the Sun's side, e.g. to see a shadow fall. */
  fromSun?: boolean;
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
const historic = (atMs: number, focus: string) => (): SkyEvent => ({ atMs, focus });

/** Event name → when it happens (the next one after `nowMs` for recurring events). */
export const EVENTS: Record<string, (nowMs: number) => SkyEvent | undefined> = {
  'Next solar eclipse': upcoming(nextSolarEclipse, 'Earth', true),
  'Next lunar eclipse': upcoming(nextLunarEclipse, 'Moon', true),
  'Next planet parade': upcoming((fromMs) => nextPlanetParade(fromMs, PARADE_SPAN_DEG), 'Earth'),
  'Next Mars close approach': upcoming(nextMarsCloseApproach, 'Mars'),
  '1969: Apollo 11 lands on the Moon': historic(Date.UTC(1969, 6, 20, 20, 17), 'Moon'),
  '1979: Voyager 1 passes Jupiter': historic(Date.UTC(1979, 2, 5, 12, 5), 'Voyager 1'),
  '1981: Voyager 2 passes Saturn': historic(Date.UTC(1981, 7, 26, 3, 24), 'Voyager 2'),
  '1989: Voyager 2 passes Neptune': historic(Date.UTC(1989, 7, 25, 3, 56), 'Voyager 2'),
  '2015: New Horizons passes Pluto': historic(Date.UTC(2015, 6, 14, 11, 49), 'New Horizons'),
  '2022: JWST arrives at L2': historic(Date.UTC(2022, 0, 24, 19, 0), 'JWST'),
};
