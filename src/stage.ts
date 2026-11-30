import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

/** The page's canvas, the label layer on top of it, and the camera looking at the scene. */
export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  /** The canvas and the label layer: both receive mouse input. */
  inputElements: HTMLElement[];
  render(): void;
}

const FAR_PLANE = 1e9; // far enough for 10-year galactic trails (~490 AU)

function createRenderer(): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  document.body.appendChild(renderer.domElement);
  return renderer;
}

function createLabelRenderer(): CSS2DRenderer {
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'labels';
  document.body.appendChild(labelRenderer.domElement);
  return labelRenderer;
}

function createControls(camera: THREE.Camera, canvas: HTMLElement): OrbitControls {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enableZoom = false; // the camera rig zooms smoothly instead
  return controls;
}

export function createStage(): Stage {
  const renderer = createRenderer();
  const labelRenderer = createLabelRenderer();
  const camera = new THREE.PerspectiveCamera(45, 1, 1e-3, FAR_PLANE);
  const scene = new THREE.Scene();

  function fitWindow(): void {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
  }
  fitWindow();
  window.addEventListener('resize', fitWindow);

  return {
    scene,
    camera,
    controls: createControls(camera, renderer.domElement),
    renderer,
    inputElements: [renderer.domElement, labelRenderer.domElement],

    render() {
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    },
  };
}
