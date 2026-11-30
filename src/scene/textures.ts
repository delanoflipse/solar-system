import * as THREE from 'three';

/** Loads `public/textures/<file>`; colour maps are sRGB, data maps (normals, masks) linear. */
export type TextureLoader = (file: string, color?: boolean) => THREE.Texture;

export function createTextureLoader(renderer: THREE.WebGLRenderer): TextureLoader {
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  return (file, color = true) => {
    const tex = loader.load(`textures/${file}`);
    if (color) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.anisotropy = maxAniso;
    return tex;
  };
}
