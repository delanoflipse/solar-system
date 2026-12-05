import * as THREE from 'three';
import { KM, daysSinceJ2000 } from '../astro/constants';
import { keplerPosition } from '../astro/kepler';
import { firstDay, interpolate, lastDay, type TrajectorySample } from '../astro/trajectory';
import { SPACECRAFT } from '../data/spacecraft';
import type { Body } from '../data/bodies';
import { makeLabel } from './labels';
import { loadJson } from './loadJson';
import { preciseLine, type FloatingOrigin, type PreciseLine } from './floatingOrigin';
import type { SceneBody } from './solarSystem';
import type { View } from '../view';

/** Dense samples relative to a planet around closest approach (or launch), plus where that planet really was. */
interface Flyby {
  body: string;
  closestDay: number;
  halfWidthDays: number;
  samples: TrajectorySample[];
  bodyFromSun: TrajectorySample[];
}

/** As written by scripts/fetch-spacecraft.mjs. */
interface Trajectory {
  centre: string;
  samples: TrajectorySample[];
  flybys: Flyby[];
}

/** A craft's path, drawn only as far as it has flown. */
interface Path {
  precise: PreciseLine; // vertices relative to the centre body
  days: number[];
  drawn: Float64Array; // the vertices as computed, so the one moved onto the craft can be put back
  movedVertex: number; // -1 when none is
}

export interface Spacecraft {
  byName: Map<string, SceneBody>;
  /** Every spacecraft's path, shown and hidden with the orbits. */
  paths: THREE.Group;
  /** Toggled by "Show spacecraft": the craft and their paths. */
  layer: THREE.Group;
  moveTo(simMs: number): void;
  /**
   * Labels show while a craft is flying (between launch and the end of its trajectory), except where one would sit on
   * its centre body's label, as JWST's does on Earth's from afar; the focused craft always keeps its label.
   */
  updateLabels(view: View, enabled: boolean, focused: SceneBody): void;
}

const PATH_OPACITY = 0.5;
const LABEL_MIN_SEPARATION_PX = 25; // closer than this to its centre body, the label would cover that body's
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
  const layer = new THREE.Group();
  const paths = new THREE.Group();
  layer.add(paths);
  scene.add(layer);
  const trajectories = new Map<string, Trajectory>();
  const scratch = new THREE.Vector3();

  /** Where the scene draws a body at a moment: the Sun stays at the origin, planets follow their elements. */
  function drawnPosition(name: string, days: number, out: THREE.Vector3): THREE.Vector3 {
    const body: Body = bodies.get(name)!.body;
    return body.elements ? keplerPosition(body.elements, body.rates!, days / DAYS_PER_CENTURY, out) : out.set(0, 0, 0);
  }

  // The planets drawn from approximate elements can be ~100,000 km from where they really were, so through a flyby
  // the craft moves onto the planet as drawn: fully at closest approach (or launch), not at all at the window's edges,
  // where it meets its Sun-centred path again. A craft kept relative to that body throughout (JWST) always is.
  function nearPlanet(trajectory: Trajectory, flyby: Flyby, days: number, out: THREE.Vector3): THREE.Vector3 {
    const fromClosest = Math.min(1, Math.abs(days - flyby.closestDay) / flyby.halfWidthDays);
    const onDrawnPlanet = flyby.body === trajectory.centre ? 1 : Math.cos((Math.PI / 2) * fromClosest) ** 2;
    const planet = interpolate(flyby.bodyFromSun, days, new THREE.Vector3()).lerp(drawnPosition(flyby.body, days, scratch), onDrawnPlanet);
    return interpolate(flyby.samples, days, out).add(planet);
  }

  const flybyAt = (trajectory: Trajectory, days: number): Flyby | undefined =>
    trajectory.flybys.find((flyby) => days >= firstDay(flyby.samples) && days <= lastDay(flyby.samples));

  function positionAt(trajectory: Trajectory, days: number, out: THREE.Vector3): THREE.Vector3 {
    const flyby = flybyAt(trajectory, days);
    if (flyby) {
      return nearPlanet(trajectory, flyby, days, out);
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
  function drawPath(craft: Body, trajectory: Trajectory, centreAnchor: THREE.Object3D): Path {
    const days = pathDays(trajectory);
    const vertices = new Float64Array(days.length * 3);
    const point = new THREE.Vector3();
    days.forEach((day, index) => {
      positionAt(trajectory, day, point)
        .sub(drawnPosition(trajectory.centre, day, scratch))
        .toArray(vertices, index * 3);
    });

    const material = new THREE.LineBasicMaterial({ color: craft.color, transparent: true, opacity: PATH_OPACITY, depthWrite: false });
    const precise = preciseLine(vertices, material, false);
    if (trajectory.centre === 'Sun') {
      origin.track([precise]);
      paths.add(precise.line);
    } else {
      centreAnchor.add(precise.line); // near its centre body: plain float vertices are precise enough
      paths.add(centreAnchor);
    }
    return { precise, days, drawn: vertices.slice(), movedVertex: -1 };
  }

  function setVertex({ precise: { line, worldPositions } }: Path, index: number, point: THREE.Vector3): void {
    point.toArray(worldPositions, index * 3);
    const attribute = line.geometry.attributes.position as THREE.BufferAttribute;
    attribute.setXYZ(index, point.x - line.position.x, point.y - line.position.y, point.z - line.position.z);
    attribute.needsUpdate = true;
  }

  /** Draw the path up to the craft, not where it will go. */
  function showPathUntil(path: Path, days: number, craftFromCentre: THREE.Vector3): void {
    if (path.movedVertex >= 0) {
      setVertex(path, path.movedVertex, scratch.fromArray(path.drawn, path.movedVertex * 3));
      path.movedVertex = -1;
    }

    const firstAhead = path.days.findIndex((day) => day > days);
    if (firstAhead === -1) {
      path.precise.line.geometry.setDrawRange(0, Infinity);
      return;
    }
    if (firstAhead > 0) {
      setVertex(path, firstAhead, craftFromCentre);
      path.movedVertex = firstAhead;
    }
    path.precise.line.geometry.setDrawRange(0, firstAhead > 0 ? firstAhead + 1 : 0);
  }

  const sceneCraft = SPACECRAFT.map((craft) => {
    const anchor = new THREE.Object3D();
    const centreAnchor = new THREE.Object3D();
    const label = makeLabel(craft.name, `background:${craft.color}`, () => onLabelClick(craft.name));
    anchor.add(label);
    layer.add(anchor);
    const sceneBody: SceneBody = {
      body: craft,
      radius: craft.radiusKm * KM,
      label,
      position: (out) => anchor.getWorldPosition(out),
      isShown: () => layer.visible,
      attach: (object) => anchor.add(object),
    };
    return { craft, anchor, centreAnchor, sceneBody, path: undefined as Path | undefined };
  });

  loadJson<Record<string, Trajectory>>('spacecraft.json')
    .then((data) => {
      for (const entry of sceneCraft) {
        trajectories.set(entry.craft.name, data[entry.craft.name]);
        entry.path = drawPath(entry.craft, data[entry.craft.name], entry.centreAnchor);
      }
    })
    .catch((error) => console.error('Spacecraft trajectories failed to load (run scripts/fetch-spacecraft.mjs)', error));

  let nowDays = 0;
  return {
    byName: new Map(sceneCraft.map(({ craft, sceneBody }) => [craft.name, sceneBody])),
    paths,
    layer,

    moveTo(simMs) {
      nowDays = daysSinceJ2000(simMs);
      const craftFromCentre = new THREE.Vector3();
      for (const { craft, anchor, centreAnchor, path } of sceneCraft) {
        const trajectory = trajectories.get(craft.name);
        if (trajectory && path) {
          positionAt(trajectory, nowDays, anchor.position);
          drawnPosition(trajectory.centre, nowDays, centreAnchor.position);
          showPathUntil(path, nowDays, craftFromCentre.subVectors(anchor.position, centreAnchor.position));
        }
      }
    },

    updateLabels(view, enabled, focused) {
      for (const { craft, sceneBody, anchor, centreAnchor } of sceneCraft) {
        const trajectory = trajectories.get(craft.name);
        const flying = trajectory !== undefined && nowDays >= firstDay(trajectory.samples) && nowDays <= lastDay(trajectory.samples);
        const separationPx = view.pixelsFor(anchor.position.distanceTo(centreAnchor.position), view.distanceTo(anchor.position));
        const clearOfCentre = sceneBody === focused || separationPx > LABEL_MIN_SEPARATION_PX;
        sceneBody.label.visible = enabled && layer.visible && flying && clearOfCentre; // CSS labels ignore their parents' visibility
      }
    },
  };
}
