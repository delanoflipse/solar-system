// Fits mean orbits for the major moons to JPL Horizons and prints them as rows for MOONS in src/data/bodies.ts.
//
// Starting point: JPL SSD "Planetary Satellite Mean Elements" (https://ssd.jpl.nasa.gov/sats/elem/), which gives each
// orbit's shape, plane and precession periods. Used as printed, some tables drift by tens of degrees: the periods are
// rounded, the precession periods carry no sign, and the Saturn mean anomalies don't match Horizons at the stated epoch.
// So for each moon this keeps JPL's shape and plane, tries both senses for the apsis and node precession, and fits the
// mean anomaly and its rate (plus a libration term for the Mimas–Tethys resonance) to Horizons positions every
// 73 days over 2000–2050. Triton's plane is fitted too: its tabulated node period is not the ~690 years Horizons shows.
// Usage: node scripts/fit-moons.mjs
const DEG = Math.PI / 180;
const J2000_JD = 2451545.0;
const DAYS_PER_YEAR = 365.25;
const MIMAS_TETHYS_LIBRATION_YEARS = 70.56;

// JPL rows: a km, e, ω, M, i, node (deg), P days, P apsis yr, P node yr; then the reference plane's pole (RA, Dec).
// Uranus' and Pluto's tables are equatorial, so their pole is the planet's: for Uranus the pole its moons circle
// (the IAU north pole flipped), for Neptune likewise, which makes Triton's inclination 23° instead of 157°.
// oxfmt-ignore
const MOONS = [
  { name: 'Phobos', id: 401, centre: 499, row: [9375, 0.015, 216.3, 189.7, 1.1, 169.2, 0.3187, 1.1, 2.3], pole: [317.7, 52.9] },
  { name: 'Deimos', id: 402, centre: 499, row: [23457, 0, 0, 205, 1.8, 54.3, 1.2625, 0, 56.2], pole: [316.6, 53.5] },
  { name: 'Io', id: 501, centre: 599, row: [421800, 0.004, 49.1, 330.9, 0, 0, 1.762732, 1.333, 0], pole: [268.1, 64.5] },
  { name: 'Europa', id: 502, centre: 599, row: [671100, 0.009, 45, 345.4, 0.5, 184, 3.525463, 1.394, 30.202], pole: [268.1, 64.5] },
  { name: 'Ganymede', id: 503, centre: 599, row: [1070400, 0.001, 198.3, 324.8, 0.2, 58.5, 7.155588, 68.301, 137.812], pole: [268.2, 64.6] },
  { name: 'Callisto', id: 504, centre: 599, row: [1882700, 0.007, 43.8, 87.4, 0.3, 309.1, 16.69044, 277.921, 577.264], pole: [268.7, 64.8] },
  { name: 'Mimas', id: 601, centre: 699, row: [186000, 0.02, 160.4, 275.3, 1.6, 66.2, 0.942422, 0.493, 0.986], pole: [40.6, 83.5], librates: true },
  { name: 'Enceladus', id: 602, centre: 699, row: [238400, 0.005, 119.5, 57, 0, 0, 1.370218, 2.916, 0], pole: [40.6, 83.5] },
  { name: 'Tethys', id: 603, centre: 699, row: [295000, 0.001, 335.3, 0, 1.1, 273, 1.887802, 0.005, 4.982], pole: [40.6, 83.5], librates: true },
  { name: 'Dione', id: 604, centre: 699, row: [377700, 0.002, 116, 212, 0, 0, 2.736916, 11.698, 0], pole: [40.6, 83.5] },
  { name: 'Rhea', id: 605, centre: 699, row: [527200, 0.001, 44.3, 31.5, 0.3, 133.7, 4.517503, 33.939, 35.775], pole: [40.6, 83.5] },
  { name: 'Titan', id: 606, centre: 699, row: [1221900, 0.029, 78.3, 11.7, 0.3, 78.6, 15.945448, 346.68, 687.37], pole: [36.4, 84] },
  { name: 'Iapetus', id: 608, centre: 699, row: [3561700, 0.028, 254.5, 74.8, 7.6, 86.5, 79.331002, 1662.9, 3130.302], pole: [288.7, 78.9] },
  { name: 'Miranda', id: 705, centre: 799, row: [129846, 0.001, 154.8, 73, 4.4, 100.9, 1.413479, 8.939, 17.787], pole: [77.311, 15.175] },
  { name: 'Ariel', id: 701, centre: 799, row: [190929, 0.001, 9.6, 193.5, 0, 0, 2.520379, 28.901, 0], pole: [77.311, 15.175] },
  { name: 'Umbriel', id: 702, centre: 799, row: [265986, 0.004, 183.4, 253, 0.1, 174.8, 4.144177, 64.126, 129.945], pole: [77.311, 15.175] },
  { name: 'Titania', id: 703, centre: 799, row: [436298, 0.002, 184, 68.1, 0.1, 29.5, 8.705869, 579.928, 1644.649], pole: [77.311, 15.175] },
  { name: 'Oberon', id: 704, centre: 799, row: [583511, 0.002, 132.2, 143.6, 0.1, 76.8, 13.463237, 158.604, 192.798], pole: [77.311, 15.175] },
  { name: 'Triton', id: 801, centre: 899, row: [354800, 0, 0, 63, 157.3, 177.7, 5.8792, 0, 0], pole: [119.36, -43.46], fitPlane: true },
  { name: 'Charon', id: 901, centre: 999, row: [19600, 0, 0, 304.1, 0, 0, 6.387222, 0, 0], pole: [132.993, -6.163] },
];

// --- Vectors ---------------------------------------------------------------------

const dot = (first, second) => first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
const cross = (first, second) => [
  first[1] * second[2] - first[2] * second[1],
  first[2] * second[0] - first[0] * second[2],
  first[0] * second[1] - first[1] * second[0],
];
const scale = (vector, factor) => vector.map((component) => component * factor);
const add = (...vectors) => [0, 1, 2].map((axis) => vectors.reduce((sum, vector) => sum + vector[axis], 0));
const normalize = (vector) => scale(vector, 1 / Math.sqrt(dot(vector, vector)));
const angleDeg = (first, second) => Math.acos(Math.min(1, dot(normalize(first), normalize(second)))) / DEG;
const unitRaDec = (raDeg, decDeg) => [
  Math.cos(decDeg * DEG) * Math.cos(raDeg * DEG),
  Math.cos(decDeg * DEG) * Math.sin(raDeg * DEG),
  Math.sin(decDeg * DEG),
];
const wrapDeg = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** Axes of the reference plane: x = its ascending node on the ICRF equator, z = its pole. */
function referenceAxes([raDeg, decDeg]) {
  const pole = unitRaDec(raDeg, decDeg);
  const node = unitRaDec(raDeg + 90, 0);
  return { node, across: cross(pole, node), pole };
}

// --- The model (mirrors src/astro/moonOrbit.ts) -------------------------------------

/** Orbit angles at `days` after J2000. */
function anglesAt(orbit, days) {
  const years = days / DAYS_PER_YEAR;
  const libration = orbit.libration
    ? orbit.libration.amplitudeDeg * Math.sin((2 * Math.PI * years) / orbit.libration.periodYears + orbit.libration.phaseDeg * DEG)
    : 0;
  return {
    node: orbit.node + orbit.nodeDegPerYear * years,
    argPeriapsis: orbit.argPeriapsis + orbit.apsisDegPerYear * years,
    meanAnomaly: orbit.meanAnomaly + orbit.meanAnomalyDegPerDay * days + libration,
  };
}

/** Unit vectors in ICRF along the ascending node and 90° ahead of it in the orbit plane. */
function planeAxes(orbit, node) {
  const axes = referenceAxes(orbit.pole);
  const towardsNode = add(scale(axes.node, Math.cos(node * DEG)), scale(axes.across, Math.sin(node * DEG)));
  const inPlane = add(scale(axes.across, Math.cos(node * DEG)), scale(axes.node, -Math.sin(node * DEG)));
  const ahead = add(scale(inPlane, Math.cos(orbit.inclination * DEG)), scale(axes.pole, Math.sin(orbit.inclination * DEG)));
  return { towardsNode, ahead };
}

function eccentricAnomaly(meanAnomalyRad, eccentricity) {
  let anomaly = meanAnomalyRad;
  for (let iteration = 0; iteration < 20; iteration++) {
    anomaly -= (anomaly - eccentricity * Math.sin(anomaly) - meanAnomalyRad) / (1 - eccentricity * Math.cos(anomaly));
  }
  return anomaly;
}

function positionAt(orbit, days) {
  const { node, argPeriapsis, meanAnomaly } = anglesAt(orbit, days);
  const anomaly = eccentricAnomaly(meanAnomaly * DEG, orbit.eccentricity);
  const trueAnomaly =
    2 * Math.atan2(Math.sqrt(1 + orbit.eccentricity) * Math.sin(anomaly / 2), Math.sqrt(1 - orbit.eccentricity) * Math.cos(anomaly / 2));
  const radius = orbit.semiMajorAxisKm * (1 - orbit.eccentricity * Math.cos(anomaly));
  const argumentOfLatitude = argPeriapsis * DEG + trueAnomaly;
  const { towardsNode, ahead } = planeAxes(orbit, node);
  return scale(add(scale(towardsNode, Math.cos(argumentOfLatitude)), scale(ahead, Math.sin(argumentOfLatitude))), radius);
}

/** The mean anomaly (deg) a moon must have to sit where Horizons puts it, given the orbit's other angles. */
function observedMeanAnomaly(orbit, days, position) {
  const { node, argPeriapsis } = anglesAt(orbit, days);
  const { towardsNode, ahead } = planeAxes(orbit, node);
  const trueAnomaly = Math.atan2(dot(position, ahead), dot(position, towardsNode)) - argPeriapsis * DEG;
  const eccentricity = orbit.eccentricity;
  const anomaly =
    2 * Math.atan2(Math.sqrt(1 - eccentricity) * Math.sin(trueAnomaly / 2), Math.sqrt(1 + eccentricity) * Math.cos(trueAnomaly / 2));
  return (anomaly - eccentricity * Math.sin(anomaly)) / DEG;
}

// --- Fitting ------------------------------------------------------------------------

async function horizonsSamples(moon) {
  const query = new URLSearchParams({
    format: 'json',
    COMMAND: `'${moon.id}'`,
    CENTER: `'500@${moon.centre}'`,
    EPHEM_TYPE: "'VECTORS'",
    REF_PLANE: "'FRAME'",
    REF_SYSTEM: "'ICRF'",
    START_TIME: "'2000-01-01 12:00'",
    STOP_TIME: "'2050-01-01'",
    STEP_SIZE: "'73d'",
    VEC_TABLE: "'2'",
    CSV_FORMAT: "'YES'",
  });
  const response = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${query}`);
  if (!response.ok) {
    throw new Error(`Horizons failed for ${moon.name}: ${response.status}`);
  }
  const { result } = await response.json();
  const table = result.slice(result.indexOf('$$SOE') + 5, result.indexOf('$$EOE')).trim();
  return table.split('\n').map((line) => {
    const fields = line.split(',').map((field) => field.trim());
    const values = fields.slice(2, 8).map(Number);
    return { days: Number(fields[0]) - J2000_JD, position: values.slice(0, 3), velocity: values.slice(3, 6) };
  });
}

/** Least squares for a small dense system (normal equations, Gaussian elimination). */
function leastSquares(rows, targets) {
  const size = rows[0].length;
  const matrix = Array.from({ length: size }, (_unused, rowIndex) => [
    ...Array.from({ length: size }, (_unused, column) => rows.reduce((sum, row) => sum + row[rowIndex] * row[column], 0)),
    rows.reduce((sum, row, sample) => sum + row[rowIndex] * targets[sample], 0),
  ]);
  for (let pivot = 0; pivot < size; pivot++) {
    for (let other = 0; other < size; other++) {
      if (other !== pivot) {
        const factor = matrix[other][pivot] / matrix[pivot][pivot];
        matrix[other] = matrix[other].map((value, column) => value - factor * matrix[pivot][column]);
      }
    }
  }
  return matrix.map((row, index) => row[size] / row[index]);
}

/** Triton: its plane's inclination and node (with their drift) from the orbit's angular momentum at each sample. */
function fitPlane(orbit, samples) {
  const axes = referenceAxes(orbit.pole);
  const planes = samples.map(({ days, position, velocity }) => {
    const normal = normalize(cross(position, velocity));
    const node = Math.atan2(dot(normal, axes.node), -dot(normal, axes.across)) / DEG;
    return { days, node, inclination: Math.acos(dot(normal, axes.pole)) / DEG };
  });
  const unwrapped = planes.reduce((nodes, { node }) => [...nodes, nodes.length ? nodes.at(-1) + wrapDeg(node - nodes.at(-1)) : node], []);
  const [node, nodeDegPerDay] = leastSquares(
    planes.map(({ days }) => [1, days]),
    unwrapped,
  );
  const inclination = planes.reduce((sum, plane) => sum + plane.inclination, 0) / planes.length;
  return { ...orbit, inclination, node, nodeDegPerYear: nodeDegPerDay * DAYS_PER_YEAR, apsisDegPerYear: 0 };
}

/** Fit the mean anomaly at J2000, its rate and any libration, holding the rest of the orbit fixed. */
function fitAlongTrack(orbit, samples) {
  let fitted = orbit;
  for (let iteration = 0; iteration < 5; iteration++) {
    let previous;
    const residuals = samples.map(({ days, position }) => {
      const residual = wrapDeg(observedMeanAnomaly(fitted, days, position) - anglesAt(fitted, days).meanAnomaly);
      previous = previous === undefined ? residual : previous + wrapDeg(residual - previous);
      return previous;
    });
    const librationAngle = (days) => (2 * Math.PI * days) / DAYS_PER_YEAR / MIMAS_TETHYS_LIBRATION_YEARS;
    const basis = ({ days }) => (orbit.librates ? [1, days, Math.sin(librationAngle(days)), Math.cos(librationAngle(days))] : [1, days]);
    const [offset, rate, sine = 0, cosine = 0] = leastSquares(samples.map(basis), residuals);

    const libration = fitted.libration ?? { amplitudeDeg: 0, periodYears: MIMAS_TETHYS_LIBRATION_YEARS, phaseDeg: 0 };
    const sineTerm = libration.amplitudeDeg * Math.cos(libration.phaseDeg * DEG) + sine;
    const cosineTerm = libration.amplitudeDeg * Math.sin(libration.phaseDeg * DEG) + cosine;
    fitted = {
      ...fitted,
      meanAnomaly: fitted.meanAnomaly + offset,
      meanAnomalyDegPerDay: fitted.meanAnomalyDegPerDay + rate,
      libration: orbit.librates
        ? {
            amplitudeDeg: Math.hypot(sineTerm, cosineTerm),
            periodYears: MIMAS_TETHYS_LIBRATION_YEARS,
            phaseDeg: Math.atan2(cosineTerm, sineTerm) / DEG,
          }
        : undefined,
    };
  }
  return fitted;
}

const worstErrorDeg = (orbit, samples) => Math.max(...samples.map(({ days, position }) => angleDeg(positionAt(orbit, days), position)));

function fitMoon(moon, samples) {
  const [semiMajorAxisKm, eccentricity, argPeriapsis, meanAnomaly, inclination, node, periodDays, apsisYears, nodeYears] = moon.row;
  const candidates = [1, -1].flatMap((apsisSense) =>
    [1, -1].map((nodeSense) => {
      const tabulated = {
        name: moon.name,
        pole: moon.pole,
        librates: moon.librates,
        semiMajorAxisKm,
        eccentricity,
        inclination,
        node,
        argPeriapsis,
        meanAnomaly,
        meanAnomalyDegPerDay: 360 / periodDays,
        apsisDegPerYear: apsisYears ? (apsisSense * 360) / apsisYears : 0,
        nodeDegPerYear: nodeYears ? (-nodeSense * 360) / nodeYears : 0, // nodes usually regress
      };
      const fitted = fitAlongTrack(moon.fitPlane ? fitPlane(tabulated, samples) : tabulated, samples);
      return { fitted, error: worstErrorDeg(fitted, samples) };
    }),
  );
  return candidates.reduce((best, candidate) => (candidate.error < best.error ? candidate : best));
}

// --- Output -------------------------------------------------------------------------

const fixed = (value, digits) => Number(value.toFixed(digits));
const normalizedDeg = (degrees) => fixed(((degrees % 360) + 360) % 360, 4);

for (const moon of MOONS) {
  const samples = await horizonsSamples(moon);
  const { fitted, error } = fitMoon(moon, samples);
  const libration = fitted.libration
    ? `, { amplitudeDeg: ${fixed(fitted.libration.amplitudeDeg, 2)}, periodYears: ${fitted.libration.periodYears}, phaseDeg: ${normalizedDeg(fitted.libration.phaseDeg)} }`
    : '';
  const numbers = [
    fitted.semiMajorAxisKm,
    fitted.eccentricity,
    fixed(fitted.inclination, 3),
    normalizedDeg(fitted.node),
    normalizedDeg(fitted.argPeriapsis),
    normalizedDeg(fitted.meanAnomaly),
    fixed(fitted.meanAnomalyDegPerDay, 9),
    fixed(fitted.apsisDegPerYear, 5),
    fixed(fitted.nodeDegPerYear, 5),
  ];
  console.log(`${moon.name.padEnd(10)} orbit([${moon.pole.join(', ')}], ${numbers.join(', ')}${libration}), // within ${fixed(error, 1)}°`);
}
