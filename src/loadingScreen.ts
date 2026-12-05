import * as THREE from 'three';

/** Fill the loading screen's bar as textures and catalogues arrive, and fade it out once everything is in. */
export function showLoadingProgress(): void {
  const screen = document.getElementById('loading')!;
  const bar = document.getElementById('loading-bar')!;

  THREE.DefaultLoadingManager.onProgress = (_file, loaded, total) => {
    bar.style.width = `${(100 * loaded) / total}%`;
  };
  THREE.DefaultLoadingManager.onLoad = () => {
    bar.style.width = '100%';
    screen.classList.add('done');
    screen.addEventListener('transitionend', () => screen.remove(), { once: true });
  };
}
