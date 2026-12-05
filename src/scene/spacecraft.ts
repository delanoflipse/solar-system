import * as THREE from 'three';
import { KM, daysSinceJ2000 } from '../astro/constants';
import { keplerPosition } from '../astro/kepler';
import { firstDay, interpolate, lastDay, type TrajectorySample } from '../astro/trajectory';
import { SPACECRAFT } from '../data/spacecraft';
import type { Body } from '../data/bodies';
import { makeLabel } from './labels';
import { preciseLine, type FloatingOrigin } from './floatingOrigin';
import type { SceneBody } from './solarSystem';

/** Dense samples relative to a planet around closest approach, plus where that planet really was. */
interface Flyby {
  body: string;
  samples: TrajectorySample[];
  bodyFromSun: TrajectorySample[];
}

/** As written by scripts/fetch-spacecraft.mjs. */
interface Trajectory {
  centre: string;
  samples: TrajectorySample[];
  flybys: Flyby[];
}

export interface Spacecraft {
  byName: Map<string, SceneBody>;
  /** Every spacecraft's path, shown and hidden with the orbits. */
  paths: THREE.Group;
  moveTo(simMs: number): void;
  /** Labels show while a craft is flying (between launch and the end of its trajectory). */
  updateLabels(enabled: boolean): void;
}

const PATH_OPACITY = 0.5;
const DAYS_PER_CENTURY = 36525;

/**
 * Spacecraft on their real trajectories. They are metres across, far too small to see at true scale, so only a label
 * and the path mark them.
 */
export function createSpacecraft(
  scene: THREE.Scene,
  origin: FloatingOrigin,
  bodies: Map<string, SceneBody>,
  onLabelClick: (name: string) => void,
): Spacecraft {
  const paths = new THREE.Group();
  scene.add(paths);
  const trajectories = new Map<string, Trajectory>();
  const scratch = new THREE.Vector3();

  /** Where the scene draws a body at a moment: the Sun stays at the origin, planets follow their elements. */
  function drawnPosition(name: string, days: number, out: THREE.Vector3): THREE.Vector3 {
    const body: Body = bodies.get(name)!.body;
    return body.elements ? keplerPosition(body.elements, body.rates!, days / DAYS_PER_CENTURY, out) : out.set(0, 0, 0);
  }

  // The planets drawn from approximate elements can be ~100,000 km from where they really were, so through a flyby
  // the craft moves onto the planet as drawn: fully at closest approach, not at all at the window's edges, where it
  // meets its Sun-centred path again.
  function nearPlanet(flyby: Flyby, days: number, out: THREE.Vector3): THREE.Vector3 {
    const start = firstDay(flyby.samples);
    const onDrawnPlanet = Math.sin((Math.PI * (days - start)) / (lastDay(flyby.samples) - start)) ** 2;
    const planet = interpolate(flyby.bodyFromSun, days, new THREE.Vector3()).lerp(drawnPosition(flyby.body, days, scratch), onDrawnPlanet);
    return interpolate(flyby.samples, days, out).add(planet);
  }

  const flybyAt = (trajectory: Trajectory, days: number): Flyby | undefined =>
    trajectory.flybys.find((flyby) => days >= firstDay(flyby.samples) && days <= lastDay(flyby.samples));

  function positionAt(trajectory: Trajectory, days: number, out: THREE.Vector3): THREE.Vector3 {
    const flyby = flybyAt(trajectory, days);
    if (flyby) {
      return nearPlanet(flyby, days, out);
    }
    const flying = THREE.MathUtils.clamp(days, firstDay(trajectory.samples), lastDay(trajectory.samples));
    return interpolate(trajectory.samples, flying, out).add(drawnPosition(trajectory.centre, flying, scratch));
  }

  /** Sample times along the whole flight, dense through the flybys. */
  function pathDays(trajectory: Trajectory): number[] {
    const cruise = trajectory.samples.map((sample) => sample[0]).filter((days) => !flybyAt(trajectory, days));
    const flybys = trajectory.flybys.flatMap((flyby) => flyby.samples.map((sample) => sample[0]));
    return [...cruise, ...flybys].sort((first, second) => first - second);
  }

  /** The path relative to its centre body. Sun-centred paths reach Pluto and beyond, so they need the floating origin. */
  function drawPath(craft: Body, trajectory: Trajectory, centreAnchor: THREE.Object3D): void {
    const days = pathDays(trajectory);
    const vertices = new Float64Array(days.length * 3);
    const point = new THREE.Vector3();
    days.forEach((day, index) => {
      positionAt(trajectory, day, point)
        .sub(drawnPosition(trajectory.centre, day, scratch))
        .toArray(vertices, index * 3);
    });

    const material = new THREE.LineBasicMaterial({ color: craft.color, transparent: true, opacity: PATH_OPACITY, depthWrite: false });
    if (trajectory.centre === 'Sun') {
      const path = preciseLine(vertices, material, false);
      origin.track([path]);
      paths.add(path.line);
    } else {
      const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices), 3));
      centreAnchor.add(new THREE.Line(geometry, material));
      paths.add(centreAnchor);
    }
  }

  const sceneCraft = SPACECRAFT.map((craft) => {
    const anchor = new THREE.Object3D();
    const centreAnchor = new THREE.Object3D();
    const label = makeLabel(craft.name, `background:${craft.color}`, () => onLabelClick(craft.name));
    anchor.add(label);
    scene.add(anchor);
    const sceneBody: SceneBody = {
      body: craft,
      radius: craft.radiusKm * KM,
      label,
      position: (out) => anchor.getWorldPosition(out),
      isShown: () => true,
      attach: (object) => anchor.add(object),
    };
    return { craft, anchor, centreAnchor, sceneBody };
  });

  fetch('spacecraft.json')
    .then((response) => response.json() as Promise<Record<string, Trajectory>>)
    .then((data) => {
      for (const { craft, centreAnchor } of sceneCraft) {
        trajectories.set(craft.name, data[craft.name]);
        drawPath(craft, data[craft.name], centreAnchor);
      }
    })
    .catch((error) => console.error('Spacecraft trajectories failed to load (run scripts/fetch-spacecraft.mjs)', error));

  let nowDays = 0;
  return {
    byName: new Map(sceneCraft.map(({ craft, sceneBody }) => [craft.name, sceneBody])),
    paths,

    moveTo(simMs) {
      nowDays = daysSinceJ2000(simMs);
      for (const { craft, anchor, centreAnchor } of sceneCraft) {
        const trajectory = trajectories.get(craft.name);
        if (trajectory) {
          positionAt(trajectory, nowDays, anchor.position);
          drawnPosition(trajectory.centre, nowDays, centreAnchor.position);
        }
      }
    },

    updateLabels(enabled) {
      for (const { craft, sceneBody } of sceneCraft) {
        const trajectory = trajectories.get(craft.name);
        const flying = trajectory !== undefined && nowDays >= firstDay(trajectory.samples) && nowDays <= lastDay(trajectory.samples);
        sceneBody.label.visible = enabled && flying;
      }
    },
  };
}
