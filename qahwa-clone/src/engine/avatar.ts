import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PALETTE, type AvatarLook } from '../data/catalog';
import { ASSETS, loadGltf } from './kit';
import { nameTagSprite } from './textures';

/** How quickly the arm blends into / out of the holding pose (1/s). */
const HOLD_EASE = 5;
/** One sip: lift (27%), hold at the lips (46%), lower (27%). */
const SIP_SECONDS = 2.6;

export type HoldStyle = 'drink' | 'food';

/** Roll (rad) about the finger axis between the measured thumb direction and 'thumb up'. */
const HAND_ROLL = Math.PI / 2;
/** Wrist joint to the middle of the palm, along the fingers (m). */
const WRIST_TO_PALM = 0.075;
/** Palm surface to the held object's centre (roughly a tea glass radius, m). */
const PALM_TO_CENTRE = 0.035;
/** Half the height of a tea glass: the holder origin is the object's base. */
const HELD_HALF_HEIGHT = 0.04;
/**
 * Fallback ground speed (m/s) of the walk clip at 1x, from the original. Each rig's real value is
 * measured on load (it varies with stride length after height normalisation).
 */
const WALK_CLIP_SPEED = 1.35;
/** A foot within this height of its lowest point is treated as planted. */
const PLANTED_EPS = 0.02;
const WALK_RATE_MIN = 0.6;
const WALK_RATE_MAX = 2.4;
/** Samples per clip when measuring the average hip drift of standing clips. */
const DRIFT_SAMPLES = 16;

interface ArmRig {
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  hand: THREE.Object3D;
  /** Finger / thumb roots, used to measure and set the hand's orientation. */
  index: THREE.Object3D | null;
  thumb: THREE.Object3D | null;
  chest: THREE.Object3D;
  head: THREE.Object3D;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _t1 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _t3 = new THREE.Vector3();
const _t4 = new THREE.Vector3();
const _f = new THREE.Vector3();
const _th = new THREE.Vector3();
const _pn = new THREE.Vector3();

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 0 → 1 → 0 over a sip, with a pause at the lips. */
function sipCurve(p: number) {
  if (p <= 0 || p >= 1) return 0;
  if (p < 0.27) return smooth(p / 0.27);
  if (p > 0.73) return smooth((1 - p) / 0.27);
  return 1;
}

function findArmRig(model: THREE.Object3D): ArmRig | null {
  const find = (re: RegExp) => {
    let hit: THREE.Object3D | null = null;
    model.traverse((o) => {
      if (!hit && (o as THREE.Bone).isBone && re.test(o.name)) hit = o;
    });
    return hit as THREE.Object3D | null;
  };
  const upper = find(/RightArm$/);
  const lower = find(/RightForeArm$/);
  const hand = find(/RightHand$/);
  const chest = find(/Spine2$/) ?? find(/Spine1$/);
  const head = find(/Head$/);
  if (!upper || !lower || !hand || !chest || !head) return null;
  return { upper, lower, hand, chest, head, index: find(/RightHandIndex1$/), thumb: find(/RightHandThumb1$/) };
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qw = new THREE.Quaternion();
const _qp = new THREE.Quaternion();

/** Rotate `bone` (in world space) so the direction towards `child` points at `goal`. */
function aimBone(bone: THREE.Object3D, child: THREE.Object3D, goal: THREE.Vector3) {
  const origin = bone.getWorldPosition(_a);
  const from = child.getWorldPosition(_b).sub(origin).normalize();
  const to = _c.copy(goal).sub(origin).normalize();
  _q.setFromUnitVectors(from, to);
  bone.getWorldQuaternion(_qw);
  bone.parent!.getWorldQuaternion(_qp);
  bone.quaternion.copy(_qp.invert().multiply(_q.multiply(_qw)));
  bone.updateMatrixWorld(true);
}

const _s = new THREE.Vector3();
const _e = new THREE.Vector3();
const _h = new THREE.Vector3();
const _tw = new THREE.Vector3();
const _pw = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _el = new THREE.Vector3();

/**
 * Analytic two-bone IK: place the hand at `targetRoot` (root space), bending the elbow towards
 * `poleRoot` (a root-space direction).
 */
function solveTwoBoneIk(root: THREE.Object3D, arm: ArmRig, targetRoot: THREE.Vector3, poleRoot: THREE.Vector3) {
  const s = arm.upper.getWorldPosition(_s);
  const e = arm.lower.getWorldPosition(_e);
  const h = arm.hand.getWorldPosition(_h);
  const a = s.distanceTo(e);
  const b = e.distanceTo(h);
  const target = root.localToWorld(_tw.copy(targetRoot));
  const dir = _dir.copy(target).sub(s);
  const d = Math.min(Math.max(dir.length(), Math.abs(a - b) + 1e-3), a + b - 1e-3);
  dir.normalize();
  target.copy(s).addScaledVector(dir, d);
  // Elbow sits on the circle where both bone lengths meet, on the pole side.
  const along = (a * a - b * b + d * d) / (2 * d);
  const up = Math.sqrt(Math.max(0, a * a - along * along));
  const pole = _pw.copy(poleRoot).transformDirection(root.matrixWorld);
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = _el.copy(s).addScaledVector(dir, along).addScaledVector(pole, up);
  aimBone(arm.upper, arm.lower, elbow);
  aimBone(arm.lower, arm.hand, target);
}

const _m1 = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _hw = new THREE.Vector3();
const _qr = new THREE.Quaternion();
const _qh = new THREE.Quaternion();
const _qpar = new THREE.Quaternion();
const _qanim = new THREE.Quaternion();

/** Orthonormal basis (as a rotation matrix) from a primary and a secondary direction. */
function basis(m: THREE.Matrix4, primary: THREE.Vector3, secondary: THREE.Vector3) {
  _x.copy(primary).normalize();
  _z.crossVectors(_x, secondary).normalize();
  _y.crossVectors(_z, _x);
  return m.makeBasis(_x, _y, _z);
}

/**
 * Turn the hand so the fingers (wrist → index root) follow `fingersRoot` and the thumb side
 * follows `thumbRoot` (both root-space directions). Measured from the bones themselves, so it
 * does not depend on the rig's local axis conventions. `weight` blends from the animated pose.
 */
function orientHand(root: THREE.Object3D, arm: ArmRig, fingersRoot: THREE.Vector3, thumbRoot: THREE.Vector3, weight: number) {
  const hand = arm.hand;
  const wrist = hand.getWorldPosition(_hw);
  const curF = arm.index!.getWorldPosition(_a).sub(wrist);
  const curT = arm.thumb!.getWorldPosition(_b).sub(wrist);
  const current = basis(_m1, curF, curT);
  const wantF = _c.copy(fingersRoot).transformDirection(root.matrixWorld);
  const wantT = _e.copy(thumbRoot).transformDirection(root.matrixWorld);
  const wanted = basis(_m2, wantF, wantT);
  // World-space delta taking the current hand frame onto the wanted one.
  _qr.setFromRotationMatrix(wanted.multiply(current.transpose()));
  hand.getWorldQuaternion(_qh);
  hand.parent!.getWorldQuaternion(_qpar);
  _qanim.copy(hand.quaternion);
  hand.quaternion.copy(_qpar.invert().multiply(_qr.multiply(_qh)));
  if (weight < 1) hand.quaternion.copy(_qanim.slerp(hand.quaternion, weight));
  hand.updateMatrixWorld(true);
}

/** Distance from the seat surface up to the hip joint when seated. */
const HIP_ABOVE_SEAT = 0.09;
const SEATED_CLIPS = ['sit', 'type', 'chat', 'chat2'] as const;

export type AnimName = 'idle' | 'walk' | 'sit' | 'type' | 'chat' | 'chat2' | 'machine' | 'shelf' | 'talk' | 'look';

const TARGET_HEIGHT = 1.72;

function modelFor(look: AvatarLook): string {
  if (look.body === 'female') return ASSETS.personF;
  return look.person % 2 === 0 ? ASSETS.personM : ASSETS.personM2;
}

/** Skinned person with recoloured outfit, an animation mixer and a floating name tag. */
export class Avatar {
  readonly root = new THREE.Group();
  private mixer!: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  currentName: string | null = null;
  private tag: THREE.Sprite | null = null;
  /** Hip position (in root space) mid-way through each seated clip, used to sit on real seat heights. */
  private hips = new Map<AnimName, THREE.Vector3>();
  /** Average horizontal hip offset (root space) of each standing clip, cancelled while it plays. */
  private drift = new Map<AnimName, THREE.Vector2>();
  private model: THREE.Object3D | null = null;
  /** Measured ground speed (m/s) of this rig's walk clip at 1x playback. */
  private walkClipSpeed = WALK_CLIP_SPEED;
  private modelBase = new THREE.Vector3();
  /** Right-arm chain used to hold things; null when the rig has no Mixamo arm bones. */
  private arm: ArmRig | null = null;
  /** Parent for a held object, positioned at the right palm each frame (root space). */
  private holder = new THREE.Group();
  private held: THREE.Object3D | null = null;
  private heldStyle: HoldStyle = 'drink';
  /** 0 = arm fully animated, 1 = arm fully posed for holding. Eased towards `holdGoal`. */
  private holdBlend = 0;
  private sipTime = -1;
  private sipDone: (() => void) | null = null;

  static async create(look: AvatarLook | 'qahwaji', name?: string, accent = false): Promise<Avatar> {
    const a = new Avatar();
    await a.init(look, name, accent);
    return a;
  }

  private async init(look: AvatarLook | 'qahwaji', name?: string, accent = false) {
    const gltf = await loadGltf(look === 'qahwaji' ? ASSETS.qahwaji : modelFor(look));
    const model = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;

    // Normalise height so every rig stands ~1.72m tall with feet on y=0.
    model.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(model, true);
    const h = bbox.max.y - bbox.min.y;
    if (h > 0.01) {
      const s = TARGET_HEIGHT / h;
      model.scale.multiplyScalar(s);
      model.position.y -= bbox.min.y * s;
    }

    model.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (look !== 'qahwaji') {
          const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => recolor(m, look));
          o.material = Array.isArray(o.material) ? mats : mats[0];
        }
      }
    });
    this.root.add(model);
    this.model = model;
    this.modelBase.copy(model.position);

    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));

    this.measureHips(model);
    this.arm = findArmRig(model);
    this.root.add(this.holder);

    if (name) {
      this.tag = nameTagSprite(name, accent);
      this.tag.position.y = TARGET_HEIGHT + 0.35;
      this.root.add(this.tag);
    }
    this.play('idle', 0);
  }

  /** Sample the Hips bone half-way through each seated clip (as the original does). */
  private measureHips(model: THREE.Object3D) {
    let hipBone: THREE.Object3D | null = null;
    model.traverse((o) => {
      if (!hipBone && /hips$/i.test(o.name)) hipBone = o;
    });
    if (!hipBone || !this.mixer) return;
    const bone: THREE.Object3D = hipBone;
    for (const name of SEATED_CLIPS) {
      const action = this.actions.get(name);
      if (!action) continue;
      this.mixer.stopAllAction();
      action.reset().play();
      action.time = action.getClip().duration * 0.5;
      this.mixer.update(0);
      this.root.updateMatrixWorld(true);
      this.hips.set(name, this.root.worldToLocal(bone.getWorldPosition(new THREE.Vector3())));
    }
    // Standing clips: average the hips' horizontal drift over the whole clip, so it can be
    // cancelled and the body stays centred over the walker's actual position.
    for (const [name, action] of this.actions) {
      if ((SEATED_CLIPS as readonly string[]).includes(name)) continue;
      this.mixer.stopAllAction();
      action.reset().play();
      const duration = action.getClip().duration;
      const sum = new THREE.Vector2();
      for (let i = 0; i < DRIFT_SAMPLES; i++) {
        action.time = (duration * i) / DRIFT_SAMPLES;
        this.mixer.update(0);
        this.root.updateMatrixWorld(true);
        const p = this.root.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
        sum.x += p.x;
        sum.y += p.z;
      }
      this.drift.set(name as AnimName, sum.divideScalar(DRIFT_SAMPLES));
    }
    this.measureWalkSpeed(model);
    this.mixer.stopAllAction();
  }

  /**
   * The walk clip is in place: a planted foot slides backwards (root -Z) at exactly the ground
   * speed the clip was animated for. Measure that so playback can be matched to real movement.
   */
  private measureWalkSpeed(model: THREE.Object3D) {
    const walk = this.actions.get('walk');
    if (!walk || !this.mixer) return;
    const feet: THREE.Object3D[] = [];
    model.traverse((o) => {
      if (/(left|right)foot$/i.test(o.name)) feet.push(o);
    });
    if (feet.length < 2) return;
    this.mixer.stopAllAction();
    walk.reset().play();
    const dt = 1 / 120;
    const steps = Math.ceil(walk.getClip().duration / dt);
    const tracks = feet.map(() => [] as THREE.Vector3[]);
    for (let i = 0; i <= steps; i++) {
      this.mixer.update(i === 0 ? 0 : dt);
      this.root.updateMatrixWorld(true);
      feet.forEach((f, k) => tracks[k].push(this.root.worldToLocal(f.getWorldPosition(new THREE.Vector3()))));
    }
    const speeds: number[] = [];
    for (const tr of tracks) {
      const floor = Math.min(...tr.map((v) => v.y)) + PLANTED_EPS;
      for (let i = 1; i < tr.length; i++) if (tr[i].y < floor && tr[i - 1].y < floor) speeds.push((tr[i - 1].z - tr[i].z) / dt);
    }
    if (speeds.length < 8) return;
    speeds.sort((a, b) => a - b);
    const median = speeds[speeds.length >> 1];
    if (median > 0.3 && median < 3) this.walkClipSpeed = median;
    walk.reset();
  }

  /**
   * Root offset that puts the hips of `clip` on a seat `seatHeight` metres high: `y` is the root
   * height, `z` the shift along the avatar's facing. Null when the clip was not measured.
   */
  seatOffset(clip: AnimName, seatHeight: number): { y: number; z: number } | null {
    const h = this.hips.get(clip);
    return h ? { y: seatHeight + HIP_ABOVE_SEAT - h.y, z: -h.z } : null;
  }

  has(name: AnimName) {
    return this.actions.has(name);
  }

  play(name: AnimName, fade = 0.25) {
    if (this.currentName === name) return;
    const next = this.actions.get(name) ?? this.actions.get('idle');
    if (!next) return;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (this.current && this.current !== next) this.current.fadeOut(fade);
    this.current = next;
    this.currentName = name;
  }

  setTagY(y: number) {
    if (this.tag) this.tag.position.y = y;
  }

  /** True while an object is held in the right hand. */
  get holding() {
    return this.held !== null;
  }

  /** The object currently in hand, still attached (null when empty). */
  get heldObject() {
    return this.held;
  }

  get sipping() {
    return this.sipTime >= 0;
  }

  /**
   * Put `obj` in the right hand (or empty the hand with null). Returns the previously held
   * object, detached, so it can be handed over or set down.
   */
  hold(obj: THREE.Object3D | null, style: HoldStyle = 'drink'): THREE.Object3D | null {
    const prev = this.held;
    if (prev) this.holder.remove(prev);
    this.held = obj;
    this.heldStyle = style;
    if (obj) {
      obj.position.set(0, 0, 0);
      obj.rotation.set(0, 0, 0);
      this.holder.add(obj);
    }
    if (!obj) this.cancelSip();
    return prev;
  }

  /** Raise the held object to the mouth and back. `onDone` fires once it is lowered again. */
  sip(onDone?: () => void): boolean {
    if (!this.held || this.sipping || !this.arm) return false;
    this.sipTime = 0;
    this.sipDone = onDone ?? null;
    return true;
  }

  private cancelSip() {
    this.sipTime = -1;
    this.sipDone = null;
  }

  /**
   * Advance animation. `speed` is the walker's real ground speed in m/s: the walk clip's playback
   * rate follows it so the feet keep pace with the floor instead of sliding ("moonwalking").
   */
  update(dt: number, speed = 0) {
    const walk = this.actions.get('walk');
    if (walk && speed > 0) walk.timeScale = THREE.MathUtils.clamp(speed / this.walkClipSpeed, WALK_RATE_MIN, WALK_RATE_MAX);
    this.mixer?.update(dt);
    this.cancelDrift();
    this.updateHold(dt);
  }

  /** Offset the model by the blend-weighted average hip drift of the standing clips playing. */
  private cancelDrift() {
    if (!this.model) return;
    let x = 0;
    let z = 0;
    for (const [name, action] of this.actions) {
      const d = this.drift.get(name as AnimName);
      const w = d && action.isRunning() ? action.getEffectiveWeight() : 0;
      if (!w) continue;
      x += d!.x * w;
      z += d!.y * w;
    }
    this.model.position.set(this.modelBase.x - x, this.modelBase.y, this.modelBase.z - z);
  }

  /** Layer the holding / sipping pose on top of whatever clip is playing. */
  private updateHold(dt: number) {
    const goal = this.held ? 1 : 0;
    this.holdBlend += (goal - this.holdBlend) * Math.min(1, dt * HOLD_EASE);
    if (Math.abs(goal - this.holdBlend) < 0.002) this.holdBlend = goal;
    let sip = 0;
    if (this.sipTime >= 0) {
      this.sipTime += dt;
      sip = sipCurve(this.sipTime / SIP_SECONDS);
      if (this.sipTime >= SIP_SECONDS) {
        const done = this.sipDone;
        this.cancelSip();
        done?.();
      }
    }
    const arm = this.arm;
    if (!arm || this.holdBlend <= 0) {
      this.holder.visible = !!this.held;
      return;
    }

    this.root.updateWorldMatrix(true, true);
    const toRoot = (o: THREE.Object3D, v: THREE.Vector3) => this.root.worldToLocal(o.getWorldPosition(v));
    const shoulder = toRoot(arm.upper, _v1);
    const chest = toRoot(arm.chest, _v2);
    const head = toRoot(arm.head, _v3);
    const hand = toRoot(arm.hand, _v4);
    const side = Math.sign(shoulder.x) || -1;

    // Where the held object's centre should be (root space): in front of the chest at rest,
    // at the lips mid-sip. Fingers point forward and in at rest, across the face when sipping;
    // the thumb stays up, so the palm faces the object (medially, or towards the face).
    const cup = _t1.lerpVectors(_t2.set(side * 0.1, chest.y - 0.14, chest.z + 0.3), _t3.set(head.x, head.y + 0.02, head.z + 0.15), sip);
    const fingers = _f.lerpVectors(_t2.set(-side * 0.45, 0, 0.9), _t3.set(-side * 0.9, 0, 0.42), sip).normalize();
    // The thumb root sits on the palm side as well as the thumb side, so roll the measured
    // thumb direction about the fingers to bring the palm round to face the object.
    const thumb = _th.set(0, 1, 0).applyAxisAngle(fingers, -side * ((globalThis as { __holdRoll?: number }).__holdRoll ?? HAND_ROLL));
    const palm = _pn.crossVectors(thumb, fingers).multiplyScalar(-side).normalize();
    // Wrist target = object centre minus the palm offset, blended with the animated hand.
    const wrist = _t4.copy(cup).addScaledVector(palm, -PALM_TO_CENTRE).addScaledVector(fingers, -WRIST_TO_PALM);
    const w = smooth(this.holdBlend);
    wrist.lerpVectors(hand, wrist, w);
    solveTwoBoneIk(this.root, arm, wrist, _t2.set(side * 0.7, -1, -0.5));
    if (arm.index && arm.thumb) orientHand(this.root, arm, fingers, thumb, w);

    // The object sits upright in the palm (origin at its base), tipping towards the lips mid-sip.
    this.root.updateWorldMatrix(false, true);
    toRoot(arm.hand, this.holder.position)
      .addScaledVector(fingers, WRIST_TO_PALM)
      .addScaledVector(palm, PALM_TO_CENTRE)
      .add(_t3.set(0, -((this.held?.userData.halfHeight as number | undefined) ?? HELD_HALF_HEIGHT), 0));
    const tilt = this.heldStyle === 'drink' ? 1.0 : 0.25;
    this.holder.rotation.set(-tilt * sip, 0, 0);
    this.holder.visible = !!this.held;
  }

  dispose() {
    this.root.removeFromParent();
    this.mixer?.stopAllAction();
  }
}

function recolor(m: THREE.Material, look: AvatarLook): THREE.Material {
  const name = m.name;
  const color =
    name === 'shirt'
      ? PALETTE.shirt[look.shirt]
      : name === 'pants'
        ? PALETTE.pants[look.pants]
        : name === 'skin'
          ? PALETTE.skin[look.skin]
          : name === 'hair'
            ? PALETTE.hair[look.hair]
            : null;
  if (color == null || !(m instanceof THREE.MeshStandardMaterial)) return m;
  const c = m.clone();
  // Keep any baked detail texture but tint it toward the chosen colour.
  c.color.setHex(color);
  if (c.map) c.color.multiplyScalar(1.4);
  return c;
}
