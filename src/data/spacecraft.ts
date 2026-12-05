import type { Body } from './bodies';

/** Trajectories come from JPL Horizons (scripts/fetch-spacecraft.mjs → public/spacecraft.json). */
export const SPACECRAFT: Body[] = [
  { name: 'Voyager 1', radiusKm: 0.0018, color: '#ffd27a' }, // 3.7 m dish
  { name: 'Voyager 2', radiusKm: 0.0018, color: '#ffb36b' },
  { name: 'New Horizons', radiusKm: 0.0014, color: '#9be3ff' }, // 2.7 m long
  { name: 'JWST', radiusKm: 0.0105, color: '#e7c3ff' }, // 21 m sunshield
  { name: 'Apollo 11 S-IVB', radiusKm: 0.0033, color: '#f0f0f0' }, // the Saturn V's 6.6 m third stage
];
