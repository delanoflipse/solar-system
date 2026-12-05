/** The nearest stars (and Sirius, the brightest): J2000 position (SIMBAD) and distance. */
export interface NearbyStar {
  name: string;
  raHours: number;
  decDeg: number;
  lightYears: number;
}

export const NEARBY_STARS: NearbyStar[] = [
  { name: 'Proxima Centauri', raHours: 14.49526, decDeg: -62.6795, lightYears: 4.24 },
  { name: 'Alpha Centauri A & B', raHours: 14.66014, decDeg: -60.834, lightYears: 4.37 },
  { name: "Barnard's Star", raHours: 17.96347, decDeg: 4.6933, lightYears: 5.96 },
  { name: 'Wolf 359', raHours: 10.94144, decDeg: 7.0147, lightYears: 7.86 },
  { name: 'Lalande 21185', raHours: 11.05561, decDeg: 35.97, lightYears: 8.31 },
  { name: 'Sirius', raHours: 6.75247, decDeg: -16.7161, lightYears: 8.6 },
  { name: 'Epsilon Eridani', raHours: 3.54884, decDeg: -9.4583, lightYears: 10.5 },
];
