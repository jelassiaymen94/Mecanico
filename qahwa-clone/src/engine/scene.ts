import * as THREE from 'three';
import type { CafeWorld, Wall } from '../world/types';
import { buildFurniture, hash01, MATS } from './furniture';
import type { Kit } from './kit';
import { oakTexture, sandTileTexture, terracottaTexture, zelligeTexture } from './textures';

export interface SceneParts {
  doorLeaves: Map<string, THREE.Object3D[]>;
  water: THREE.Object3D[];
}

const WALL_T = 0.2;
const LOW_WALL_H = 0.9;
const WINDOW = { sill: 0.95, top: 2.75 };

/** Floors, walls, street dressing and all furniture for the café. */
/** Size in metres covered by one repeat of a floor texture. */
const FLOOR_TILE = 2;

export function buildCafeScene(scene: THREE.Scene, world: CafeWorld, kit: Kit, billboard: THREE.Object3D | null): SceneParts {
  const def = world.def;
  const parts: SceneParts = { doorLeaves: new Map(), water: [] };

  // ---- Outdoor ground, pavement and street --------------------------------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 120), new THREE.MeshStandardMaterial({ color: 0xd9cdb6, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(def.width / 2, -0.02, def.depth / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const street = new THREE.Mesh(new THREE.PlaneGeometry(160, 9), new THREE.MeshStandardMaterial({ color: 0x8c7f72, roughness: 1 }));
  street.rotation.x = -Math.PI / 2;
  street.position.set(def.width / 2, -0.01, def.depth + 8.5);
  street.receiveShadow = true;
  scene.add(street);
  // Crosswalk stripes in front of the entrance.
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 7), stripeMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(16 + i * 1.2, -0.005, def.depth + 8.5);
    s.receiveShadow = true;
    scene.add(s);
  }

  const place = (name: string, x: number, z: number, ry = 0, s = 1) => {
    const o = kit.instance(name);
    if (!o) return;
    o.position.set(x, 0, z);
    o.rotation.y = ry;
    o.scale.setScalar(s);
    scene.add(o);
  };
  // Street dressing along the pavement.
  for (let x = 2; x < def.width + 6; x += 6.5) {
    place('street_lamp', x, def.depth + 2.6, 0);
    place(hash01('t' + x) > 0.5 ? 'date_palm' : 'orange_tree', x + 3.2, def.depth + 3.2, hash01('r' + x) * 6);
  }
  place('bench', 10, def.depth + 1.4, 0);
  place('bicycle', 13.2, def.depth + 1.2, 0.3);
  place('date_palm', -3, def.depth + 2, 1);
  place('date_palm', def.width + 3, 4, 2);
  place('orange_tree', def.width + 3, 12, 0);
  if (billboard) {
    billboard.position.set(3.4, 0, def.depth + 2.8);
    billboard.rotation.y = 0.35;
    scene.add(billboard);
  }
  // Houses behind the back wall (as in the original's street skyline).
  const houses = [
    { model: 'house_white', w: 7 },
    { model: 'house_ochre', w: 6 },
    { model: 'house_rose', w: 8 },
    { model: 'house_ochre', w: 6 },
    { model: 'house_white', w: 7 },
  ];
  let hx = 2;
  for (const h of houses) {
    place(h.model, hx + h.w / 2, -3.6, 0);
    hx += h.w + 1.2;
  }

  // ---- Floors -------------------------------------------------------------
  const floorTex = { oak: oakTexture(), 'sand-tile': sandTileTexture(), terracotta: terracottaTexture() } as const;
  for (const z of def.zones) {
    const tex = floorTex[z.floor].clone();
    tex.needsUpdate = true;
    // Every floor texture covers 2 m x 2 m, as in the original.
    tex.repeat.set(z.rect.w / FLOOR_TILE, z.rect.d / FLOOR_TILE);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z.rect.w, z.rect.d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(z.rect.x + z.rect.w / 2, 0, z.rect.z + z.rect.d / 2);
    m.receiveShadow = true;
    scene.add(m);
    if (z.border) {
      // Light tiled border that frames the café floor.
      const b = 0.35;
      const bm = new THREE.MeshStandardMaterial({ color: 0xe7d6b8, roughness: 0.9 });
      const strips: [number, number, number, number][] = [
        [z.rect.x + z.rect.w / 2, z.rect.z + b / 2, z.rect.w, b],
        [z.rect.x + z.rect.w / 2, z.rect.z + z.rect.d - b / 2, z.rect.w, b],
      ];
      for (const [x, zz, w, d] of strips) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), bm);
        s.rotation.x = -Math.PI / 2;
        s.position.set(x, 0.004, zz);
        s.receiveShadow = true;
        scene.add(s);
      }
    }
  }
  // Raised pavement slab under the café so the floor reads as a building.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.4, 0.12, def.depth + 0.4), new THREE.MeshStandardMaterial({ color: 0xcfc1a6, roughness: 1 }));
  slab.position.set(def.width / 2, -0.065, def.depth / 2);
  slab.receiveShadow = true;
  scene.add(slab);

  // ---- Walls ----------------------------------------------------------------
  const zellige = zelligeTexture();
  for (const w of def.walls) {
    const before = scene.children.length;
    buildWall(scene, w, def.wallHeight, zellige);
    // Tag full-height wall parts with their (horizontal) normal so the engine can fade
    // the ones that come between a rotated camera and the room.
    if (w.style === 'full') {
      const len = Math.hypot(w.to.x - w.from.x, w.to.z - w.from.z) || 1;
      const normal = { x: -(w.to.z - w.from.z) / len, z: (w.to.x - w.from.x) / len };
      for (const o of scene.children.slice(before)) o.userData.wallNormal = normal;
    }
  }

  // ---- Furniture --------------------------------------------------------------
  for (const item of def.furniture) {
    const built = buildFurniture(item, kit);
    built.group.position.set(item.x, 0, item.z);
    built.group.rotation.y = ((item.rotation ?? 0) * Math.PI) / 2;
    scene.add(built.group);
    if (built.doorLeaves) parts.doorLeaves.set(item.id, built.doorLeaves);
    if (built.water) parts.water.push(built.water);
  }
  return parts;
}

function buildWall(scene: THREE.Scene, wall: Wall, height: number, zellige: THREE.Texture) {
  const dx = wall.to.x - wall.from.x;
  const dz = wall.to.z - wall.from.z;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  const full = wall.style === 'full';
  const h = full ? height : LOW_WALL_H;
  // Walls sit just outside the room: push along the outward normal.
  const nx = -uz;
  const nz = ux;
  const outward = wall.from.x === 0 && wall.to.x === 0 ? -1 : wall.from.z === 0 && wall.to.z === 0 ? 1 : 1;
  const offX = (nx * WALL_T * outward) / 2 - (wall.from.z === 0 && wall.to.z === 0 ? 0 : 0);
  const offZ = (nz * WALL_T * outward) / 2;
  const sign = wall.from.z === 0 && wall.to.z === 0 ? -1 : wall.from.x === 0 && wall.to.x === 0 ? 1 : 1;

  const wallMat = full ? MATS.plaster : new THREE.MeshStandardMaterial({ color: 0xf1e8d8, roughness: 0.95 });
  const segment = (a: number, b: number, y0: number, y1: number, withZellige: boolean) => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    const mid = (a + b) / 2;
    const geo = new THREE.BoxGeometry(b - a, y1 - y0, WALL_T);
    const m = new THREE.Mesh(geo, wallMat);
    m.position.set(wall.from.x + ux * mid + offX * sign, (y0 + y1) / 2, wall.from.z + uz * mid + offZ * sign);
    m.rotation.y = -Math.atan2(uz, ux);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    if (withZellige && y0 === 0) {
      const tex = zellige.clone();
      tex.needsUpdate = true;
      tex.repeat.set((b - a) / 0.5, 2);
      const zh = Math.min(1.0, y1);
      const z = new THREE.Mesh(new THREE.PlaneGeometry(b - a, zh), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
      // Inner face of the wall: towards the room.
      const inX = sign * offX * -1;
      const inZ = sign * offZ * -1;
      z.position.set(wall.from.x + ux * mid + inX * 0.02, zh / 2, wall.from.z + uz * mid + inZ * 0.02);
      z.rotation.y = -Math.atan2(uz, ux) + (wall.from.x === 0 && wall.to.x === 0 ? Math.PI : 0);
      if (wall.from.z === 0 && wall.to.z === 0) z.rotation.y = 0;
      if (wall.from.x === 0 && wall.to.x === 0) z.rotation.y = Math.PI / 2;
      z.receiveShadow = true;
      scene.add(z);
    }
  };

  const openings = [...(wall.openings ?? [])].sort((a, b) => a.offset - b.offset);
  let cursor = 0;
  for (const o of openings) {
    const a = o.offset - o.width / 2;
    const b = o.offset + o.width / 2;
    segment(cursor, a, 0, h, full);
    if (o.kind === 'arched-window' && full) {
      segment(a, b, 0, WINDOW.sill, true);
      segment(a, b, WINDOW.top, h, false);
      // Glass pane + arch top.
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(o.width, WINDOW.top - WINDOW.sill),
        new THREE.MeshStandardMaterial({ color: 0xbfd8d2, roughness: 0.15, metalness: 0.2, emissive: 0x6f8f88, emissiveIntensity: 0.25 }),
      );
      const mid = o.offset;
      glass.position.set(wall.from.x + ux * mid, (WINDOW.sill + WINDOW.top) / 2, wall.from.z + uz * mid);
      glass.rotation.y = wall.from.x === 0 && wall.to.x === 0 ? Math.PI / 2 : 0;
      scene.add(glass);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(o.width / 2, 0.06, 6, 20, Math.PI), MATS.brass);
      arch.position.set(wall.from.x + ux * mid, WINDOW.top - o.width / 2 + 0.02, wall.from.z + uz * mid);
      arch.rotation.y = glass.rotation.y;
      scene.add(arch);
    }
    cursor = b;
  }
  segment(cursor, len, 0, h, full);
}
