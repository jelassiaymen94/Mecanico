import * as THREE from 'three';
import { footprint } from '../world/build';
import { DIMS as D } from '../world/dims';
import type { Placement } from '../world/types';
import type { Kit } from './kit';
import { rugTexture } from './textures';

const mat = (color: number, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export const MATS = {
  walnut: mat(0x5a3a24, 0.6),
  honey: mat(0xb8834a, 0.6),
  plaster: mat(0xf1e8d8, 0.95),
  green: mat(0x2f5c4f, 0.7),
  terracotta: mat(0xb45f3c, 0.85),
  brass: mat(0xc49a52, 0.35, { metalness: 0.6 }),
  iron: mat(0x2a2a2a, 0.5, { metalness: 0.4 }),
  felt: mat(0x2f6b4f, 0.9),
  whiteboard: mat(0xfafafa, 0.3),
  arcadeBody: mat(0x161616, 0.45, { metalness: 0.1 }),
  arcadeRed: mat(0xc4231f, 0.45),
  screen: new THREE.MeshBasicMaterial({ color: 0x3b3fbf }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffd79a }),
  soil: mat(0x4a3424, 1),
  shrub: mat(0x3d6b3a, 0.9),
  board: mat(0xefe2cc, 0.9),
  checker: mat(0x1f1f1f, 0.6),
};

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = h / 2, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function cyl(rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = h / 2, z = 0, seg = 20): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Deterministic 0..1 hash from an id, for small per-item variations. */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** Gap kept between each leaf and the jamb / the other leaf so nothing z-fights or clips. */
const LEAF_HINGE_INSET = 0.01;
const LEAF_TOP_GAP = 0.025;
const LEAF_CENTRE_GAP = 0.006;

/**
 * Two arched door leaves that fill the arch-gate opening, hinged on the inner faces of the
 * pillars. Each pivot's `userData.side` is -1 (left) or +1 (right); rotating a pivot by
 * `side * angle` with a positive angle swings the leaf towards local +Z.
 */
function archDoorLeaves(g: THREE.Group): THREE.Object3D[] {
  const { opening, h, door } = D.archGate;
  const half = opening / 2;
  const springLine = h - half - 0.1; // where the arch curve starts
  const radius = half - LEAF_TOP_GAP;
  const hingeX = half - LEAF_HINGE_INSET;
  const topAt = (u: number) => springLine + Math.sqrt(Math.max(0, radius * radius - u * u));

  const leaves: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    // Leaf outline in pivot space; u is the distance from the gate centre line.
    const toward = -side;
    const xAt = (u: number) => toward * (hingeX - u);
    const shape = new THREE.Shape();
    shape.moveTo(xAt(radius), 0);
    shape.lineTo(xAt(LEAF_CENTRE_GAP), 0);
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const u = LEAF_CENTRE_GAP + ((radius - LEAF_CENTRE_GAP) * i) / steps;
      shape.lineTo(xAt(u), topAt(u));
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: door.thickness, bevelEnabled: false, curveSegments: 1 });
    geo.translate(0, 0, -door.thickness / 2);
    const leaf = new THREE.Mesh(geo, MATS.walnut);
    leaf.castShadow = leaf.receiveShadow = true;

    const pivot = new THREE.Group();
    pivot.position.set(side * hingeX, 0, 0);
    pivot.add(leaf);
    // Brass handle on both faces, near the meeting edge.
    for (const face of [-1, 1]) {
      const knob = cyl(0.036, 0.036, 0.012, MATS.brass, xAt(0.08), 1.05, face * (door.thickness / 2 + 0.006), 14);
      knob.rotation.x = Math.PI / 2;
      pivot.add(knob);
    }
    pivot.userData.side = side;
    g.add(pivot);
    leaves.push(pivot);
  }
  return leaves;
}

/** Arcade cabinet side profile as [z, y] points (front is +z), from the original. */
const ARCADE_PROFILE: [number, number][] = [
  [-0.39, 0],
  [0.39, 0],
  [0.39, 0.86],
  [0.47, 0.94],
  [0.47, 0.99],
  [0.2, 1.06],
  [0.2, 1.08],
  [0.02, 1.52],
  [0.14, 1.56],
  [0.14, 1.86],
  [-0.39, 1.86],
];

let arcadeShared: { side: THREE.ExtrudeGeometry; screen: THREE.Material; marquee: THREE.Material; buttons: THREE.Material[] } | null = null;

function arcadeAssets() {
  if (arcadeShared) return arcadeShared;
  const shape = new THREE.Shape();
  ARCADE_PROFILE.forEach(([z, y], i) => (i === 0 ? shape.moveTo(-z, y) : shape.lineTo(-z, y)));
  const side = new THREE.ExtrudeGeometry(shape, { depth: ARCADE_SIDE_T, bevelEnabled: false });
  const screen = new THREE.MeshBasicMaterial({ map: arcadeScreenTexture(), toneMapped: false });
  const marquee = new THREE.MeshBasicMaterial({ map: arcadeMarqueeTexture(), toneMapped: false });
  const buttons = [0xd8261f, 0x2463e0, 0xf3eee7].map((c) => mat(c, 0.3));
  arcadeShared = { side, screen, marquee, buttons };
  return arcadeShared;
}

const ARCADE_SIDE_T = 0.03;

/** Upright arcade cabinet: extruded side panels, tilted screen, marquee and a two-player control deck. */
function buildArcade(g: THREE.Group) {
  const { w, h, panel } = D.arcade;
  const A = arcadeAssets();
  const s = ARCADE_SIDE_T;
  const inner = w - s * 2;
  const add = (m: THREE.Mesh, rx = 0) => {
    m.rotation.x = rx;
    g.add(m);
    return m;
  };
  for (const x of [-w / 2, w / 2 - s]) {
    const side = new THREE.Mesh(A.side, MATS.arcadeBody);
    side.position.x = x;
    side.rotation.y = Math.PI / 2;
    side.castShadow = side.receiveShadow = true;
    g.add(side);
    const outer = x < 0 ? -w / 2 - 0.002 : w / 2 + 0.002;
    add(box(0.004, 0.07, 0.86, MATS.arcadeRed, outer, 0.42, 0), -0.5);
    add(box(0.004, 0.025, 0.86, MATS.arcadeRed, outer, 0.56, 0), -0.5);
  }
  g.add(
    box(inner, h, 0.02, MATS.arcadeBody, 0, h / 2, -0.38), // back
    box(inner, 0.86, 0.02, MATS.arcadeBody, 0, 0.43, 0.38), // lower front
    box(inner, 0.02, 0.53, MATS.arcadeBody, 0, h - 0.01, -0.125), // roof
    box(inner, 0.3, 0.04, MATS.arcadeBody, 0, 1.71, 0.12), // marquee housing
    box(inner, 0.02, 0.14, MATS.arcadeBody, 0, 1.55, 0.08), // marquee shelf
  );
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(inner, 0.26), A.marquee);
  marquee.position.set(0, 1.71, 0.141);
  g.add(marquee);

  // Screen bezel and glowing screen, leaning back along the profile.
  const tilt = -Math.atan2(0.18, 0.44);
  const len = Math.hypot(0.18, 0.44);
  add(box(inner, len, 0.02, MATS.arcadeBody, 0, 1.3, 0.1), tilt);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(inner - 0.07, len - 0.07), A.screen);
  screen.position.set(0, 1.3 + Math.sin(-tilt) * 0.012, 0.1 + Math.cos(tilt) * 0.012);
  screen.rotation.x = tilt;
  g.add(screen);

  // Control deck.
  const deck = Math.atan2(1.06 - 0.99, 0.47 - 0.2);
  add(box(inner, 0.025, 0.29, MATS.arcadeBody, 0, 1.015, 0.335), deck);
  g.add(box(inner + 0.01, 0.05, 0.012, MATS.arcadeRed, 0, panel - 0.015, 0.476));
  add(box(inner, Math.hypot(0.08, 0.08), 0.02, MATS.arcadeBody, 0, 0.9, 0.425), Math.PI / 4);
  // Coin door.
  g.add(box(0.2, 0.3, 0.015, MATS.iron, 0, 0.45, 0.392));
  for (const x of [-0.04, 0.04]) g.add(box(0.035, 0.07, 0.01, MATS.brass, x, 0.52, 0.4));
  g.add(box(0.05, 0.02, 0.01, MATS.arcadeRed, 0, 0.42, 0.4));
  // Joysticks and buttons for two players.
  const deckY = (z: number) => 1.06 - (z - 0.2) * Math.tan(deck) + 0.013;
  for (const side of [-1, 1]) {
    const x = side * 0.24;
    g.add(cyl(0.007, 0.007, 0.06, MATS.iron, x, deckY(0.36) + 0.03, 0.36, 6));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), A.buttons[0]);
    ball.position.set(x, deckY(0.36) + 0.065, 0.36);
    g.add(ball);
    for (let i = 0; i < 6; i++) {
      const bx = side * (0.07 + (i % 3) * 0.045);
      const bz = 0.3 + Math.floor(i / 3) * 0.05;
      add(cyl(0.015, 0.015, 0.012, A.buttons[(i + (side > 0 ? 1 : 0)) % 3], bx, deckY(bz), bz, 10), deck);
    }
  }
}

function arcadeScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#04050d');
  bg.addColorStop(0.65, '#0a0d24');
  bg.addColorStop(1, '#1a0b2e');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + hash01('star' + i) * 0.7})`;
    g.fillRect(hash01('sx' + i) * 512, hash01('sy' + i) * 320, 2, 2);
  }
  // Falling word "asteroids".
  g.font = 'bold 30px monospace';
  g.textAlign = 'center';
  const words = ['QAHWA', 'ATAY', 'NANA', 'SALAM', 'KHOBZ'];
  words.forEach((word, i) => {
    g.fillStyle = ['#ffcf4a', '#ff6ad5', '#7dff8a', '#ffffff', '#ff9a3c'][i];
    g.fillText(word, 70 + i * 95, 50 + ((i * 53) % 140));
  });
  // Laser and ship.
  g.strokeStyle = '#3ee6ff';
  g.shadowColor = '#3ee6ff';
  g.shadowBlur = 12;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(256, 260);
  g.lineTo(300, 105);
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = '#e8f6ff';
  g.beginPath();
  g.moveTo(256, 255);
  g.lineTo(276, 300);
  g.lineTo(256, 290);
  g.lineTo(236, 300);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 22px monospace';
  g.textAlign = 'left';
  g.fillText('1UP 004250', 16, 304);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function arcadeMarqueeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 185;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, 185);
  bg.addColorStop(0, '#e2392f');
  bg.addColorStop(1, '#a51b17');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 185);
  g.font = 'italic 900 64px "Arial Black", Impact, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = '#141518';
  g.strokeText('WORD BLASTER', 256, 96.5, 452);
  g.fillStyle = '#ffffff';
  g.fillText('WORD BLASTER', 256, 96.5, 452);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface BuiltFurniture {
  group: THREE.Group;
  /** Door leaves for arch gates, animated by the engine. */
  doorLeaves?: THREE.Object3D[];
  /** Water surface for the fountain shimmer. */
  water?: THREE.Object3D;
}

/** Build the visual for one placement in its local frame; the caller positions & rotates the group. */
export function buildFurniture(item: Placement, kit: Kit): BuiltFurniture {
  const g = new THREE.Group();
  g.name = item.id;
  const put = (name: string, x = 0, y = 0, z = 0, ry = 0): boolean => {
    const o = kit.instance(name);
    if (!o) return false;
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.add(o);
    return true;
  };
  const chairsFor = (kind: 'chair' | 'stool' = 'chair') => {
    for (const s of footprint(item.type, item.size).seats) {
      if (!put(kind, s.x, 0, s.z, s.facing)) g.add(box(0.42, 0.46, 0.42, MATS.honey, s.x, 0.23, s.z));
    }
  };
  const result: BuiltFurniture = { group: g };

  switch (item.type) {
    case 'desk-single':
      if (!put('desk')) g.add(box(D.desk.w, D.desk.h, D.desk.d, MATS.honey));
      if (hash01(item.id) > 0.4) put('desk_lamp', -0.4, D.desk.h, -0.15, 0.4);
      if (hash01(item.id + 'l') > 0.5) put('laptop', 0.1, D.desk.h, 0.05, Math.PI);
      chairsFor();
      break;
    case 'desk-pair':
      if (!put('desk_pair')) g.add(box(D.desk.w, D.desk.h, D.desk.d * 2, MATS.honey));
      chairsFor();
      break;
    case 'cafe-table-2':
    case 'cafe-table-4': {
      const two = item.type === 'cafe-table-2';
      if (!put(two ? 'cafe_table_2' : 'cafe_table_4')) g.add(cyl(two ? 0.4 : 0.52, 0.3, 0.74, MATS.plaster));
      put('teapot', 0, D.cafeTable2.h, 0, hash01(item.id) * 6);
      chairsFor();
      break;
    }
    case 'shared-table-6':
    case 'shared-table-4': {
      const six = item.type === 'shared-table-6';
      if (!put(six ? 'shared_table_6' : 'shared_table_4')) g.add(box(six ? 2.4 : 1.6, 0.75, 1, MATS.honey));
      chairsFor();
      break;
    }
    case 'sofa-lounge':
      if (!put('sofa', 0, 0, D.sofa.z)) g.add(box(D.sofa.w, 0.7, D.sofa.d, MATS.green, 0, 0.35, D.sofa.z));
      if (!put('coffee_table', 0, 0, D.coffeeTable.z)) g.add(box(1, 0.4, 0.55, MATS.walnut, 0, 0.2, D.coffeeTable.z));
      put('brass_tray', 0, D.coffeeTable.h, D.coffeeTable.z);
      break;
    case 'armchair':
      if (!put('armchair')) g.add(cyl(0.38, 0.38, 0.7, MATS.green));
      break;
    case 'majlis': {
      const m = D.majlis;
      if (!put('majlis')) g.add(box(m.w, 0.6, m.depth, MATS.terracotta, 0, 0.3, -m.d / 2 + m.depth / 2));
      if (!put('seniya', m.table.x, 0, m.table.z)) g.add(cyl(m.table.r, m.table.r, m.table.h, MATS.brass, m.table.x, m.table.h / 2, m.table.z));
      put('teapot', m.table.x, m.table.h, m.table.z);
      m.poufs.forEach((p, i) => {
        if (!put('pouf', p.x, 0, p.z, i * 0.7)) g.add(cyl(m.pouf.r, m.pouf.r, m.pouf.h, MATS.terracotta, p.x, m.pouf.h / 2, p.z));
      });
      break;
    }
    case 'counter':
      if (!put('counter')) g.add(box(D.counter.w, D.counter.h, D.counter.d, MATS.honey));
      for (const x of [-1.8, -0.3, 1.5]) put('tea_glass', x, D.counter.h, -0.15);
      put('teapot', 0.6, D.counter.h, -0.1);
      chairsFor('stool');
      break;
    case 'back-counter':
      if (!put('back_counter')) g.add(box(D.backCounter.w, D.backCounter.h, D.backCounter.d, MATS.walnut));
      break;
    case 'arch-gate': {
      if (!put('arch_gate')) {
        const { opening, pillar, h } = D.archGate;
        const off = opening / 2 + pillar / 2;
        g.add(box(pillar, h, pillar, MATS.plaster, -off), box(pillar, h, pillar, MATS.plaster, off), box(opening + pillar * 2, 0.35, pillar, MATS.plaster, 0, h - 0.175));
      }
      result.doorLeaves = archDoorLeaves(g);
      break;
    }
    case 'planter-box': {
      const s = item.size ?? { w: 2, d: 0.5 };
      g.add(box(s.w, D.planterHeight, s.d, MATS.terracotta));
      g.add(box(s.w - 0.08, 0.04, s.d - 0.08, MATS.soil, 0, D.planterHeight, 0));
      const long = Math.max(s.w, s.d);
      const n = Math.max(1, Math.round(long / 0.55));
      for (let i = 0; i < n; i++) {
        const t = -long / 2 + (i + 0.5) * (long / n);
        const [x, z] = s.w > s.d ? [t, 0] : [0, t];
        const o = kit.instance(i % 3 === 1 ? 'rosemary' : 'shrub');
        if (o) {
          o.position.set(x, D.planterHeight, z);
          o.rotation.y = hash01(item.id + i) * 6;
          g.add(o);
        } else {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), MATS.shrub);
          b.position.set(x, D.planterHeight + 0.16, z);
          b.castShadow = true;
          g.add(b);
        }
      }
      break;
    }
    case 'bookshelf':
      if (!put('bookshelf')) g.add(box(D.bookshelf.w, D.bookshelf.h, D.bookshelf.d, MATS.walnut));
      break;
    case 'plant-large': {
      const v = item.variant ?? 'palm';
      if (!put(`plant_${v}`, 0, 0, 0, hash01(item.id) * 6)) g.add(cyl(0.3, 0.22, 0.5, MATS.terracotta), cyl(0.05, 0.05, 1.6, MATS.shrub));
      break;
    }
    case 'plant-small':
      if (!put('plant_small', 0, 0, 0, hash01(item.id) * 6)) g.add(cyl(0.2, 0.15, 0.35, MATS.terracotta));
      break;
    case 'floor-lamp':
      if (!put('floor_lamp')) g.add(cyl(0.02, 0.02, 1.6, MATS.brass), cyl(0.18, 0.12, 0.25, MATS.glow, 0, 1.6));
      break;
    case 'rug': {
      const s = item.size ?? { w: 2, d: 1.5 };
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(s.w, s.d),
        new THREE.MeshStandardMaterial({ map: rugTexture(item.variant ?? 'sand', s.w, s.d), roughness: 1 }),
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.y = 0.012;
      rug.receiveShadow = true;
      g.add(rug);
      break;
    }
    case 'pendant-lamp': {
      const cord = cyl(0.006, 0.006, 3.4 - 2.45, MATS.iron, 0, 2.45 + (3.4 - 2.45) / 2);
      cord.castShadow = false;
      g.add(cord);
      if (!put('lantern', 0, 2.21, 0)) g.add(cyl(0.12, 0.16, 0.3, MATS.brass, 0, 2.3));
      g.traverse((m) => (m.castShadow = false));
      break;
    }
    case 'fountain':
      if (!put('fountain')) {
        g.add(cyl(D.fountain.r, D.fountain.r + 0.1, D.fountain.rimHeight, MATS.plaster));
        g.add(cyl(0.3, 0.4, 1.2, MATS.plaster));
      }
      g.traverse((m) => {
        if (m instanceof THREE.Mesh && (m.material as THREE.Material).name === 'water') result.water = m;
      });
      break;
    case 'whiteboard': {
      const w = D.whiteboard;
      g.add(box(w.w + 0.08, w.h + 0.08, 0.04, MATS.walnut, 0, w.bottom + w.h / 2, 0.02));
      g.add(box(w.w, w.h, 0.02, MATS.whiteboard, 0, w.bottom + w.h / 2, 0.05));
      break;
    }
    case 'pool-table': {
      const p = D.poolTable;
      g.add(box(p.w, 0.12, p.d, MATS.walnut, 0, p.h - 0.06));
      g.add(box(p.cloth.w, 0.02, p.cloth.d, MATS.felt, 0, p.h + 0.01));
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        g.add(box(0.14, p.h - 0.12, 0.14, MATS.walnut, (x * (p.w - 0.3)) / 2, (p.h - 0.12) / 2, (z * (p.d - 0.3)) / 2));
      const colors = [0xffffff, 0xf2c230, 0x2659b3, 0xc4231f, 0x6b2a8c, 0xe67e22, 0x1e8449, 0x111111];
      colors.forEach((c, i) => {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), mat(c, 0.2));
        ball.position.set(-0.6 + (i % 4) * 0.12 + (i > 3 ? 0.06 : 0), p.h + 0.05, (i > 3 ? 0.1 : 0) - 0.05);
        if (i === 0) ball.position.set(0.7, p.h + 0.05, 0);
        ball.castShadow = true;
        g.add(ball);
      });
      break;
    }
    case 'checkers-table':
    case 'chess-table':
    case 'quiz-table': {
      const t = D.checkersTable;
      g.add(box(t.w, 0.05, t.w, MATS.walnut, 0, t.h - 0.025), cyl(0.05, 0.08, t.h - 0.05, MATS.walnut));
      if (item.type !== 'quiz-table') {
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++)
            g.add(box(0.075, 0.006, 0.075, (i + j) % 2 ? MATS.checker : MATS.board, -0.2625 + i * 0.075, t.h + 0.003, -0.2625 + j * 0.075));
      } else g.add(box(0.5, 0.01, 0.35, MATS.board, 0, t.h + 0.005));
      chairsFor();
      break;
    }
    case 'card-table':
      g.add(cyl(D.cardTable.r, D.cardTable.r, 0.05, MATS.felt, 0, D.cardTable.h - 0.025), cyl(0.06, 0.2, D.cardTable.h - 0.05, MATS.walnut));
      chairsFor();
      break;
    case 'crossword-table': {
      const t = D.crosswordTable;
      g.add(box(t.w, 0.05, t.w, MATS.honey, 0, t.h - 0.025), cyl(0.06, 0.2, t.h - 0.05, MATS.walnut));
      g.add(box(0.5, 0.008, 0.5, MATS.board, 0, t.h + 0.004));
      chairsFor();
      break;
    }
    case 'arcade-cabinet':
      buildArcade(g);
      break;
    case 'ad-board':
      // The big billboard GLB is placed by the engine; this is just the small menu board.
      g.add(box(D.adBoard.w, 0.3, D.adBoard.d, MATS.walnut, 0, 0.15));
      g.add(box(0.66, 0.9, 0.04, MATS.green, 0, 0.75, 0));
      break;
  }
  return result;
}
