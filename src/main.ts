import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { KM } from './astro/constants';
import { GALACTIC_CENTRE } from './astro/galaxy';
import { NAKED_EYE_LIMIT } from './astro/photometry';
import { SUN } from './data/bodies';
import { createTextureLoader } from './scene/textures';
import { createSolarSystem } from './scene/solarSystem';
import { createSky, SKY_RADIUS } from './scene/sky';
import { createSunGlare } from './scene/sunGlare';
import { createBelt } from './scene/belt';
import { createTrails } from './scene/trails';
import { createPointsOfLight } from './scene/pointsOfLight';
import { makeLabel } from './scene/labels';
import { createCameraRig, pixelsPerRadian } from './cameraRig';
import { createEye } from './eye';
import { createUI } from './ui';
import './style.css';

const OVERVIEW_DIST = 1.2e7; // ~80 AU
const SKY_GLARE_FLOOR = 0.2; // a faint hint of the Milky Way survives the Sun's glare

// --- Renderers, camera ------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'labels';
document.body.appendChild(labelRenderer.domElement);

const camera = new THREE.PerspectiveCamera(45, 1, 1e-3, 1e9); // far enough for 10-year galactic trails (~490 AU)
camera.position.set(0, OVERVIEW_DIST * 0.6, OVERVIEW_DIST * 0.8);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enableZoom = false; // the camera rig zooms smoothly instead

function resize(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
}
resize();
window.addEventListener('resize', resize);

// --- Scene ------------------------------------------------------------------
const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 0.04));
scene.add(new THREE.PointLight(0xffffff, 2.5, 0, 0)); // the Sun

const texture = createTextureLoader(renderer);
const sky = createSky(texture('8k_stars_milky_way.jpg'));
const galCentre = makeLabel('Galactic centre (Sgr A*)', 'background:none;border:1px solid #f9a');
galCentre.position.copy(GALACTIC_CENTRE).multiplyScalar(SKY_RADIUS);
sky.group.add(galCentre);
scene.add(sky.group);

const system = createSolarSystem(scene, texture, (name) => focus(name));
const belt = createBelt();
system.asteroidGroup.add(belt.points);
const sunGlare = createSunGlare(SUN.radiusKm * KM);
scene.add(sunGlare.mesh);
const points = createPointsOfLight(system.lit);
const trails = createTrails(scene, [system.sun, ...system.planets]);
const eye = createEye();
const rig = createCameraRig(camera, controls, [renderer.domElement, labelRenderer.domElement]);

// --- UI ---------------------------------------------------------------------
let simMs = Date.now();
const ui = createUI(
  { stars: sky.stars, milkyWay: sky.milkyWay, orbits: system.orbitLines, asteroids: system.asteroidGroup },
  {
    focus,
    jumpToToday: () => (simMs = Date.now()),
    overview: () => focus('Sun', OVERVIEW_DIST),
    trailChanged: (years) => {
      // Pull back so the whole trail fits in view.
      if (years && rig.focused === system.sun) {
        focus('Sun', OVERVIEW_DIST * (1 + years));
      }
    },
  },
);
const { params } = ui;
const dateEl = document.getElementById('date')!;

function focus(name: string, dist?: number): void {
  rig.focus(system.byName.get(name)!, dist);
  ui.showFocus(name);
}

// --- Frame loop -------------------------------------------------------------
const timer = new THREE.Timer();

function advance(dt: number): void {
  simMs += dt * params.speed * 1000;
  system.update(simMs);
  trails.update(simMs, params.trailYears);
  rig.update(dt);
  controls.update();
}

// Light as the eye perceives it. Overview keeps the sky dark-adapted; realistic lets the Sun's glare wash it out.
function perceive(dt: number, pxPerRad: number): void {
  sunGlare.update(camera);
  eye.update(dt, camera, system.lit, pxPerRad);

  if (params.realistic) {
    sky.update(Math.max(eye.adapt, SKY_GLARE_FLOOR) * params.milkyWayGain, eye.limit);
  } else {
    sky.update(params.milkyWayGain, NAKED_EYE_LIMIT);
  }

  belt.update(simMs, eye.limit, !params.realistic);
  points.update(camera, pxPerRad, eye.limit);
}

function updateOverlays(pxPerRad: number): void {
  system.updateLabels(camera, pxPerRad, params.labels);
  galCentre.visible = params.labels && params.milkyWay;
  dateEl.textContent = new Date(simMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function render(): void {
  sky.group.position.copy(camera.position);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

function animate(time: number): void {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  const pxPerRad = pixelsPerRadian(camera);

  advance(dt);
  perceive(dt, pxPerRad);
  updateOverlays(pxPerRad);
  render();
}

system.update(simMs);
rig.follow(system.sun);
renderer.setAnimationLoop(animate);
