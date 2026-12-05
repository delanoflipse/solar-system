/** Places on a body's surface, in planetographic latitude and east longitude. */
export interface Site {
  name: string;
  body: string;
  latDeg: number;
  lonDeg: number;
}

export const SITES: Site[] = [
  { name: 'Tranquility Base (Apollo 11)', body: 'Moon', latDeg: 0.67408, lonDeg: 23.47297 }, // NASA LRO
];
