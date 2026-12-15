export interface Vec2 {
  x: number;
  z: number;
}

export type Rotation = 0 | 1 | 2 | 3;

export type FurnitureType =
  | 'desk-single'
  | 'desk-pair'
  | 'cafe-table-2'
  | 'cafe-table-4'
  | 'shared-table-6'
  | 'shared-table-4'
  | 'sofa-lounge'
  | 'armchair'
  | 'majlis'
  | 'counter'
  | 'back-counter'
  | 'arch-gate'
  | 'planter-box'
  | 'bookshelf'
  | 'plant-large'
  | 'plant-small'
  | 'floor-lamp'
  | 'rug'
  | 'pendant-lamp'
  | 'fountain'
  | 'whiteboard'
  | 'pool-table'
  | 'checkers-table'
  | 'chess-table'
  | 'card-table'
  | 'crossword-table'
  | 'quiz-table'
  | 'arcade-cabinet'
  | 'ad-board';

export interface Placement {
  id: string;
  type: FurnitureType;
  x: number;
  z: number;
  rotation?: Rotation;
  size?: { w: number; d: number };
  variant?: string;
}

export type ZoneKind = 'quiet' | 'collaboration' | 'social' | 'games';

export interface Zone {
  id: string;
  kind: ZoneKind;
  name: string;
  rect: { x: number; z: number; w: number; d: number };
  floor: 'oak' | 'sand-tile' | 'terracotta';
  border?: boolean;
}

export interface WallOpening {
  kind: 'arched-window' | 'door';
  offset: number;
  width: number;
}

export interface Wall {
  from: Vec2;
  to: Vec2;
  style: 'full' | 'low';
  openings?: WallOpening[];
}

export interface CafeDef {
  id: string;
  name: string;
  city: string;
  tagline: string;
  description: string;
  capacity: number;
  width: number;
  depth: number;
  wallHeight: number;
  spawn: Vec2;
  zones: Zone[];
  walls: Wall[];
  furniture: Placement[];
}

export type SeatKind = 'chair' | 'stool' | 'sofa' | 'pouf' | 'armchair' | 'ledge';

export interface Seat {
  id: string;
  placementId: string;
  x: number;
  z: number;
  facing: number;
  exit: Vec2;
  kind: SeatKind;
  surface?: { reach: number; height: number };
  zoneId: string | null;
}

export type Collider =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'rect'; minX: number; minZ: number; maxX: number; maxZ: number };

export interface Door {
  id: string;
  x: number;
  z: number;
  rotation: Rotation;
  collider: Extract<Collider, { kind: 'rect' }>;
  zones: [string | null, string | null];
}

export interface CafeWorld {
  def: CafeDef;
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  colliders: Collider[];
  seats: Seat[];
  seatById: Map<string, Seat>;
  doors: Door[];
  zoneAt(p: Vec2): Zone | null;
}
