import type { CafeDef, Placement } from './types';

/** The Library (quiet zone). */
const library: Placement[] = [
  ...[2.2, 4.4, 6.6, 8.8].map((x, i): Placement => ({ id: `q-desk-back-${i}`, type: 'desk-single', x, z: 0.5 })),
  ...[3, 5, 7].map((z, i): Placement => ({ id: `q-desk-left-${i}`, type: 'desk-single', x: 0.5, z, rotation: 1 })),
  { id: 'q-pair-0', type: 'desk-pair', x: 5, z: 5.6 },
  { id: 'q-pair-1', type: 'desk-pair', x: 7.9, z: 5.6 },
  { id: 'q-rug', type: 'rug', x: 6.45, z: 5.6, size: { w: 5.6, d: 3.6 }, variant: 'green' },
  { id: 'q-shelf', type: 'bookshelf', x: 0.25, z: 8.85, rotation: 1 },
  { id: 'q-plant-corner', type: 'plant-large', x: 0.6, z: 0.6, variant: 'olive' },
  { id: 'q-plant-small', type: 'plant-small', x: 10.25, z: 0.55 },
  { id: 'q-lamp', type: 'floor-lamp', x: 0.45, z: 1.75 },
  { id: 'q-pendant-0', type: 'pendant-lamp', x: 5, z: 5.6 },
  { id: 'q-pendant-1', type: 'pendant-lamp', x: 7.9, z: 5.6 },
];

const ATELIER_Z = 14.6;
/** The Atelier (collaboration zone). */
const atelier: Placement[] = [
  { id: 'c-whiteboard', type: 'whiteboard', x: 0, z: ATELIER_Z, rotation: 1 },
  { id: 'c-table-0', type: 'shared-table-6', x: 3.9, z: ATELIER_Z },
  { id: 'c-table-1', type: 'shared-table-6', x: 6.3, z: ATELIER_Z },
  { id: 'c-rug', type: 'rug', x: 5.1, z: ATELIER_Z, size: { w: 6.6, d: 3.4 }, variant: 'terracotta' },
  { id: 'c-pendant-0', type: 'pendant-lamp', x: 3.9, z: ATELIER_Z },
  { id: 'c-pendant-1', type: 'pendant-lamp', x: 6.3, z: ATELIER_Z },
  { id: 'c-lounge', type: 'sofa-lounge', x: 8, z: 18.3, rotation: 2, variant: 'green' },
  { id: 'c-plant-0', type: 'plant-large', x: 0.6, z: 19.4, variant: 'monstera' },
  { id: 'c-plant-1', type: 'plant-large', x: 10.2, z: 19.4, variant: 'palm' },
  { id: 'c-plant-board', type: 'plant-large', x: 0.6, z: 11.1, variant: 'olive' },
  { id: 'c-lamp', type: 'floor-lamp', x: 0.45, z: 18 },
];

/** Planter partitions + arch gates between the Library/Atelier and the Café. */
const westPartitions: Placement[] = [
  { id: 'p-qs-0', type: 'planter-box', x: 11, z: 2.55, size: { w: 0.5, d: 4.5 } },
  { id: 'p-qs-gate', type: 'arch-gate', x: 11, z: 6, rotation: 1 },
  { id: 'p-qs-1', type: 'planter-box', x: 11, z: 8.6, size: { w: 0.5, d: 2.8 } },
  { id: 'p-qc-0', type: 'planter-box', x: 2.15, z: 10, size: { w: 4.3, d: 0.5 } },
  { id: 'p-qc-gate', type: 'arch-gate', x: 5.5, z: 10 },
  { id: 'p-qc-1', type: 'planter-box', x: 8.68, z: 10, size: { w: 3.95, d: 0.5 } },
  { id: 'p-cs-0', type: 'planter-box', x: 11, z: 12.27, size: { w: 0.5, d: 4.05 } },
  { id: 'p-cs-gate', type: 'arch-gate', x: 11, z: 15.5, rotation: 1 },
  { id: 'p-cs-1', type: 'planter-box', x: 11, z: 18.1, size: { w: 0.5, d: 2.8 } },
];

/** The Café floor (social zone). */
const cafe: Placement[] = [
  { id: 's-back-counter', type: 'back-counter', x: 17.5, z: 0.25 },
  { id: 's-counter', type: 'counter', x: 17.5, z: 1.6 },
  ...[15.5, 17.5, 19.5].map((x, i): Placement => ({ id: `s-counter-pendant-${i}`, type: 'pendant-lamp', x, z: 1.6 })),
  ...[13.6, 16.8, 20, 23.2].map((x, i): Placement => ({ id: `s-table-row-${i}`, type: 'cafe-table-2', x, z: 5 })),
  { id: 's-table-win-0', type: 'cafe-table-2', x: 24.8, z: 8, rotation: 1 },
  { id: 's-table-win-1', type: 'cafe-table-2', x: 24.8, z: 13.8, rotation: 1 },
  { id: 's-fountain', type: 'fountain', x: 17.5, z: 10 },
  { id: 's-table-mid-0', type: 'cafe-table-2', x: 13.4, z: 7.9 },
  { id: 's-table-mid-1', type: 'cafe-table-2', x: 21.6, z: 7.9 },
  { id: 's-majlis-rug', type: 'rug', x: 13.25, z: 18.27, size: { w: 2.3, d: 1.95 }, variant: 'green' },
  { id: 's-majlis', type: 'majlis', x: 12.9, z: 18.55, rotation: 1, variant: 'terracotta' },
  { id: 's-table-four', type: 'cafe-table-4', x: 20.6, z: 14.6 },
  { id: 's-table-front-2', type: 'cafe-table-2', x: 24.6, z: 16.4, rotation: 1 },
  { id: 's-ad-board', type: 'ad-board', x: 22, z: 0.7 },
  { id: 's-plant-0', type: 'plant-large', x: 11.9, z: 0.7, variant: 'palm' },
  { id: 's-plant-1', type: 'plant-large', x: 25.1, z: 0.75, variant: 'olive' },
  { id: 's-plant-door-0', type: 'plant-large', x: 18.4, z: 19.35, variant: 'palm' },
  { id: 's-plant-door-1', type: 'plant-large', x: 22.6, z: 19.35, variant: 'palm' },
  { id: 's-plant-small-0', type: 'plant-small', x: 25.35, z: 6.8 },
  { id: 's-plant-small-1', type: 'plant-small', x: 25.35, z: 19.5 },
];

const GAMES_GATE_Z = 10.8;
/** Partition between the Café and the Games Room. */
const eastPartitions: Placement[] = [
  { id: 'p-sg-0', type: 'planter-box', x: 26, z: 4.95, size: { w: 0.5, d: 9.3 } },
  { id: 'p-sg-gate', type: 'arch-gate', x: 26, z: GAMES_GATE_Z, rotation: 1 },
  { id: 'p-sg-1', type: 'planter-box', x: 26, z: 15.75, size: { w: 0.5, d: 7.5 } },
];

/** The Games Room. */
const games: Placement[] = [
  ...[30, 35].flatMap((x, i): Placement[] => [
    { id: `g-pool-${i}`, type: 'pool-table', x, z: 3.7 },
    { id: `g-pool-${i}-lamp-0`, type: 'pendant-lamp', x: x - 0.7, z: 3.7 },
    { id: `g-pool-${i}-lamp-1`, type: 'pendant-lamp', x: x + 0.7, z: 3.7 },
  ]),
  { id: 'g-rug-boards', type: 'rug', x: 29.5, z: 11.2, size: { w: 3, d: 6.2 }, variant: 'green' },
  { id: 'g-checkers-0', type: 'checkers-table', x: 29.5, z: 9.4 },
  { id: 'g-chess-0', type: 'chess-table', x: 29.5, z: 13 },
  { id: 'g-rug-tables', type: 'rug', x: 34.6, z: 12.9, size: { w: 3.8, d: 8 }, variant: 'terracotta' },
  { id: 'g-cards', type: 'card-table', x: 34.6, z: 10.4 },
  { id: 'g-crossword', type: 'crossword-table', x: 34.6, z: 15.4 },
  { id: 'g-quiz', type: 'quiz-table', x: 34.6, z: 12.9 },
  ...(
    [
      [29.5, 9.4],
      [29.5, 13],
      [34.6, 10.4],
      [34.6, 15.4],
      [34.6, 12.9],
    ] as const
  ).map(([x, z], i): Placement => ({ id: `g-pendant-${i}`, type: 'pendant-lamp', x, z })),
  ...[7.2, 2 * GAMES_GATE_Z - 7.2].map((z, i): Placement => ({
    id: `g-arcade-${i}`,
    type: 'arcade-cabinet',
    x: 26.66,
    z,
    rotation: 1,
  })),
  { id: 'g-lounge', type: 'sofa-lounge', x: 29.8, z: 18.3, rotation: 2, variant: 'terracotta' },
  { id: 'g-plant-0', type: 'plant-large', x: 26.95, z: 0.75, variant: 'monstera' },
  { id: 'g-plant-1', type: 'plant-large', x: 37.3, z: 0.75, variant: 'palm' },
  { id: 'g-plant-2', type: 'plant-large', x: 37.3, z: 19.3, variant: 'olive' },
  { id: 'g-plant-3', type: 'plant-large', x: 26.95, z: 19.3, variant: 'palm' },
  { id: 'g-lamp', type: 'floor-lamp', x: 37.55, z: 8 },
];

export const DAR_QAHWA: CafeDef = {
  id: 'dar-qahwa',
  name: 'Dar Qahwa',
  city: 'Casablanca',
  tagline: 'Morning light, mint tea and quiet focus.',
  description:
    'A modern Casablanca café with a silent library under arched windows, an atelier for meetings with a whiteboard, a lively café floor around the mint tea counter, and a games room for a break.',
  capacity: 80,
  width: 38,
  depth: 20,
  wallHeight: 3.4,
  spawn: { x: 20.5, z: 18.4 },
  zones: [
    { id: 'quiet', kind: 'quiet', name: 'The Library', rect: { x: 0, z: 0, w: 11, d: 10 }, floor: 'oak' },
    { id: 'collaboration', kind: 'collaboration', name: 'The Atelier', rect: { x: 0, z: 10, w: 11, d: 10 }, floor: 'sand-tile' },
    { id: 'social', kind: 'social', name: 'The Café', rect: { x: 11, z: 0, w: 15, d: 20 }, floor: 'terracotta', border: true },
    { id: 'games', kind: 'games', name: 'The Games Room', rect: { x: 26, z: 0, w: 12, d: 20 }, floor: 'oak' },
  ],
  walls: [
    {
      from: { x: 0, z: 0 },
      to: { x: 38, z: 0 },
      style: 'full',
      openings: [
        { kind: 'arched-window', offset: 3.3, width: 1.5 },
        { kind: 'arched-window', offset: 7.7, width: 1.5 },
        { kind: 'arched-window', offset: 12.4, width: 1.3 },
        { kind: 'arched-window', offset: 23.2, width: 1.6 },
        { kind: 'arched-window', offset: 32.5, width: 1.5 },
      ],
    },
    {
      from: { x: 0, z: 0 },
      to: { x: 0, z: 20 },
      style: 'full',
      openings: [
        { kind: 'arched-window', offset: 4, width: 1.3 },
        { kind: 'arched-window', offset: 8, width: 1.3 },
        { kind: 'arched-window', offset: 18, width: 1.3 },
      ],
    },
    { from: { x: 0, z: 20 }, to: { x: 38, z: 20 }, style: 'low', openings: [{ kind: 'door', offset: 20.5, width: 3 }] },
    { from: { x: 38, z: 0 }, to: { x: 38, z: 20 }, style: 'low' },
  ],
  furniture: [...library, ...atelier, ...westPartitions, ...cafe, ...eastPartitions, ...games],
};
