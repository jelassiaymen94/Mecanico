import * as THREE from 'three';
import type { MenuItemId } from '../data/catalog';

/**
 * Small procedural models for every menu item, ported from the original's `menu:<id>` builder:
 * a mint-tea glass, a coffee cup, a layered nousnous, tall juice / smoothie glasses and plated
 * pastries. Geometry and materials are shared between instances.
 *
 * `inHand` drops the saucer / plate and keeps a single pastry, which is what a person actually
 * lifts to their mouth. Every model has its origin at its base and stores its half height in
 * `userData.halfHeight` so the hand can grip it around the middle.
 */

/** Original scale factor: the models are authored slightly larger than life so they read on screen. */
const TABLE_SCALE = 1.8;
const HAND_SCALE = 1.5;

const mat = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...opts });

const M = {
  glass: mat(0xe8f1ef, { transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }),
  porcelain: mat(0xf7f3ea, { roughness: 0.35 }),
  rim: mat(0x2a6f7a),
  tea: mat(0xa8641c, { roughness: 0.2 }),
  mint: mat(0x4f8f3a),
  coffee: mat(0x2b1a10, { roughness: 0.25 }),
  milk: mat(0xd9b48a, { roughness: 0.3 }),
  orange: mat(0xf08a1c, { roughness: 0.3 }),
  avocado: mat(0x8fae4a, { roughness: 0.4 }),
  golden: mat(0xd9a35a, { roughness: 0.7 }),
  honey: mat(0xe7a72c, { roughness: 0.2 }),
  chebakia: mat(0x93451b, { roughness: 0.5 }),
  pastry: mat(0xf1dbb0, { roughness: 0.75 }),
};

const G = {
  teaGlass: new THREE.CylinderGeometry(0.028, 0.022, 0.085, 12),
  teaLiquid: new THREE.CylinderGeometry(0.025, 0.02, 0.06, 12),
  leaf: new THREE.SphereGeometry(0.012, 6, 4),
  cup: new THREE.CylinderGeometry(0.034, 0.028, 0.05, 14),
  coffeeTop: new THREE.CylinderGeometry(0.031, 0.031, 0.004, 14),
  saucer: new THREE.CylinderGeometry(0.06, 0.05, 0.008, 16),
  handle: new THREE.TorusGeometry(0.014, 0.004, 5, 10),
  glass: new THREE.CylinderGeometry(0.031, 0.026, 0.1, 12),
  tall: new THREE.CylinderGeometry(0.033, 0.027, 0.13, 12),
  layer: new THREE.CylinderGeometry(0.028, 0.025, 0.045, 12),
  tallLiquid: new THREE.CylinderGeometry(0.03, 0.025, 0.105, 12),
  plate: new THREE.CylinderGeometry(0.09, 0.075, 0.012, 20),
  plateRim: new THREE.TorusGeometry(0.083, 0.004, 4, 24),
  msemen: new THREE.CylinderGeometry(0.06, 0.06, 0.012, 4),
  ball: new THREE.SphereGeometry(0.02, 8, 6),
  horn: new THREE.TorusGeometry(0.026, 0.01, 6, 10, Math.PI),
};

function part(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  g.add(mesh);
  return mesh;
}

export function buildMenuModel(id: MenuItemId, { inHand = false } = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = `menu:${id}`;
  let height: number;
  switch (id) {
    case 'atay':
      part(g, G.teaLiquid, M.tea, 0, 0.032, 0);
      part(g, G.teaGlass, M.glass, 0, 0.0425, 0);
      part(g, G.leaf, M.mint, 0.008, 0.066, 0).scale.set(1.4, 0.5, 1);
      height = 0.085;
      break;
    case 'qahwa': {
      // In the hand the cup is held on its own, so it starts at y = 0 rather than on the saucer.
      const base = inHand ? -0.008 : 0;
      if (!inHand) part(g, G.saucer, M.porcelain, 0, 0.004, 0);
      part(g, G.cup, M.porcelain, 0, 0.033 + base, 0);
      part(g, G.coffeeTop, M.coffee, 0, 0.057 + base, 0);
      part(g, G.handle, M.porcelain, 0.038, 0.035 + base, 0);
      height = 0.058 + base;
      break;
    }
    case 'nousnous':
      part(g, G.layer, M.coffee, 0, 0.025, 0);
      part(g, G.layer, M.milk, 0, 0.068, 0).scale.y = 0.9;
      part(g, G.glass, M.glass, 0, 0.05, 0);
      height = 0.1;
      break;
    case 'orange':
    case 'avocado':
      part(g, G.tallLiquid, id === 'orange' ? M.orange : M.avocado, 0, 0.055, 0);
      part(g, G.tall, M.glass, 0, 0.065, 0);
      height = 0.13;
      break;
    default:
      height = inHand ? buildPastryPiece(g, id) : buildPlate(g, id);
  }
  const scale = inHand ? HAND_SCALE : TABLE_SCALE;
  g.scale.setScalar(scale);
  g.userData.halfHeight = (height * scale) / 2;
  return g;
}

/** A plate with the pastries on it, as served on the table. Returns the model height. */
function buildPlate(g: THREE.Group, id: MenuItemId): number {
  part(g, G.plate, M.porcelain, 0, 0.006, 0);
  part(g, G.plateRim, M.rim, 0, 0.012, 0).rotation.x = Math.PI / 2;
  if (id === 'msemen') {
    part(g, G.msemen, M.golden, 0, 0.018, 0).rotation.y = Math.PI / 4;
    part(g, G.msemen, M.golden, 0.01, 0.03, 0.008).rotation.y = Math.PI / 3;
    part(g, G.leaf, M.honey, 0.01, 0.038, 0.008).scale.set(2.2, 0.3, 2.2);
  } else if (id === 'chebakia') {
    for (const [x, z] of [
      [-0.03, 0],
      [0.02, 0.025],
      [0.025, -0.025],
      [0, 0],
    ])
      part(g, G.ball, M.chebakia, x, 0.028, z).scale.set(1, 0.7, 1);
  } else {
    for (const [x, z, r] of [
      [-0.03, 0.01, 0.4],
      [0.02, 0.03, 2.1],
      [0.025, -0.03, -1.2],
    ])
      part(g, G.horn, M.pastry, x, 0.022, z).rotation.set(Math.PI / 2, 0, r);
  }
  return 0.04;
}

/** A single piece held up towards the eater. Returns the model height. */
function buildPastryPiece(g: THREE.Group, id: MenuItemId): number {
  const piece = new THREE.Group();
  if (id === 'msemen') {
    // A folded square of msemen with a glaze of honey, tilted up to face the eater.
    part(piece, G.msemen, M.golden, 0, 0, 0).rotation.y = Math.PI / 4;
    part(piece, G.leaf, M.honey, 0, 0.007, 0).scale.set(2.6, 0.25, 2.6);
    piece.rotation.x = Math.PI / 2.4;
    piece.position.set(0, 0.045, 0.012);
    g.add(piece);
    return 0.09;
  }
  if (id === 'chebakia') {
    part(piece, G.ball, M.chebakia, 0, 0, 0).scale.set(1.25, 0.85, 1.25);
    piece.position.y = 0.018;
    g.add(piece);
    return 0.036;
  }
  // Gazelle horn: a crescent standing upright in the fingers.
  part(piece, G.horn, M.pastry, 0, 0, 0);
  piece.position.y = 0.012;
  g.add(piece);
  return 0.04;
}
