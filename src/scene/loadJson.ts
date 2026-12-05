import * as THREE from 'three';

/** Fetch a JSON file from `public/`, counted by the loading screen along with the textures. */
export function loadJson<Json>(file: string): Promise<Json> {
  const manager = THREE.DefaultLoadingManager;
  manager.itemStart(file);
  return fetch(file)
    .then((response) => response.json() as Promise<Json>)
    .finally(() => manager.itemEnd(file));
}
