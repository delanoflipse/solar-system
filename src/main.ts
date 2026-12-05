import * as THREE from 'three';
import { DEG, KM } from './astro/constants';
import { GALACTIC_CENTRE } from './astro/galaxy';
import { ECLIPTIC_NORTH, GALACTIC_NORTH, equatorialToScene } from './astro/coordinates';
import { NEARBY_STARS } from './data/nearbyStars';
import { NAKED_EYE_LIMIT } from './astro/photometry';
import { SUN } from './data/bodies';
import { createStage } from './stage';
import { createView } from './view';
import { createClock } from './clock';
import { createTextureLoader } from './scene/textures';
import { createSolarSystem } from './scene/solarSystem';
import { createSky } from './scene/sky';
import { createSunGlare } from './scene/sunGlare';
import { createBelt } from './scene/belt';
import { createTrails } from './scene/trails';
import { createFloatingOrigin } from './scene/floatingOrigin';
import { createSpacecraft } from './scene/spacecraft';
import { createPointsOfLight } from './scene/pointsOfLight';
import { makeLabel } from './scene/labels';
import { SUNLIGHT_IRRADIANCE } from './scene/materials';
import { createCameraRig } from './cameraRig';
import { createEye } from './eye';
import { createUI, type Up } from './ui';
import { EVENTS } from './events';
import { createScaleHud } from './scaleHud';
import { showLoadingProgress } from './loadingScreen';
import './style.css';

const OVERVIEW_DISTANCE = 1.2e7; // ~80 AU
const SKY_GLARE_FLOOR = 0.2; // a faint hint of the Milky Way survives the Sun's glare
const MAX_FRAME_SECONDS = 0.1; // after a stall, don't jump the simulation ahead
const SPACECRAFT_VIEW_DISTANCE = 2000; // 2 million km: wide enough to see a planet swing past during a flyby

// --- The world --------------------------------------------------------------

showLoadingProgress(); // before anything starts loading

const stage = createStage();
const { scene, camera, controls } = stage;
camera.position.set(0, OVERVIEW_DISTANCE * 0.6, OVERVIEW_DISTANCE * 0.8);
scene.add(new THREE.AmbientLight(0xffffff, 0.04));
scene.add(new THREE.PointLight(0xffffff, SUNLIGHT_IRRADIANCE, 0, 0)); // the Sun

const texture = createTextureLoader(stage.renderer);
const sky = createSky(scene, texture('8k_stars_milky_way.jpg'));
const galacticCentre = makeLabel('Galactic centre (Sgr A*)', 'background:none;border:1px solid #f9a');
sky.addMarker(galacticCentre, GALACTIC_CENTRE);
const nearbyStars = NEARBY_STARS.map(({ name, raHours, decDeg, lightYears }) => {
  const label = makeLabel(`${name} · ${lightYears} light-years`, 'background:none;border:1px solid #9cf');
  sky.addMarker(label, equatorialToScene(raHours * 15 * DEG, decDeg * DEG, new THREE.Vector3()));
  return label;
});

const system = createSolarSystem(scene, texture, (name) => focusOn(name));
const belt = createBelt(system.asteroidLayer);
const trails = createTrails(scene, [system.sun, ...system.planets]);
const sunGlare = createSunGlare(scene, SUN.radiusKm * KM);
const pointsOfLight = createPointsOfLight(system.sunlit);
const origin = createFloatingOrigin();
origin.track(system.heliocentricOrbits);
const spacecraft = createSpacecraft(scene, origin, system.byName, (name) => focusOn(name));

const view = createView(camera);
const eye = createEye();
const clock = createClock();
const rig = createCameraRig(camera, controls, stage.inputElements);

// --- Controls ---------------------------------------------------------------

const ui = createUI(
  {
    stars: sky.stars,
    milkyWay: sky.milkyWay,
    orbits: [...system.orbitLines, spacecraft.paths],
    asteroids: system.asteroidLayer,
    spacecraft: spacecraft.layer,
  },
  {
    focus: focusOn,
    jumpToToday: () => clock.jumpToToday(),
    goToDate: (utcMs) => clock.jumpTo(utcMs),
    goToEvent,
    overview: () => focusOn('Sun', OVERVIEW_DISTANCE),
    trailChanged: pullBackToFitTrail,
    upChanged: keepLevel,
  },
);
const { settings } = ui;
const dateEl = document.getElementById('date')!;
const scaleHud = createScaleHud(document.getElementById('scale')!, system.byName.get('Earth')!, system.sun);

function focusOn(name: string, distance?: number, side?: THREE.Vector3): void {
  const craft = spacecraft.byName.get(name);
  rig.flyTo(craft ?? system.byName.get(name)!, distance ?? (craft ? SPACECRAFT_VIEW_DISTANCE : undefined), side);
  ui.showFocus(name);
}

/** Jump to the event and look at it; returns the speed to run at there. */
function goToEvent(name: string): number {
  const event = EVENTS[name](clock.nowMs);
  if (!event) {
    return 0;
  }

  clock.jumpTo(event.atMs);
  system.moveTo(clock.nowMs);
  const sunSide = event.fromSun ? system.byName.get(event.focus)!.position(new THREE.Vector3()).negate().normalize() : undefined;
  focusOn(event.focus, undefined, sunSide);
  return event.speed ?? 0;
}

function keepLevel(up: Up): void {
  if (up === 'free') {
    rig.rotateFreely();
  } else {
    rig.levelTo(up === 'galactic' ? GALACTIC_NORTH : ECLIPTIC_NORTH);
  }
}

function pullBackToFitTrail(years: number): void {
  if (years && rig.focused === system.sun) {
    focusOn('Sun', OVERVIEW_DISTANCE * (1 + years));
  }
}

// --- Each frame -------------------------------------------------------------

function moveEverything(dt: number): void {
  clock.advance(dt, settings.speed);
  system.moveTo(clock.nowMs);
  belt.moveTo(clock.nowMs);
  spacecraft.moveTo(clock.nowMs);

  rig.update(dt);
  controls.update();

  origin.follow(camera.position, camera.position.distanceTo(controls.target));
  trails.draw(clock.nowMs, settings.trailYears, origin.position);
}

/** Overview keeps the sky as a dark-adapted eye sees it; realistic lets the Sun's glare wash it out. */
function milkyWayBrightness(): number {
  const glare = settings.realistic ? Math.max(eye.darkAdaptation, SKY_GLARE_FLOOR) : 1;
  return glare * settings.milkyWayGain;
}

/** Light as the eye perceives it. */
function updateLight(dt: number): void {
  const sunVisible = system.sunVisibleFrom(camera.position);
  sunGlare.updateFor(camera, sunVisible);
  eye.adaptTo(view, system.sunlit, sunVisible, dt);
  system.viewFrom(camera);

  sky.setMilkyWayBrightness(milkyWayBrightness());
  sky.setFaintestStar(settings.realistic ? eye.faintestMagnitude : NAKED_EYE_LIMIT);
  belt.setFaintestVisible(eye.faintestMagnitude);
  belt.setShowAll(!settings.realistic);
  pointsOfLight.updateBrightness(view, eye.faintestMagnitude);
}

function updateOverlays(): void {
  system.updateLabels(view, settings.labels);
  spacecraft.updateLabels(view, settings.labels, rig.focused);
  galacticCentre.visible = settings.labels && settings.milkyWay;
  for (const star of nearbyStars) {
    star.visible = settings.labels && settings.stars;
  }
  dateEl.textContent = clock.toUtcString();
  scaleHud.describe(rig.focused, camera.position);
}

const timer = new THREE.Timer();

function animate(time: number): void {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), MAX_FRAME_SECONDS);

  moveEverything(dt);
  updateLight(dt);
  updateOverlays();

  sky.centreOn(camera.position);
  stage.render();
}

// --- Start ------------------------------------------------------------------

system.moveTo(clock.nowMs);
rig.follow(system.sun);
stage.renderer.setAnimationLoop(animate);
