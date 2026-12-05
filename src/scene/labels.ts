import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

/** Screen-space label: a coloured dot (styled by `dotStyle`) followed by `text`, anchored at its left edge. */
export function makeLabel(text: string, dotStyle: string, onClick?: () => void): CSS2DObject {
  const el = document.createElement('div');
  el.className = 'label';
  el.innerHTML = `<span class="dot" style="${dotStyle}"></span>${text}`;
  if (onClick) {
    el.addEventListener('click', onClick);
  } else {
    el.classList.add('passive');
  }
  const label = new CSS2DObject(el);
  label.center.set(0, 0.5);
  return label;
}
