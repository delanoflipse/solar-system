import type * as THREE from 'three';
import GUI, { type Controller } from 'lil-gui';
import { PLANETS, MOONS, ASTEROIDS } from './data/bodies';

const SPEEDS: Record<string, number> = {
  Paused: 0,
  'Real time': 1,
  '1 hour / s': 3600,
  '1 day / s': 86400,
  '1 week / s': 604800,
  '1 month / s': 2629800,
  '1 year / s': 31557600,
};
const TRAILS: Record<string, number> = { Off: 0, '1 year': 1, '3 years': 3, '10 years': 10 };

export interface Params {
  focus: string;
  speed: number; // simulated seconds per real second
  realistic: boolean; // false = overview (orbits, labels, every asteroid as a dot)
  stars: boolean;
  milkyWay: boolean;
  milkyWayGain: number;
  trailYears: number;
  orbits: boolean;
  labels: boolean;
  asteroids: boolean;
}

/** Objects whose visibility a checkbox controls. */
export interface Toggles {
  stars: THREE.Object3D;
  milkyWay: THREE.Object3D;
  orbits: THREE.Object3D[];
  asteroids: THREE.Object3D;
}

export interface Actions {
  focus(name: string): void;
  jumpToToday(): void;
  overview(): void;
  trailChanged(years: number): void;
}

export interface UI {
  params: Params;
  /** Show `name` as the focused body in the dropdown. */
  showFocus(name: string): void;
}

// Dropdown grouped as Sun, each planet followed by its (indented) moons, then asteroids.
const focusEntries: { display: string; name: string }[] = [
  { display: 'Sun', name: 'Sun' },
  ...PLANETS.flatMap((planet) => [
    { display: planet.name, name: planet.name },
    ...MOONS.filter((moon) => moon.parent === planet.name).map((moon) => ({ display: `  ${moon.name}`, name: moon.name })),
  ]),
  ...ASTEROIDS.map((asteroid) => ({ display: `${asteroid.name} (asteroid)`, name: asteroid.name })),
];
const nameOf = (display: string): string => focusEntries.find((entry) => entry.display === display)!.name;
const displayOf = (name: string): string => focusEntries.find((entry) => entry.name === name)!.display;

function defaultParams(): Params {
  return {
    focus: 'Sun',
    speed: SPEEDS['1 day / s'],
    realistic: false,
    stars: false, // the photo panorama already has its stars; the catalogue would double them
    milkyWay: true,
    milkyWayGain: 0.7,
    trailYears: 0,
    orbits: true,
    labels: true,
    asteroids: true,
  };
}

const show = (objects: THREE.Object3D | THREE.Object3D[]) => (visible: boolean) => {
  for (const object of [objects].flat()) {
    object.visible = visible;
  }
};

// Space pauses, and resumes at the last non-zero speed.
function pauseOnSpace(params: Params, speedCtrl: Controller): void {
  let resumeSpeed = params.speed;
  speedCtrl.onChange((speed: number) => {
    if (speed) {
      resumeSpeed = speed;
    }
  });

  window.addEventListener('keydown', (event) => {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    if (event.code !== 'Space' || typing) {
      return;
    }
    event.preventDefault();
    speedCtrl.setValue(params.speed ? 0 : resumeSpeed);
  });
}

export function createUI(toggles: Toggles, actions: Actions): UI {
  const params = defaultParams();
  const gui = new GUI({ title: 'Solar System' });

  const focusCtrl = gui
    .add(
      params,
      'focus',
      focusEntries.map((entry) => entry.display),
    )
    .name('Find / focus')
    .onChange((display: string) => actions.focus(nameOf(display)));
  const modeCtrl = gui.add({ toggle: () => setRealistic(!params.realistic) }, 'toggle');

  gui.add(params, 'stars').name('Stars').onChange(show(toggles.stars));
  gui.add(params, 'milkyWay').name('Milky Way').onChange(show(toggles.milkyWay));
  gui.add(params, 'milkyWayGain', 0.1, 3, 0.05).name('Milky Way brightness');

  pauseOnSpace(params, gui.add(params, 'speed', SPEEDS).name('Time speed'));
  gui.add(params, 'trailYears', TRAILS).name('Galactic trail').onChange(actions.trailChanged);

  const orbitsCtrl = gui.add(params, 'orbits').name('Show orbits').onChange(show(toggles.orbits));
  const labelsCtrl = gui.add(params, 'labels').name('Show labels');
  gui.add(params, 'asteroids').name('Show asteroids').onChange(show(toggles.asteroids));

  gui.add(actions, 'jumpToToday').name('Jump to today');
  gui.add(actions, 'overview').name('Overview');

  // One click between a readable map (orbits, labels) and what the eye would really see.
  function setRealistic(realistic: boolean): void {
    params.realistic = realistic;
    orbitsCtrl.setValue(!realistic);
    labelsCtrl.setValue(!realistic);
    modeCtrl.name(realistic ? 'Switch to overview' : 'Switch to realistic view');
  }

  setRealistic(false);
  show(toggles.stars)(params.stars);

  return {
    params,
    showFocus(name) {
      params.focus = displayOf(name);
      focusCtrl.updateDisplay();
    },
  };
}
