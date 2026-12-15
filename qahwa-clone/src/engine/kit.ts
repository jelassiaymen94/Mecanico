import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const ASSETS = {
  kit: '/assets/qahwa-kit-CPnwDiaZ.glb',
  billboard: '/assets/billboard-d3ACUi2c.glb',
  personM: '/assets/person_m-zJM--74N.glb',
  personM2: '/assets/person_m2-Ce_fAua4.glb',
  personF: '/assets/person_f-IolUmimM.glb',
  qahwaji: '/assets/qahwaji-C5GMXLw7.glb',
};

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export function loadGltf(url: string): Promise<GLTF> {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url);
    cache.set(url, p);
  }
  return p;
}

/** Material slots that should not cast shadows (glow, water...). */
const NO_SHADOW = new Set(['lampGlow', 'screen', 'water', 'waterfall']);

/**
 * The kit GLB holds one top-level node per prop (`chair`, `fountain`, ...) plus a `_lo` LOD twin.
 * `instance(name)` returns a fresh clone positioned at the origin.
 */
export class Kit {
  private templates = new Map<string, THREE.Object3D>();

  constructor(gltf: GLTF) {
    for (const child of [...gltf.scene.children]) this.templates.set(child.name, child);
  }

  has(name: string) {
    return this.templates.has(name);
  }

  names() {
    return [...this.templates.keys()].filter((n) => !n.endsWith('_lo'));
  }

  instance(name: string, low = false): THREE.Object3D | null {
    const t = (low && this.templates.get(`${name}_lo`)) || this.templates.get(name);
    if (!t) return null;
    // Keep the authored node transform (the original bakes it into the geometry): kit meshes are
    // centred on their origin and lifted onto the floor by the node's Y translation. Callers
    // transform the wrapper group.
    const inner = t.clone(true);
    const o = new THREE.Group();
    o.name = name;
    o.add(inner);
    o.traverse((m) => {
      if (m instanceof THREE.Mesh) {
        const matName = Array.isArray(m.material) ? m.material[0]?.name : m.material?.name;
        m.castShadow = !NO_SHADOW.has(matName);
        m.receiveShadow = true;
      }
    });
    return o;
  }
}
