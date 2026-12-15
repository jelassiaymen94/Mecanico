import { DIMS as D } from './dims';
import type { CafeDef, CafeWorld, Collider, Door, FurnitureType, Rotation, Seat, SeatKind, Vec2 } from './types';

const PI = Math.PI;

type LocalRect = { kind: 'rect'; x: number; z: number; w: number; d: number };
type LocalCircle = { kind: 'circle'; x: number; z: number; r: number };
type LocalCollider = LocalRect | LocalCircle;
interface LocalSeat {
  x: number;
  z: number;
  facing: number;
  exit: Vec2;
  kind: SeatKind;
  surface?: { reach: number; height: number };
}

const rect = (x: number, z: number, w: number, d: number): LocalRect => ({ kind: 'rect', x, z, w, d });
const circle = (x: number, z: number, r: number): LocalCircle => ({ kind: 'circle', x, z, r });
const surface = (reach: number, height: number) => ({ reach, height });

/** A seat facing `facing` (radians, 0 = +z). The exit point is `exitDist` behind the seat. */
function seat(
  x: number,
  z: number,
  facing: number,
  surf?: { reach: number; height: number },
  kind: SeatKind = 'chair',
  exitDist = 0.62,
): LocalSeat {
  const s: LocalSeat = { x, z, facing, exit: { x: x - Math.sin(facing) * exitDist, z: z - Math.cos(facing) * exitDist }, kind };
  if (surf) s.surface = surf;
  return s;
}

/** Rotate a local point by a quarter-turn count (matches the original engine). */
export function rotateQuarter(p: Vec2, r: Rotation): Vec2 {
  switch (r) {
    case 0:
      return { x: p.x, z: p.z };
    case 1:
      return { x: p.z, z: -p.x };
    case 2:
      return { x: -p.x, z: -p.z };
    case 3:
      return { x: -p.z, z: p.x };
  }
}

export function wrapAngle(a: number): number {
  let t = a % (PI * 2);
  if (t > PI) t -= PI * 2;
  if (t <= -PI) t += PI * 2;
  return t;
}

export function inRect(r: { x: number; z: number; w: number; d: number }, p: Vec2): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.z >= r.z && p.z <= r.z + r.d;
}

/** Local colliders and seats for one furniture type. */
export function footprint(type: FurnitureType, size?: { w: number; d: number }): { colliders: LocalCollider[]; seats: LocalSeat[] } {
  const cr = D.chairRadius;
  const withChairs = (base: LocalCollider[], seats: LocalSeat[]) => ({
    colliders: [...base, ...seats.map((s) => circle(s.x, s.z, cr))],
    seats,
  });
  switch (type) {
    case 'desk-single': {
      const s = seat(0, D.deskChairOffset, PI, surface(0.55, D.desk.h));
      return withChairs([rect(0, 0, D.desk.w, D.desk.d)], [s]);
    }
    case 'desk-pair': {
      const sf = surface(0.6, D.desk.h);
      return withChairs([rect(0, 0, D.desk.w, D.desk.d * 2)], [seat(0, -(D.desk.d + 0.4), 0, sf), seat(0, D.desk.d + 0.4, PI, sf)]);
    }
    case 'cafe-table-2': {
      const o = D.cafeTable2.chairOffset;
      const sf = surface(o - 0.3, D.cafeTable2.h);
      return withChairs([circle(0, 0, D.cafeTable2.r)], [seat(-o, 0, PI / 2, sf), seat(o, 0, -PI / 2, sf)]);
    }
    case 'cafe-table-4': {
      const o = D.cafeTable4.chairOffset;
      const sf = surface(o - 0.3, D.cafeTable4.h);
      return withChairs(
        [circle(0, 0, D.cafeTable4.r)],
        [seat(-o, 0, PI / 2, sf), seat(o, 0, -PI / 2, sf), seat(0, -o, 0, sf), seat(0, o, PI, sf)],
      );
    }
    case 'shared-table-6':
    case 'shared-table-4': {
      const t = type === 'shared-table-6' ? D.sharedTable6 : D.sharedTable4;
      const xs = type === 'shared-table-6' ? [-0.8, 0, 0.8] : [-0.4, 0.4];
      const o = D.sharedChairOffset;
      const sf = surface(o - 0.3, t.h);
      return withChairs([rect(0, 0, t.w, t.d)], xs.flatMap((x) => [seat(x, -o, 0, sf), seat(x, o, PI, sf)]));
    }
    case 'sofa-lounge': {
      const { sofa, coffeeTable } = D;
      const seats = [-0.6, 0, 0.6].map((x): LocalSeat => ({ x, z: sofa.z + 0.1, facing: 0, exit: { x, z: -0.1 }, kind: 'sofa' }));
      return { colliders: [rect(0, sofa.z, sofa.w, sofa.d), rect(0, coffeeTable.z, coffeeTable.w, coffeeTable.d)], seats };
    }
    case 'armchair':
      return { colliders: [circle(0, 0, D.armchair.r)], seats: [{ x: 0, z: 0, facing: 0, exit: { x: 0, z: 0.72 }, kind: 'armchair' }] };
    case 'counter': {
      const c = D.counter;
      const stools = [-2.4, -1.2, 0, 1.2, 2.4].map((x) => seat(x, c.d / 2 + 0.45, PI, surface(0.48, c.h), 'stool', 0.6));
      return { colliders: [rect(0, 0, c.w, c.d), ...stools.map((s) => circle(s.x, s.z, 0.2))], seats: stools };
    }
    case 'back-counter':
      return { colliders: [rect(0, 0, D.backCounter.w, D.backCounter.d)], seats: [] };
    case 'arch-gate': {
      const { opening, pillar } = D.archGate;
      const off = opening / 2 + pillar / 2;
      return { colliders: [rect(-off, 0, pillar, pillar), rect(off, 0, pillar, pillar)], seats: [] };
    }
    case 'planter-box': {
      const s = size ?? { w: 2, d: 0.5 };
      return { colliders: [rect(0, 0, s.w, s.d)], seats: [] };
    }
    case 'bookshelf':
      return { colliders: [rect(0, 0, size?.w ?? D.bookshelf.w, D.bookshelf.d)], seats: [] };
    case 'plant-large':
      return { colliders: [circle(0, 0, D.plantLarge.r)], seats: [] };
    case 'plant-small':
      return { colliders: [circle(0, 0, D.plantSmall.r)], seats: [] };
    case 'floor-lamp':
      return { colliders: [circle(0, 0, D.floorLamp.r)], seats: [] };
    case 'fountain': {
      const { r, collider } = D.fountain;
      const seats = Array.from({ length: 8 }, (_, i): LocalSeat => {
        const a = (i * PI) / 4;
        const s = Math.sin(a);
        const c = Math.cos(a);
        return { x: s * (r - 0.06), z: c * (r - 0.06), facing: a, exit: { x: s * (collider + 0.5), z: c * (collider + 0.5) }, kind: 'ledge' };
      });
      return { colliders: [circle(0, 0, collider)], seats };
    }
    case 'majlis': {
      const { w, d, depth, table, pouf, poufs } = D.majlis;
      const hw = w / 2;
      const hd = d / 2;
      const back = [-0.35, 0.35, 1.05].map((x): LocalSeat => ({
        x,
        z: -hd + depth / 2 + 0.1,
        facing: 0,
        exit: { x, z: -hd + depth + 0.34 },
        kind: 'sofa',
      }));
      const side = [0, 0.75].map((z): LocalSeat => ({
        x: -hw + depth / 2 + 0.1,
        z,
        facing: PI / 2,
        exit: { x: -hw + depth + 0.34, z },
        kind: 'sofa',
      }));
      const poufSeats = poufs.map((p): LocalSeat => {
        const dx = table.x - p.x;
        const dz = table.z - p.z;
        const len = Math.hypot(dx, dz);
        return { x: p.x, z: p.z, facing: Math.atan2(dx, dz), exit: { x: p.x - (dx / len) * 0.55, z: p.z - (dz / len) * 0.55 }, kind: 'pouf' };
      });
      return {
        colliders: [
          rect(0, -hd + depth / 2, w, depth),
          rect(-hw + depth / 2, depth / 2, depth, d - depth),
          circle(table.x, table.z, table.r),
          ...poufs.map((p) => circle(p.x, p.z, pouf.r)),
        ],
        seats: [...back, ...side, ...poufSeats],
      };
    }
    case 'whiteboard':
      return { colliders: [rect(0, 0.12, D.whiteboard.w, 0.24)], seats: [] };
    case 'pool-table':
      return { colliders: [rect(0, 0, D.poolTable.w, D.poolTable.d)], seats: [] };
    case 'checkers-table':
    case 'chess-table':
    case 'quiz-table': {
      const { w, h, chairOffset: o } = D.checkersTable;
      const sf = surface(o - 0.25, h);
      return withChairs([rect(0, 0, w, w)], [seat(-o, 0, PI / 2, sf), seat(o, 0, -PI / 2, sf)]);
    }
    case 'card-table':
    case 'crossword-table': {
      const card = type === 'card-table';
      const o = card ? D.cardTable.chairOffset : D.crosswordTable.chairOffset;
      const h = card ? D.cardTable.h : D.crosswordTable.h;
      const sf = surface(o - 0.3, h);
      return withChairs(
        [card ? circle(0, 0, D.cardTable.r) : rect(0, 0, D.crosswordTable.w, D.crosswordTable.w)],
        [seat(-o, 0, PI / 2, sf), seat(o, 0, -PI / 2, sf), seat(0, -o, 0, sf), seat(0, o, PI, sf)],
      );
    }
    case 'ad-board':
      return { colliders: [rect(0, 0, D.adBoard.w, D.adBoard.d)], seats: [] };
    case 'arcade-cabinet':
      return { colliders: [rect(0, 0, D.arcade.w, D.arcade.d)], seats: [] };
    case 'rug':
    case 'pendant-lamp':
      return { colliders: [], seats: [] };
  }
}

/** Turn a café definition into world-space colliders, seats and doors. */
export function buildWorld(def: CafeDef): CafeWorld {
  const colliders: Collider[] = [];
  const seats: Seat[] = [];
  const doors: Door[] = [];
  const zoneAt = (p: Vec2) => def.zones.find((z) => inRect(z.rect, p)) ?? null;

  for (const item of def.furniture) {
    const rot = (item.rotation ?? 0) as Rotation;
    const fp = footprint(item.type, item.size);
    const toWorld = (p: Vec2): Vec2 => {
      const r = rotateQuarter(p, rot);
      return { x: item.x + r.x, z: item.z + r.z };
    };
    const rectToWorld = (c: { x: number; z: number; w: number; d: number }) => {
      const centre = toWorld(c);
      const [w, d] = rot % 2 === 0 ? [c.w, c.d] : [c.d, c.w];
      return { kind: 'rect' as const, minX: centre.x - w / 2, minZ: centre.z - d / 2, maxX: centre.x + w / 2, maxZ: centre.z + d / 2 };
    };

    for (const c of fp.colliders) {
      if (c.kind === 'circle') {
        const p = toWorld(c);
        colliders.push({ kind: 'circle', x: p.x, z: p.z, r: c.r });
      } else colliders.push(rectToWorld(c));
    }

    if (item.type === 'arch-gate') {
      doors.push({
        id: item.id,
        x: item.x,
        z: item.z,
        rotation: rot,
        collider: rectToWorld({ x: 0, z: 0, w: D.archGate.opening + 0.02, d: 0.16 }),
        zones: [zoneAt(toWorld({ x: 0, z: -0.7 }))?.id ?? null, zoneAt(toWorld({ x: 0, z: 0.7 }))?.id ?? null],
      });
    }

    fp.seats.forEach((s, i) => {
      const p = toWorld(s);
      seats.push({
        id: `${item.id}:${i}`,
        placementId: item.id,
        x: p.x,
        z: p.z,
        facing: wrapAngle(s.facing + (rot * PI) / 2),
        exit: toWorld(s.exit),
        kind: s.kind,
        ...(s.surface ? { surface: s.surface } : {}),
        zoneId: zoneAt(p)?.id ?? null,
      });
    });
  }

  return {
    def,
    bounds: { minX: 0, minZ: 0, maxX: def.width, maxZ: def.depth },
    colliders,
    seats,
    seatById: new Map(seats.map((s) => [s.id, s])),
    doors,
    zoneAt,
  };
}
