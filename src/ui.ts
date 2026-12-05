import * as THREE from 'three';
import GUI, { type Controller } from 'lil-gui';
import { PLANETS, MOONS, ASTEROIDS } from './data/bodies';
import { SPACECRAFT } from './data/spacecraft';
import { HISTORIC_EVENTS, UPCOMING_EVENTS } from './events';

const SPEEDS: Record<string, number> = {
  Paused: 0,
  'Real time': 1,
  '1 hour / s': 3600,
  '1 day / s': 86400,
  '1 week / s': 604800,
  '1 month / s': 2629800,
  '1 year / s': 31557600,
  'Backwards: 1 day / s': -86400,
  'Backwards: 1 month / s': -2629800,
  'Backwards: 1 year / s': -31557600,
};
const TRAILS: Record<string, number> = { Off: 0, '1 year': 1, '3 years': 3, '10 years': 10 };
const UPS: Record<string, Up> = {
  'Planets level (ecliptic)': 'ecliptic',
  'Milky Way level (galactic)': 'galactic',
  'Nothing (rotate freely)': 'free',
};

/** Which plane the view keeps level; free keeps none, so the view can turn over the poles. */
export type Up = 'ecliptic' | 'galactic' | 'free';

export interface Settings {
  focus: string;
  date: string; // typed into "Go to date", e.g. "1979-03-05 12:00"
  speed: number; // simulated seconds per real second, negative to run backwards
  realistic: boolean; // false = overview (orbits, labels, every asteroid as a dot)
  stars: boolean;
  milkyWay: boolean;
  milkyWayGain: number;
  trailYears: number;
  up: Up;
  orbits: boolean;
  labels: boolean;
  asteroids: boolean;
  spacecraft: boolean;
}

/** Objects whose visibility a checkbox controls. */
export interface Toggles {
  stars: THREE.Object3D;
  milkyWay: THREE.Object3D;
  orbits: THREE.Object3D[];
  asteroids: THREE.Object3D;
  spacecraft: THREE.Object3D;
}

export interface Actions {
  focus(name: string): void;
  jumpToToday(): void;
  /** Move the clock to a moment (UTC ms). */
  goToDate(utcMs: number): void;
  /** Jump to a named event (see events.ts) and look at it; returns the speed to run at there. */
  goToEvent(name: string): number;
  overview(): void;
  trailChanged(years: number): void;
  upChanged(up: Up): void;
}

export interface UI {
  settings: Settings;
  /** Show `name` as the focused body in the dropdown. */
  showFocus(name: string): void;
}

// Dropdown grouped as Sun, each planet followed by its (indented) moons, then asteroids and spacecraft.
const focusEntries: { display: string; name: string }[] = [
  { display: 'Sun', name: 'Sun' },
  ...PLANETS.flatMap((planet) => [
    { display: planet.name, name: planet.name },
    ...MOONS.filter((moon) => moon.parent === planet.name).map((moon) => ({ display: `  ${moon.name}`, name: moon.name })),
  ]),
  ...ASTEROIDS.map((asteroid) => ({ display: `${asteroid.name} (asteroid)`, name: asteroid.name })),
  ...SPACECRAFT.map((craft) => ({ display: `${craft.name} (spacecraft)`, name: craft.name })),
];
const nameOf = (display: string): string => focusEntries.find((entry) => entry.display === display)!.name;
const displayOf = (name: string): string => focusEntries.find((entry) => entry.name === name)!.display;

function defaultSettings(): Settings {
  return {
    focus: 'Sun',
    date: '',
    speed: SPEEDS['1 day / s'],
    realistic: false,
    stars: false, // the photo panorama already has its stars; the catalogue would double them
    milkyWay: true,
    milkyWayGain: 0.7,
    trailYears: 0,
    up: 'ecliptic',
    orbits: true,
    labels: true,
    asteroids: true,
    spacecraft: true,
  };
}

function setVisible(objects: THREE.Object3D | THREE.Object3D[], visible: boolean): void {
  for (const object of [objects].flat()) {
    object.visible = visible;
  }
}

/** A checkbox handler that shows or hides `objects`. */
const togglesVisibilityOf = (objects: THREE.Object3D | THREE.Object3D[]) => (visible: boolean) => setVisible(objects, visible);

/** "1979-03-05" or "1979-03-05 12:00" (UTC) as ms since 1970; undefined if it isn't a date. */
export function parseUtc(typed: string): number | undefined {
  const trimmed = typed.trim();
  if (!/^-?\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(trimmed)) {
    return undefined;
  }
  const utcMs = Date.parse(`${trimmed.replace(' ', 'T')}${trimmed.includes(' ') ? '' : 'T00:00'}Z`);
  return Number.isNaN(utcMs) ? undefined : utcMs;
}

// From fastest backwards to fastest forwards, for stepping with the arrow keys.
const SPEED_LADDER = Object.values(SPEEDS).sort((slower, faster) => slower - faster);

/** One step up (+1) or down (−1) the ladder from `speed`, stopping at either end. */
function nextSpeed(speed: number, step: number): number {
  const index = SPEED_LADDER.indexOf(speed);
  return SPEED_LADDER[THREE.MathUtils.clamp(index + step, 0, SPEED_LADDER.length - 1)];
}

const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

// Space pauses, and resumes at the last non-zero speed; the arrows step faster (→) or slower, into reverse (←).
function controlTimeWithKeys(settings: Settings, speedCtrl: Controller): void {
  let resumeSpeed = settings.speed;
  speedCtrl.onChange((speed: number) => {
    if (speed) {
      resumeSpeed = speed;
    }
  });

  window.addEventListener('keydown', (event) => {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    if (typing) {
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      speedCtrl.setValue(settings.speed ? 0 : resumeSpeed);
    } else if (event.code in ARROW_STEPS) {
      event.preventDefault();
      speedCtrl.setValue(nextSpeed(settings.speed, ARROW_STEPS[event.code]));
    }
  });
}

/** Event buttons; most pause time there, or the moment is gone before the camera arrives. */
function addEventButtons(folder: GUI, names: string[], speedCtrl: Controller, actions: Actions): void {
  for (const name of names) {
    const goToEvent = (): void => {
      speedCtrl.setValue(actions.goToEvent(name));
    };
    folder.add({ goToEvent }, 'goToEvent').name(name);
  }
}

/** When things are: speed, dates and events. */
function addTimeControls(gui: GUI, settings: Settings, actions: Actions): void {
  const speedCtrl = gui.add(settings, 'speed', SPEEDS).name('Time speed');
  controlTimeWithKeys(settings, speedCtrl);

  gui.add(actions, 'jumpToToday').name('Jump to today');
  const dateCtrl = gui.add(settings, 'date').name('Go to date (UTC)');
  dateCtrl.onFinishChange((typed: string) => {
    const utcMs = parseUtc(typed);
    if (utcMs !== undefined) {
      actions.goToDate(utcMs);
    }
    dateCtrl.setValue('');
  });

  addEventButtons(gui.addFolder('Coming up'), Object.keys(UPCOMING_EVENTS), speedCtrl, actions);
  addEventButtons(gui.addFolder('History'), Object.keys(HISTORIC_EVENTS), speedCtrl, actions);
}

export function createUI(toggles: Toggles, actions: Actions): UI {
  const settings = defaultSettings();
  const panels = document.createElement('div');
  panels.className = 'panels';
  document.body.appendChild(panels);
  const gui = new GUI({ title: 'View', container: panels });
  addTimeControls(new GUI({ title: 'Time', container: panels }), settings, actions);

  const focusChoices = focusEntries.map((entry) => entry.display);
  const focusCtrl = gui
    .add(settings, 'focus', focusChoices)
    .name('Find / focus')
    .onChange((display: string) => actions.focus(nameOf(display)));
  const modeCtrl = gui.add({ toggle: () => setRealistic(!settings.realistic) }, 'toggle');

  gui.add(settings, 'stars').name('Stars').onChange(togglesVisibilityOf(toggles.stars));
  gui.add(settings, 'milkyWay').name('Milky Way').onChange(togglesVisibilityOf(toggles.milkyWay));
  gui.add(settings, 'milkyWayGain', 0.1, 3, 0.05).name('Milky Way brightness');
  gui.add(settings, 'trailYears', TRAILS).name('Galactic trail').onChange(actions.trailChanged);
  gui.add(settings, 'up', UPS).name('Keep level').onChange(actions.upChanged);

  const orbitsCtrl = gui.add(settings, 'orbits').name('Show orbits').onChange(togglesVisibilityOf(toggles.orbits));
  const labelsCtrl = gui.add(settings, 'labels').name('Show labels');
  gui.add(settings, 'asteroids').name('Show asteroids').onChange(togglesVisibilityOf(toggles.asteroids));
  gui.add(settings, 'spacecraft').name('Show spacecraft').onChange(togglesVisibilityOf(toggles.spacecraft));
  gui.add(actions, 'overview').name('Overview');

  // One click between a readable map (orbits, labels) and what the eye would really see.
  function setRealistic(realistic: boolean): void {
    settings.realistic = realistic;
    orbitsCtrl.setValue(!realistic);
    labelsCtrl.setValue(!realistic);
    modeCtrl.name(realistic ? 'Switch to overview' : 'Switch to realistic view');
  }

  setRealistic(false);
  setVisible(toggles.stars, settings.stars);

  return {
    settings,
    showFocus(name) {
      settings.focus = displayOf(name);
      focusCtrl.updateDisplay();
    },
  };
}
