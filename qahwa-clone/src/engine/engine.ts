import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { lookFromName, MENU, MENU_BY_ID, type AvatarLook, type MenuItem } from '../data/catalog';
import { actions, getState, loudness, subscribe, type Order } from '../state/store';
import { wrapAngle } from '../world/build';
import { DIMS as D } from '../world/dims';
import { Whiteboards, type ShareAudio } from './whiteboard';
import type { CafeWorld, Collider, Door, Seat, SeatKind, Vec2 } from '../world/types';
import { Avatar, type AnimName, type HoldStyle } from './avatar';
import { buildMenuModel } from './menuModels';
import { ASSETS, Kit, loadGltf } from './kit';
import { hits, NavGrid } from './pathfinding';
import { hash01 } from './furniture';
import { buildCafeScene, type SceneParts } from './scene';

export interface EngineStatus {
  prompt: string | null;
  zone: string | null;
  seated: boolean;
  player: Vec2;
  people: { name: string; x: number; z: number; zone: string | null }[];
  loaded: boolean;
  /** What the player is currently drinking / eating, if anything. */
  holding: HeldStatus | null;
  /** Zone id of the room the player is in, if it has a whiteboard to share a screen on. */
  shareZone: string | null;
}

export interface HeldStatus {
  name: string;
  image: string;
  verb: 'sip' | 'bite';
  left: number;
  total: number;
  sipping: boolean;
  /** Set down on the table (while typing). */
  parked: boolean;
}

/** Sips in a drink / bites in a snack. */
const SIPS_PER_DRINK = 6;
const BITES_PER_SNACK = 4;
/** Seconds between automatic sips (min, random extra). */
const SIP_GAP: [number, number] = [6, 5];
/** While working through a focus session the cup waits on the table: seconds between sip breaks. */
const FOCUS_SIP_GAP: [number, number] = [30, 30];
/** Seconds before the first sip break after an order arrives mid-focus. */
const FOCUS_FIRST_SIP = 8;
/** A sip break: reach for the cup, take one sip, hold it a moment, put it back (seconds). */
const BREAK_REACH = 0.6;
const BREAK_SETTLE = 0.4;
/** Share of seated regulars that nurse a glass of tea. */
const REGULAR_TEA_SHARE = 0.6;

const RADIUS = 0.22;
const SPEED = 2.4;
/** A walk starts at this fraction of SPEED and eases up to it (per-second rate below). */
const START_PACE = 0.4;
const PACE_EASE = 9;
/** Door leaves swing 95 degrees when fully open, as in the original. */
const DOOR_SWING = (95 * Math.PI) / 180;
/** A furniture laptop this close (m) to a seat's work spot counts as that seat's laptop. */
const LAPTOP_CLEARANCE = 0.4;
/** Materials at least this metallic get the reflection map, at this strength. */
const METAL_THRESHOLD = 0.3;
const METAL_ENV_INTENSITY = 0.8;
/** Camera distance from its target (orthographic, so this only affects clipping). */
const CAM_DIST = 60;
/** Default orbit: looking along −(1, 1, 1), the classic isometric view. */
const CAM_YAW0 = Math.PI / 4;
const CAM_PITCH0 = Math.asin(1 / Math.sqrt(3));
const CAM_PITCH_MIN = 0.2;
const CAM_PITCH_MAX = 1.4;
/** Opacity of a tall wall that stands between a rotated camera and the room. */
const WALL_FADE = 0.15;
/** Seat surface heights per seat kind (metres), as in the original. */
const SEAT_HEIGHT: Record<SeatKind, number> = {
  chair: D.chairSeatHeight,
  stool: D.stoolSeatHeight,
  sofa: D.sofaSeatHeight + 0.06,
  armchair: 0.46,
  ledge: D.fountain.rimHeight,
  pouf: D.majlis.pouf.h,
};

/** Offline regulars so the café feels lived-in (no networking). */
const REGULARS: { name: string; seat: string; anim: 'type' | 'sit' | 'chat' }[] = [
  { name: 'Ilyas', seat: 's-fountain:0', anim: 'sit' },
  { name: 'Amine', seat: 's-table-win-0:0', anim: 'type' },
  { name: 'Salma', seat: 's-table-mid-1:1', anim: 'type' },
  { name: 'Yasmine', seat: 'q-desk-back-1:0', anim: 'type' },
  { name: 'Karim', seat: 'q-pair-0:1', anim: 'type' },
  { name: 'Nadia', seat: 'c-table-0:1', anim: 'chat' },
  { name: 'Omar', seat: 'c-table-0:4', anim: 'chat' },
  { name: 'Hiba', seat: 's-majlis:1', anim: 'chat' },
];
const NPC_LINES = [
  'Salam everyone!',
  'The mint tea here is perfect today.',
  'Anyone up for chess later?',
  'Back to focus mode 📚',
  'Just finished a 25 min session.',
  'This playlist is so calm.',
  'Good luck with your work!',
  'Who wants to play cards in the games room?',
];

interface Walker {
  avatar: Avatar;
  pos: Vec2;
  heading: number;
  path: Vec2[];
  onArrive?: () => void;
  /** Actual ground speed last frame (m/s), which drives the walk cycle's cadence. */
  speed?: number;
  /** Current target pace (m/s); eases up to SPEED when a walk starts. */
  pace?: number;
}

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private viewHeight = 13;
  private desiredViewHeight = 13;
  private camTarget = new THREE.Vector3();
  /** Whiteboards that show shared screens. */
  private whiteboards: Whiteboards | null = null;
  /** Orbit around camTarget: azimuth (camera sits towards +sin/+cos) and elevation, radians. */
  private camYaw = CAM_YAW0;
  private camPitch = CAM_PITCH0;
  /** Middle-drag orbits, right-drag pans. */
  private camDrag: { mode: 'orbit' | 'pan'; id: number; x: number; y: number } | null = null;
  /** Tall wall parts that fade out when they block the view. */
  private fadeWalls: { mats: THREE.Material[]; nx: number; nz: number; cx: number; cz: number; opacity: number }[] = [];
  private sun = new THREE.DirectionalLight(0xffe1b5, 2.4);
  /** Reflection map for metallic materials only (see applyMetalEnvironment). */
  private metalEnv: THREE.Texture | null = null;
  private clock = new THREE.Clock();
  private frame = 0;
  private disposed = false;
  private kit!: Kit;
  /** Laptops brought out by people typing at a seat, keyed by avatar. */
  private seatLaptops = new Map<Avatar, THREE.Object3D>();
  /** Positions of laptops that are part of the furniture (desk decoration). */
  private staticLaptops: Vec2[] = [];
  private parts!: SceneParts;
  private nav: NavGrid;
  private keys = new Set<string>();
  private listeners = new Set<(s: EngineStatus) => void>();
  private status: EngineStatus = { prompt: null, zone: null, seated: false, player: { x: 0, z: 0 }, people: [], loaded: false, holding: null, shareZone: null };
  private paused = false;

  private player!: Walker;
  private seated: Seat | null = null;
  private occupied = new Set<string>();
  private regulars: { name: string; avatar: Avatar; seat: Seat; nextSip: number }[] = [];
  /** The order the player is consuming; `nextAt` is a performance.now() timestamp. */
  private consuming: { item: MenuItem; style: HoldStyle; left: number; total: number; nextAt: number } | null = null;
  /** The player's cup while it is set down on the table. */
  private parked: THREE.Object3D | null = null;
  /** A one-sip pause from typing; `at` is when the current phase ends (performance.now()). */
  private sipBreak: { phase: 'reach' | 'sip' | 'settle'; at: number } | null = null;
  /** Toasts held back until the focus session is over, so they don't interrupt it. */
  private laterToasts: string[] = [];
  /** Half the kit laptop's width, measured once loaded; the cup goes just beyond it. */
  private laptopHalfWidth = 0.17;
  private qahwaji!: Walker;
  private qState: 'idle' | 'brewing' | 'delivering' | 'returning' = 'idle';
  private activeOrder: string | null = null;
  private servedItems: THREE.Object3D[] = [];
  private doorOpen = new Map<string, boolean>();
  private doorAngle = new Map<string, number>();
  /** +1 opens towards the door's local +Z, -1 towards -Z. Only changes while the door is shut. */
  private doorSwing = new Map<string, number>();
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private unsub: (() => void) | null = null;
  private chatTimer = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private world: CafeWorld,
    private look: AvatarLook,
    private name: string,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color(0xe8dcc6);
    // Metals (brass inlays, teapots, lamps) have nothing to reflect without an environment map
    // and render black. A scene-wide environment would also add fill light to every wall, floor
    // and chair and wash the café out, so the map is applied to metallic materials only.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.metalEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.nav = new NavGrid(world.def.width, world.def.depth, RADIUS);
  }

  on(l: (s: EngineStatus) => void) {
    this.listeners.add(l);
    l(this.status);
    return () => this.listeners.delete(l);
  }

  private emit(patch: Partial<EngineStatus>) {
    this.status = { ...this.status, ...patch };
    this.listeners.forEach((l) => l(this.status));
  }

  async start() {
    const [kitGltf, billboardGltf] = await Promise.all([loadGltf(ASSETS.kit), loadGltf(ASSETS.billboard).catch(() => null)]);
    if (this.disposed) return;
    this.kit = new Kit(kitGltf);
    const billboard = billboardGltf?.scene.getObjectByName('billboard')?.clone(true) ?? null;
    billboard?.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.parts = buildCafeScene(this.scene, this.world, this.kit, billboard);
    this.whiteboards = new Whiteboards(this.world);
    this.whiteboards.setVolume(loudness(getState().settings.shareVolume));
    this.scene.add(this.whiteboards.root);
    this.scene.updateMatrixWorld(true);
    this.scene.traverse((o) => {
      if (o.name !== 'laptop') return;
      const v = o.getWorldPosition(new THREE.Vector3());
      this.staticLaptops.push({ x: v.x, z: v.z });
    });
    this.scene.traverse((o) => {
      const n = o.userData.wallNormal as Vec2 | undefined;
      const mesh = o as THREE.Mesh;
      if (!n || !mesh.isMesh) return;
      // Own materials, so fading one wall doesn't fade every wall sharing the plaster.
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => m.clone());
      mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
      const c = mesh.getWorldPosition(new THREE.Vector3());
      this.fadeWalls.push({ mats, nx: n.x, nz: n.z, cx: c.x, cz: c.z, opacity: 1 });
    });
    const probe = this.kit.instance('laptop');
    if (probe) {
      const size = new THREE.Box3().setFromObject(probe).getSize(new THREE.Vector3());
      this.laptopHalfWidth = Math.max(size.x, size.z) / 2;
    }
    this.applyMetalEnvironment(this.scene);
    for (const d of this.world.doors) {
      this.doorOpen.set(d.id, false);
      this.doorAngle.set(d.id, 0);
      this.doorSwing.set(d.id, 1);
    }
    // Doors are walkable for path planning; they auto-open as you approach.
    this.nav.rebuild(this.world.colliders);
    this.setupLights();

    const spawn = this.world.def.spawn;
    const [me, q] = await Promise.all([
      Avatar.create(this.look, this.name, true),
      Avatar.create('qahwaji', 'Qahwaji'),
    ]);
    if (this.disposed) return;
    this.player = { avatar: me, pos: { ...spawn }, heading: Math.PI, path: [] };
    this.scene.add(me.root);
    this.qahwaji = { avatar: q, pos: { x: 17.5, z: 0.85 }, heading: 0, path: [] };
    this.scene.add(q.root);

    for (const r of REGULARS) {
      const seat = this.world.seatById.get(r.seat);
      if (!seat) continue;
      const a = await Avatar.create(lookFromName(r.name), r.name);
      if (this.disposed) return;
      this.occupied.add(seat.id);
      this.placeSeated(a, seat, r.anim);
      this.scene.add(a.root);
      const regular = { name: r.name, avatar: a, seat, nextSip: performance.now() + 3000 + hash01(r.name) * 9000 };
      // Seated (not typing) regulars sometimes nurse a drink; mint tea is the house favourite.
      if (r.anim !== 'type' && hash01(r.name + ':tea') < REGULAR_TEA_SHARE) {
        const drinks = MENU.filter((m) => m.kind === 'drink');
        const pick = hash01(r.name + ':drink');
        const drink = pick < 0.5 ? MENU_BY_ID.get('atay') : drinks[Math.floor(pick * drinks.length)];
        const glass = this.makeHeldItem(drink);
        if (glass) a.hold(glass, 'drink');
      }
      this.regulars.push(regular);
    }

    this.camTarget.set(spawn.x, 0, spawn.z);
    this.bindInput();
    this.unsub = subscribe(() => this.syncOrders());
    this.resize();
    this.emit({ loaded: true });
    this.loop();
  }

  /** Give metallic materials under `root` the reflection map, leaving everything else as lit. */
  private applyMetalEnvironment(root: THREE.Object3D) {
    const env = this.metalEnv;
    if (!env) return;
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial && std.metalness >= METAL_THRESHOLD && !std.envMap) {
          std.envMap = env;
          std.envMapIntensity = METAL_ENV_INTENSITY;
          std.needsUpdate = true;
        }
      }
    });
  }

  /** Lighting rig ported from the original: warm hemisphere + faint ambient + a low sun from behind-left. */
  private setupLights() {
    this.scene.add(new THREE.HemisphereLight(0xfff3df, 0xb08560, 1.1));
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.15));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -26;
    c.right = 26;
    c.top = 18;
    c.bottom = -18;
    c.near = 1;
    c.far = 90;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.position.set(this.world.def.width / 2 - 12, 18, this.world.def.depth / 2 - 10);
    this.sun.target.position.set(this.world.def.width / 2, 0, this.world.def.depth / 2);
    this.scene.add(this.sun, this.sun.target);
  }

  // ---------------------------------------------------------------- input
  private onKeyDown = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (this.paused || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      this.keys.add(k);
      e.preventDefault();
    } else if (!e.repeat) {
      if (k === 'KeyE' || k === 'Enter') this.interact();
      else if (k === 'KeyQ') actions.toggleUi('orderOpen', true);
      else if (k === 'KeyC') actions.toggleUi('freeCam');
      else if (k === 'Equal' || k === 'NumpadAdd') this.zoom(1 / 1.15);
      else if (k === 'Minus' || k === 'NumpadSubtract') this.zoom(1.15);
    }
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
  private onBlur = () => this.keys.clear();
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (!this.paused) this.zoom(Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100) * 0.0015));
  };
  private onPointerDown = (e: PointerEvent) => {
    if (this.paused) return;
    if (e.button === 1 || e.button === 2) {
      e.preventDefault();
      this.camDrag = { mode: e.button === 1 ? 'orbit' : 'pan', id: e.pointerId, x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0) return;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return;
    this.clickAt({ x: hit.x, z: hit.z });
  };
  private onPointerMove = (e: PointerEvent) => {
    const d = this.camDrag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.mode === 'orbit') {
      this.camYaw -= dx * 0.008;
      this.camPitch = Math.min(CAM_PITCH_MAX, Math.max(CAM_PITCH_MIN, this.camPitch + dy * 0.005));
    } else {
      // Grabbing the floor lets go of the player.
      if (!getState().ui.freeCam) actions.toggleUi('freeCam', true);
      const s = this.viewHeight / Math.max(1, this.canvas.clientHeight); // world units per pixel
      this.panCamera(-dx * s, (dy * s) / Math.sin(this.camPitch));
    }
  };
  private onPointerUp = (e: PointerEvent) => {
    if (!this.camDrag || e.pointerId !== this.camDrag.id) return;
    this.camDrag = null;
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
  };
  /** No context menu on right-drag, no browser autoscroll on middle-click. */
  private onContextMenu = (e: Event) => e.preventDefault();
  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 1) e.preventDefault();
  };
  private onResize = () => this.resize();

  /** Fade tall walls on the camera's side of the view target that face the camera. */
  private updateWallFade(dt: number) {
    const cx = Math.sin(this.camYaw);
    const cz = Math.cos(this.camYaw);
    const k = Math.min(1, dt * 8);
    for (const w of this.fadeWalls) {
      const side = (w.cx - this.camTarget.x) * cx + (w.cz - this.camTarget.z) * cz;
      const goal = side > 0.5 && Math.abs(w.nx * cx + w.nz * cz) > 0.3 ? WALL_FADE : 1;
      if (w.opacity === goal) continue;
      w.opacity += (goal - w.opacity) * k;
      if (Math.abs(goal - w.opacity) < 0.01) w.opacity = goal;
      const see = w.opacity < 1;
      for (const m of w.mats) {
        if (m.transparent !== see) {
          m.transparent = see;
          m.depthWrite = !see;
          m.needsUpdate = true;
        }
        m.opacity = w.opacity;
      }
    }
  }

  /** Move the camera target along the ground: `right` across the screen, `forward` into it. */
  private panCamera(right: number, forward: number) {
    const sy = Math.sin(this.camYaw);
    const cy = Math.cos(this.camYaw);
    const t = this.camTarget;
    const m = 4; // let the view drift a little past the walls, not off into the void
    t.x = Math.min(this.world.def.width + m, Math.max(-m, t.x + cy * right - sy * forward));
    t.z = Math.min(this.world.def.depth + m, Math.max(-m, t.z - sy * right - cy * forward));
  }

  private bindInput() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (p) this.keys.clear();
  }

  zoom(f: number) {
    this.desiredViewHeight = Math.min(26, Math.max(7, this.desiredViewHeight * f));
  }

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.applyProjection(w / h);
  }

  private applyProjection(aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight)) {
    const h = this.viewHeight / 2;
    this.camera.left = -h * aspect;
    this.camera.right = h * aspect;
    this.camera.top = h;
    this.camera.bottom = -h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- interaction
  private nearestFreeSeat(p: Vec2, maxDist: number): Seat | null {
    let best: Seat | null = null;
    let bd = maxDist;
    for (const s of this.world.seats) {
      if (this.occupied.has(s.id)) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  private nearestDoor(p: Vec2, maxDist: number) {
    let best = null;
    let bd = maxDist;
    for (const d of this.world.doors) {
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (dist < bd) {
        bd = dist;
        best = d;
      }
    }
    return best;
  }

  interact() {
    if (!this.player) return;
    if (this.seated) return this.standUp();
    const seat = this.nearestFreeSeat(this.player.pos, 1.1);
    if (seat) return this.sitDown(seat);
    const door = this.nearestDoor(this.player.pos, 1.8);
    if (door) this.setDoor(door, !this.doorOpen.get(door.id), this.player.pos);
  }

  /** Open or close a door; when opening it swings away from `opener`, like a push door. */
  private setDoor(door: Door, open: boolean, opener: Vec2) {
    this.doorOpen.set(door.id, open);
    if (!open || this.doorAngle.get(door.id)! > 0.02) return;
    // Opener position in the door's local frame (group rotation.y = rotation * PI/2).
    const phi = (door.rotation * Math.PI) / 2;
    const localZ = (opener.x - door.x) * Math.sin(phi) + (opener.z - door.z) * Math.cos(phi);
    this.doorSwing.set(door.id, localZ < 0 ? 1 : -1);
  }

  private clickAt(p: Vec2) {
    const door = this.nearestDoor(p, 0.9);
    if (door && Math.hypot(door.x - this.player.pos.x, door.z - this.player.pos.z) < 2.5) {
      this.setDoor(door, !this.doorOpen.get(door.id), this.player.pos);
      return;
    }
    const seat = this.nearestFreeSeat(p, 0.45);
    if (this.seated) this.standUp();
    if (seat) {
      this.walkTo(this.player, seat.exit, () => this.sitDown(seat));
    } else {
      this.walkTo(this.player, p);
    }
  }

  private walkTo(w: Walker, to: Vec2, onArrive?: () => void) {
    const path = this.nav.find(w.pos, to);
    w.path = path ? path.slice(1) : [];
    w.onArrive = onArrive;
    if (!path) onArrive?.();
  }

  private placeSeated(a: Avatar, seat: Seat, anim: 'sit' | 'type' | 'chat') {
    // Low perches (poufs, the fountain rim) use the cross-legged chat poses, like the original.
    const perched = seat.kind === 'pouf' || seat.kind === 'ledge';
    let clip: AnimName = seat.surface && anim === 'type' ? 'type' : anim === 'chat' || perched ? 'chat' : 'sit';
    if (!a.has(clip)) clip = 'sit';
    const off = a.seatOffset(clip, SEAT_HEIGHT[seat.kind]) ?? { y: 0, z: 0 };
    a.root.position.set(seat.x + Math.sin(seat.facing) * off.z, off.y, seat.z + Math.cos(seat.facing) * off.z);
    a.root.rotation.y = seat.facing;
    a.play(clip, 0.3);
    // Name tag ~1.3 m above the seat surface (seated head height plus a margin), in root space.
    a.setTagY(SEAT_HEIGHT[seat.kind] + 1.3 - off.y);
    this.setSeatLaptop(a, clip === 'type' ? seat : null);
  }

  /**
   * Put an open laptop on the table in front of someone typing at `seat`, facing them, or take it
   * away (`seat` null). Seats whose desk already has a laptop in front of them get no second one.
   */
  private setSeatLaptop(a: Avatar, seat: Seat | null) {
    const current = this.seatLaptops.get(a);
    if (current) {
      current.removeFromParent();
      this.seatLaptops.delete(a);
    }
    if (!seat?.surface) return;
    const x = seat.x + Math.sin(seat.facing) * seat.surface.reach;
    const z = seat.z + Math.cos(seat.facing) * seat.surface.reach;
    if (this.staticLaptops.some((l) => Math.hypot(l.x - x, l.z - z) < LAPTOP_CLEARANCE)) return;
    const laptop = this.kit.instance('laptop');
    if (!laptop) return;
    laptop.position.set(x, seat.surface.height, z);
    // The kit laptop's screen faces its local −Z, so turn it half way round to face the sitter.
    laptop.rotation.y = seat.facing + Math.PI;
    this.scene.add(laptop);
    this.seatLaptops.set(a, laptop);
  }

  private sitDown(seat: Seat) {
    if (this.occupied.has(seat.id)) return;
    this.player.path = [];
    this.seated = seat;
    this.occupied.add(seat.id);
    this.player.pos = { x: seat.x, z: seat.z };
    this.player.heading = seat.facing;
    // During a focus session you get your laptop out at a table or desk and start working.
    const focusing = !!getState().focus;
    this.placeSeated(this.player.avatar, seat, focusing && seat.surface ? 'type' : 'sit');
  }

  private standUp() {
    if (!this.seated) return;
    this.occupied.delete(this.seated.id);
    this.player.pos = { ...this.seated.exit };
    this.player.avatar.root.position.y = 0;
    this.player.avatar.setTagY(2.07);
    this.setSeatLaptop(this.player.avatar, null);
    this.seated = null;
    this.player.avatar.play('idle');
  }

  // ---------------------------------------------------------------- movement
  private dynamicColliders(): Collider[] {
    const out: Collider[] = [];
    for (const d of this.world.doors) if (!this.doorOpen.get(d.id)) out.push(d.collider);
    return out;
  }

  private blocked(x: number, z: number): boolean {
    const b = this.world.bounds;
    if (x < b.minX + RADIUS || z < b.minZ + RADIUS || x > b.maxX - RADIUS || z > b.maxZ - RADIUS) return true;
    for (const c of this.world.colliders) if (hits(c, x, z, RADIUS)) return true;
    for (const c of this.dynamicColliders()) if (hits(c, x, z, RADIUS)) return true;
    return false;
  }

  private moveWalker(w: Walker, dir: Vec2, dt: number, collide: boolean): boolean {
    const len = Math.hypot(dir.x, dir.z);
    if (len < 1e-4) return false;
    w.pace = (w.pace ?? SPEED * START_PACE) + (SPEED - (w.pace ?? SPEED * START_PACE)) * Math.min(1, dt * PACE_EASE);
    const step = Math.min(w.pace * dt, len);
    const nx = w.pos.x + (dir.x / len) * step;
    const nz = w.pos.z + (dir.z / len) * step;
    const fromX = w.pos.x;
    const fromZ = w.pos.z;
    if (!collide || !this.blocked(nx, nz)) {
      w.pos.x = nx;
      w.pos.z = nz;
    } else if (!this.blocked(nx, w.pos.z)) w.pos.x = nx;
    else if (!this.blocked(w.pos.x, nz)) w.pos.z = nz;
    else return false;
    // Measured, not nominal: sliding along a wall slows the legs down too.
    w.speed = Math.hypot(w.pos.x - fromX, w.pos.z - fromZ) / Math.max(dt, 1e-4);
    const target = Math.atan2(dir.x, dir.z);
    w.heading += wrapAngle(target - w.heading) * Math.min(1, dt * 12);
    return true;
  }

  private followPath(w: Walker, dt: number, collide: boolean): boolean {
    if (!w.path.length) return false;
    const next = w.path[0];
    const d = { x: next.x - w.pos.x, z: next.z - w.pos.z };
    if (Math.hypot(d.x, d.z) < 0.08) {
      w.path.shift();
      if (!w.path.length) {
        const cb = w.onArrive;
        w.onArrive = undefined;
        cb?.();
        return false;
      }
      return true;
    }
    // Auto-open doors along the route.
    for (const door of this.world.doors)
      if (!this.doorOpen.get(door.id) && Math.hypot(door.x - w.pos.x, door.z - w.pos.z) < 1.3) this.setDoor(door, true, w.pos);
    if (!this.moveWalker(w, d, dt, collide)) {
      // Stuck (e.g. someone sat in the way) — drop the route.
      w.path = [];
      return false;
    }
    return true;
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if ((ix || iz) && getState().ui.freeCam) {
      // Free camera: the keys fly the camera; the player still walks by clicking.
      const n = Math.hypot(ix, iz);
      const step = this.viewHeight * 0.7 * dt;
      this.panCamera((ix / n) * step, (-iz / n) * step);
      ix = iz = 0;
    }
    let moving = false;
    if (ix || iz) {
      if (this.seated) this.standUp();
      p.path = [];
      // Relative to the view: right = (cos yaw, −sin yaw), up the screen = (−sin yaw, −cos yaw).
      const sy = Math.sin(this.camYaw);
      const cy = Math.cos(this.camYaw);
      const dir = { x: ix * cy + iz * sy, z: iz * cy - ix * sy };
      moving = this.moveWalker(p, dir, dt, true);
    } else if (!this.seated) moving = this.followPath(p, dt, true);

    if (!this.seated) {
      p.avatar.root.position.set(p.pos.x, 0, p.pos.z);
      p.avatar.root.rotation.y = p.heading;
      p.avatar.play(moving ? 'walk' : 'idle');
    } else if (this.seated.surface) {
      // Starting or ending focus switches between typing (laptop out) and just sitting (laptop away).
      const want = getState().focus ? 'type' : 'sit';
      if (p.avatar.currentName !== want) this.placeSeated(p.avatar, this.seated, want);
    }
  }

  // ---------------------------------------------------------------- qahwaji & orders
  private syncOrders() {
    if (this.qState !== 'idle' || !this.qahwaji) return;
    const order = getState().orders.find((o) => o.status === 'preparing');
    if (!order) return;
    this.activeOrder = order.id;
    this.qState = 'brewing';
    this.walkTo(this.qahwaji, { x: 16.5, z: 0.85 }, () => {
      this.qahwaji.heading = Math.PI;
      this.qahwaji.avatar.play('machine');
    });
  }

  // ---------------------------------------------------------------- drinking

  /** The item as held in the hand: its own cup / glass for drinks, a single piece for snacks. */
  private makeHeldItem(item: MenuItem | undefined): THREE.Object3D | null {
    return item ? buildMenuModel(item.id, { inHand: true }) : null;
  }

  private startConsuming(item: MenuItem, obj: THREE.Object3D) {
    if (this.consuming) this.finishConsuming(false);
    const style: HoldStyle = item.kind === 'snack' ? 'food' : 'drink';
    const total = style === 'food' ? BITES_PER_SNACK : SIPS_PER_DRINK;
    const working = this.working;
    this.consuming = { item, style, left: total, total, nextAt: performance.now() + (working ? FOCUS_FIRST_SIP : 1.8) * 1000 };
    // Mid-focus the order goes on the table beside the laptop, so typing carries on.
    if (working) this.parkOnTable(obj);
    else this.player.avatar.hold(obj, style);
    this.emitHolding();
  }

  /** Seated at a table or desk and typing through a focus session. */
  private get working() {
    return !!this.seated?.surface && this.player.avatar.currentName === 'type';
  }

  private parkOnTable(obj: THREE.Object3D) {
    if (!this.seated) return;
    obj.position.copy(this.tableSpot(this.seated));
    obj.rotation.set(0, 0, 0);
    this.scene.add(obj);
    this.parked = obj;
  }

  /** Take a sip (or bite) right now; while working that means a short break from typing. */
  sipNow() {
    if (!this.consuming || this.sipBreak) return;
    if (this.parked) this.consuming.nextAt = 0; // updateConsuming starts the break next frame
    else this.takeSip();
  }

  private takeSip(): boolean {
    const c = this.consuming;
    if (!c) return false;
    const started = this.player.avatar.sip(() => {
      if (this.consuming !== c) return;
      c.left -= 1;
      if (c.style === 'food') {
        // Each bite makes the pastry a little smaller.
        const held = this.player.avatar.heldObject;
        held?.scale.multiplyScalar(0.8);
      }
      if (c.left <= 0) this.finishConsuming(true);
      else {
        const gap = this.working ? FOCUS_SIP_GAP : SIP_GAP;
        c.nextAt = performance.now() + (gap[0] + Math.random() * gap[1]) * 1000;
        if (this.sipBreak?.phase === 'sip') this.sipBreak = { phase: 'settle', at: performance.now() + BREAK_SETTLE * 1000 };
        this.emitHolding();
      }
    });
    if (started) this.emitHolding();
    return started;
  }

  private finishConsuming(finished: boolean) {
    const c = this.consuming;
    if (!c) return;
    const obj = this.player.avatar.hold(null) ?? this.parked;
    this.parked = null;
    this.consuming = null;
    this.sipBreak = null;
    obj?.removeFromParent();
    // Empty glasses are left on the table; finished snacks are gone.
    if (obj && c.style === 'drink' && this.seated?.surface) {
      obj.position.copy(this.tableSpot(this.seated));
      obj.rotation.set(0, 0, 0);
      this.scene.add(obj);
      this.servedItems.push(obj);
      if (this.servedItems.length > 4) this.servedItems.shift()?.removeFromParent();
    }
    if (finished) {
      const msg = c.style === 'drink' ? `You finished your ${c.item.name.en.toLowerCase()}. Bssaha!` : `That ${c.item.name.en.toLowerCase()} was delicious. Bssaha!`;
      if (getState().focus) this.laterToasts.push(msg);
      else actions.toast(msg);
    }
    this.emitHolding();
  }

  /** Where the player's cup goes on the table: to the sitter's right, clear of any laptop there. */
  private tableSpot(seat: Seat) {
    const reach = seat.surface?.reach ?? 0.4;
    const fx = Math.sin(seat.facing);
    const fz = Math.cos(seat.facing);
    const front = { x: seat.x + fx * reach, z: seat.z + fz * reach };
    // The sitter's right is (-fz, fx).
    let side = 0.16;
    const own = this.seatLaptops.get(this.player.avatar)?.position;
    const laptop = own ?? this.staticLaptops.find((l) => Math.hypot(l.x - front.x, l.z - front.z) < LAPTOP_CLEARANCE);
    if (laptop) {
      const laptopSide = (laptop.x - seat.x) * -fz + (laptop.z - seat.z) * fx;
      side = Math.max(side, laptopSide + this.laptopHalfWidth + 0.07);
    }
    return new THREE.Vector3(front.x - fz * side, seat.surface?.height ?? 0.5, front.z + fx * side);
  }

  private updateConsuming() {
    if (!getState().focus && this.laterToasts.length) {
      for (const msg of this.laterToasts) actions.toast(msg);
      this.laterToasts = [];
    }
    const c = this.consuming;
    if (!c) return;
    const now = performance.now();
    const av = this.player.avatar;
    if (!this.working) {
      // Not working (any more): pick the cup back up and carry on at the normal pace.
      this.sipBreak = null;
      if (this.parked) {
        av.hold(this.parked, c.style);
        this.parked = null;
        c.nextAt = now + 1500;
        this.emitHolding();
      }
      if (!av.sipping && now >= c.nextAt) this.takeSip();
      return;
    }
    // Working: the cup waits on the table; now and then pause, take one sip and put it back.
    const b = this.sipBreak;
    if (!b) {
      if (!this.parked && !av.sipping) {
        const obj = av.hold(null);
        if (obj) this.parkOnTable(obj);
        this.emitHolding();
      } else if (this.parked && now >= c.nextAt) {
        av.hold(this.parked, c.style);
        this.parked = null;
        this.sipBreak = { phase: 'reach', at: now + BREAK_REACH * 1000 };
        this.emitHolding();
      }
    } else if (b.phase === 'reach' && now >= b.at) {
      b.phase = 'sip';
      if (!this.takeSip()) this.sipBreak = { phase: 'settle', at: now };
    } else if (b.phase === 'settle' && now >= b.at) {
      this.sipBreak = null;
      const obj = av.hold(null);
      if (obj) this.parkOnTable(obj);
      this.emitHolding();
    }
  }

  private emitHolding() {
    const c = this.consuming;
    this.emit({
      holding: c
        ? {
            name: c.item.name.en,
            image: c.item.image,
            verb: c.style === 'drink' ? 'sip' : 'bite',
            left: c.left,
            total: c.total,
            sipping: this.player.avatar.sipping,
            parked: !!this.parked,
          }
        : null,
    });
  }

  private updateRegularSips() {
    const now = performance.now();
    for (const r of this.regulars) {
      if (!r.avatar.holding || now < r.nextSip) continue;
      r.avatar.sip();
      r.nextSip = now + 9000 + Math.random() * 14000;
    }
  }

  private updateQahwaji(dt: number) {
    const q = this.qahwaji;
    const moving = this.followPath(q, dt, false);
    q.avatar.root.position.set(q.pos.x, 0, q.pos.z);
    q.avatar.root.rotation.y = q.heading;
    if (moving) q.avatar.play('walk');
    else if (this.qState === 'idle') q.avatar.play('idle');

    if (this.qState === 'brewing') {
      const order = getState().orders.find((o) => o.id === this.activeOrder);
      if (!order) return void (this.qState = 'idle');
      if (Date.now() >= order.readyAt && !q.path.length) {
        actions.setOrderStatus(order.id, 'delivering');
        this.qState = 'delivering';
        const item = MENU_BY_ID.get(order.item);
        const carried = this.makeHeldItem(item);
        if (carried) q.avatar.hold(carried, item?.kind === 'snack' ? 'food' : 'drink');
        const seat = this.seated;
        const dest = seat ? seat.exit : this.player.pos;
        this.walkTo(q, { x: dest.x + 0.35, z: dest.z + 0.35 }, () => this.serve(order));
      }
    }
  }

  private serve(order: Order) {
    const q = this.qahwaji;
    const item = MENU_BY_ID.get(order.item);
    q.heading = Math.atan2(this.player.pos.x - q.pos.x, this.player.pos.z - q.pos.z);
    q.avatar.play('talk');
    // Hand the order over: it moves from the qahwaji's hand into the player's.
    const obj = q.avatar.hold(null) ?? this.makeHeldItem(item);
    if (item && obj) this.startConsuming(item, obj);
    actions.setOrderStatus(order.id, 'served');
    actions.toast(`Bssaha! Your ${item?.name.en.toLowerCase() ?? 'order'} is served.`);
    setTimeout(() => {
      this.qState = 'returning';
      this.walkTo(q, { x: 17.5, z: 0.85 }, () => {
        q.heading = 0;
        this.qState = 'idle';
        this.activeOrder = null;
        this.syncOrders();
      });
    }, 2200);
  }

  // ---------------------------------------------------------------- loop
  private loop = () => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.tick(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private tick(dt: number) {
    // moveWalker sets the real speed of whoever moves during this tick.
    this.player.speed = 0;
    this.qahwaji.speed = 0;
    this.updatePlayer(dt);
    this.updateQahwaji(dt);
    this.updateConsuming();
    this.updateRegularSips();
    // A walker that didn't move this tick starts its next walk from START_PACE again.
    for (const w of [this.player, this.qahwaji]) if (!w.speed) w.pace = SPEED * START_PACE;
    this.player.avatar.update(dt, this.player.speed);
    this.qahwaji.avatar.update(dt, this.qahwaji.speed);
    for (const r of this.regulars) r.avatar.update(dt);

    // Doors swing towards their open/closed angle.
    for (const [id, leaves] of this.parts.doorLeaves) {
      const target = this.doorOpen.get(id) ? 1 : 0;
      const a = this.doorAngle.get(id)! + (target - this.doorAngle.get(id)!) * Math.min(1, dt * 6);
      this.doorAngle.set(id, a);
      const swing = this.doorSwing.get(id)!;
      for (const l of leaves) l.rotation.y = (l.userData.side as number) * swing * DOOR_SWING * a;
    }
    // Close doors automatically once nobody is near them.
    for (const d of this.world.doors)
      if (this.doorOpen.get(d.id) && Math.hypot(d.x - this.player.pos.x, d.z - this.player.pos.z) > 4 && Math.hypot(d.x - this.qahwaji.pos.x, d.z - this.qahwaji.pos.z) > 4)
        this.doorOpen.set(d.id, false);

    // Fountain shimmer.
    const t = performance.now() / 1000;
    for (const w of this.parts.water) w.position.y = Math.sin(t * 2) * 0.004;

    // Camera: follow the player (unless free), orbit at yaw/pitch, zoom easing.
    const p = this.player.pos;
    if (!getState().ui.freeCam) this.camTarget.lerp(new THREE.Vector3(p.x, 0, p.z), Math.min(1, dt * 4));
    const cp = Math.cos(this.camPitch);
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * cp * CAM_DIST,
      this.camTarget.y + Math.sin(this.camPitch) * CAM_DIST,
      this.camTarget.z + Math.cos(this.camYaw) * cp * CAM_DIST,
    );
    this.camera.lookAt(this.camTarget);
    this.updateWallFade(dt);
    this.whiteboards?.update(this.player.pos, this.camYaw);
    if (Math.abs(this.viewHeight - this.desiredViewHeight) > 0.01) {
      this.viewHeight += (this.desiredViewHeight - this.viewHeight) * Math.min(1, dt * 8);
      this.applyProjection();
    }

    // Occasional chatter from regulars.
    this.chatTimer -= dt;
    if (this.chatTimer <= 0) {
      this.chatTimer = 25 + Math.random() * 35;
      const r = this.regulars[Math.floor(Math.random() * this.regulars.length)];
      if (r) actions.npcSay(r.name, NPC_LINES[Math.floor(Math.random() * NPC_LINES.length)]);
    }
    actions.tickFocus();
    this.updateStatus();
  }

  private lastStatusAt = 0;
  private updateStatus() {
    const now = performance.now();
    if (now - this.lastStatusAt < 120) return;
    this.lastStatusAt = now;
    const p = this.player.pos;
    let prompt: string | null = null;
    if (this.seated) prompt = 'E · Stand up';
    else if (this.nearestFreeSeat(p, 1.1)) prompt = 'E · Sit down';
    else {
      const d = this.nearestDoor(p, 1.8);
      if (d) prompt = this.doorOpen.get(d.id) ? 'E · Close door' : 'E · Open door';
    }
    const here = this.world.zoneAt(p);
    const zone = here?.name ?? null;
    const shareZone = here && this.whiteboards?.has(here.id) ? here.id : null;
    const people = [
      { name: `${this.name} (you)`, x: p.x, z: p.z, zone },
      ...this.regulars.map((r) => ({ name: r.name, x: r.seat.x, z: r.seat.z, zone: this.world.zoneAt(r.seat)?.name ?? null })),
      { name: 'Qahwaji', x: this.qahwaji.pos.x, z: this.qahwaji.pos.z, zone: 'The Café' },
    ];
    this.emit({ prompt, zone, seated: !!this.seated, player: { ...p }, people, shareZone });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.unsub?.();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.whiteboards?.dispose();
    this.renderer.dispose();
  }

  /** Put a screen-share stream on the whiteboard in `zoneId` (null: back to the idle board). */
  /** Volume (0..1 gain) of shared-screen sound playing from the whiteboards. */
  setShareVolume(gain: number) {
    this.whiteboards?.setVolume(gain);
  }

  shareOnWhiteboard(zoneId: string, stream: MediaStream | null): ShareAudio {
    return this.whiteboards?.set(zoneId, stream) ?? 'none';
  }
}
