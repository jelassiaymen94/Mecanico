import type { Collider, Vec2 } from '../world/types';

/** Uniform walkability grid + A* with line-of-sight smoothing. */
export class NavGrid {
  readonly cell = 0.2;
  readonly cols: number;
  readonly rows: number;
  private blocked: Uint8Array;

  constructor(
    private width: number,
    private depth: number,
    private radius: number,
  ) {
    this.cols = Math.ceil(width / this.cell);
    this.rows = Math.ceil(depth / this.cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  /** Recompute blocked cells from colliders inflated by the walker radius. */
  rebuild(colliders: Collider[]) {
    this.blocked.fill(0);
    const r = this.radius;
    for (let j = 0; j < this.rows; j++)
      for (let i = 0; i < this.cols; i++) {
        const x = (i + 0.5) * this.cell;
        const z = (j + 0.5) * this.cell;
        if (x < r || z < r || x > this.width - r || z > this.depth - r) {
          this.blocked[j * this.cols + i] = 1;
          continue;
        }
        for (const c of colliders) {
          if (hits(c, x, z, r)) {
            this.blocked[j * this.cols + i] = 1;
            break;
          }
        }
      }
  }

  private idx(p: Vec2) {
    const i = Math.min(this.cols - 1, Math.max(0, Math.floor(p.x / this.cell)));
    const j = Math.min(this.rows - 1, Math.max(0, Math.floor(p.z / this.cell)));
    return [i, j] as const;
  }

  walkable(p: Vec2) {
    const [i, j] = this.idx(p);
    return !this.blocked[j * this.cols + i];
  }

  /** Nearest walkable cell centre to p (spiral search). */
  nearestWalkable(p: Vec2): Vec2 | null {
    const [ci, cj] = this.idx(p);
    for (let r = 0; r < 25; r++)
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= this.cols || j >= this.rows) continue;
          if (!this.blocked[j * this.cols + i]) return { x: (i + 0.5) * this.cell, z: (j + 0.5) * this.cell };
        }
    return null;
  }

  find(from: Vec2, to: Vec2): Vec2[] | null {
    const goal = this.walkable(to) ? to : this.nearestWalkable(to);
    const start = this.walkable(from) ? from : this.nearestWalkable(from);
    if (!goal || !start) return null;
    const [si, sj] = this.idx(start);
    const [gi, gj] = this.idx(goal);
    const N = this.cols * this.rows;
    const g = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const open: number[] = [];
    const f = new Float32Array(N).fill(Infinity);
    const s = sj * this.cols + si;
    const goalId = gj * this.cols + gi;
    g[s] = 0;
    f[s] = Math.hypot(gi - si, gj - sj);
    open.push(s);
    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2],
    ];
    let found = false;
    let guard = 0;
    while (open.length && guard++ < 60000) {
      // Small grids: linear min-scan is fast enough and keeps the code simple.
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
      const cur = open[bi];
      open[bi] = open[open.length - 1];
      open.pop();
      if (cur === goalId) {
        found = true;
        break;
      }
      if (closed[cur]) continue;
      closed[cur] = 1;
      const ci = cur % this.cols;
      const cj = (cur / this.cols) | 0;
      for (const [di, dj, cost] of dirs) {
        const ni = ci + di;
        const nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= this.cols || nj >= this.rows) continue;
        const n = nj * this.cols + ni;
        if (this.blocked[n] || closed[n]) continue;
        if (di && dj && (this.blocked[cj * this.cols + ni] || this.blocked[nj * this.cols + ci])) continue;
        const ng = g[cur] + cost;
        if (ng < g[n]) {
          g[n] = ng;
          came[n] = cur;
          f[n] = ng + Math.hypot(gi - ni, gj - nj);
          open.push(n);
        }
      }
    }
    if (!found) return null;
    const cells: Vec2[] = [];
    for (let c = goalId; c !== -1; c = came[c]) cells.push({ x: ((c % this.cols) + 0.5) * this.cell, z: (((c / this.cols) | 0) + 0.5) * this.cell });
    cells.reverse();
    cells[cells.length - 1] = goal;
    return this.smooth([start, ...cells.slice(1)]);
  }

  private clear(a: Vec2, b: Vec2) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell * 0.5));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      if (!this.walkable({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
    }
    return true;
  }

  private smooth(path: Vec2[]): Vec2[] {
    if (path.length < 3) return path;
    const out = [path[0]];
    let anchor = 0;
    for (let k = 2; k < path.length; k++) {
      if (!this.clear(path[anchor], path[k])) {
        out.push(path[k - 1]);
        anchor = k - 1;
      }
    }
    out.push(path[path.length - 1]);
    return out;
  }
}

export function hits(c: Collider, x: number, z: number, r: number): boolean {
  if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + r;
  const cx = Math.max(c.minX, Math.min(x, c.maxX));
  const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
  return Math.hypot(x - cx, z - cz) < r;
}
