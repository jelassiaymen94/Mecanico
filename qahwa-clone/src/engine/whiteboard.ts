import * as THREE from 'three';
import { DIMS as D } from '../world/dims';
import type { CafeWorld } from '../world/types';

/** Canvas resolution for the idle message, keeping the board's aspect ratio. */
const TEX_W = 1024;
const TEX_H = Math.round((TEX_W * D.whiteboard.h) / D.whiteboard.w);
const FONT = '"Bricolage Grotesque Variable", "Readex Pro Variable", system-ui, sans-serif';
/** The board's white face is 6 cm proud of the wall; the screen sits just in front of it. */
const FACE_Z = 0.062;
/** Shared sound: full volume within this many metres of the board, then fading with distance. */
const AUDIO_REF_DISTANCE = 2.5;
const AUDIO_ROLLOFF = 1.2;
const EAR_HEIGHT = 1.6;

/**
 * Where a share's sound plays: `room` (from the board, positional), `device` (captured audio the
 * browser couldn't take off your speakers, so it keeps playing there and isn't doubled), `none`.
 */
export type ShareAudio = 'room' | 'device' | 'none';

interface Board {
  zoneId: string;
  zoneName: string;
  /** Full-board plane: the idle message, or a dark backdrop behind a stream. */
  surface: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** Letterboxed video plane (unit quad, scaled to the stream's aspect). */
  video: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  element: HTMLVideoElement | null;
  stream: MediaStream | null;
  /** Board centre in world space, a little in front of the face: where its sound comes from. */
  speaker: THREE.Vector3;
  audio: { source: MediaStreamAudioSourceNode; panner: PannerNode } | null;
}

/**
 * The whiteboards double as shared screens: anyone in the room can put a screen-share
 * stream on the board, and everyone in the room watches it there.
 */
export class Whiteboards {
  readonly root = new THREE.Group();
  private boards: Board[] = [];
  /** Idle messages, one per room name. */
  private idleTextures = new Map<string, THREE.CanvasTexture>();
  private audioCtx: AudioContext | null = null;
  /** All boards' sound goes through this, for the shared-screen volume slider. */
  private out: GainNode | null = null;
  private gain = 1;

  constructor(world: CafeWorld) {
    const { w, h, bottom } = D.whiteboard;
    for (const item of world.def.furniture) {
      if (item.type !== 'whiteboard') continue;
      const zone = world.zoneAt(item);
      if (!zone) continue;
      const zoneId = zone.id;
      const g = new THREE.Group();
      g.position.set(item.x, 0, item.z);
      g.rotation.y = ((item.rotation ?? 0) * Math.PI) / 2;
      const surface = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ toneMapped: false }));
      surface.position.set(0, bottom + h / 2, FACE_Z);
      const video = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
      video.position.set(0, bottom + h / 2, FACE_Z + 0.002);
      video.visible = false;
      g.add(surface, video);
      this.root.add(g);
      g.updateMatrixWorld(true);
      const speaker = new THREE.Vector3(0, bottom + h / 2, FACE_Z + 0.3).applyMatrix4(g.matrixWorld);
      const board: Board = { zoneId, zoneName: zone.name, surface, video, element: null, stream: null, speaker, audio: null };
      this.showIdle(board);
      this.boards.push(board);
    }
  }

  /** Zones that have a board to share on. */
  zones(): string[] {
    return this.boards.map((b) => b.zoneId);
  }

  has(zoneId: string | null): boolean {
    return !!zoneId && this.boards.some((b) => b.zoneId === zoneId);
  }

  /**
   * Show `stream` on the board(s) in `zoneId`, or go back to the idle message with null.
   * Returns where the stream's sound ends up.
   */
  set(zoneId: string, stream: MediaStream | null): ShareAudio {
    let audio: ShareAudio = 'none';
    for (const b of this.boards) {
      if (b.zoneId !== zoneId) continue;
      if (b.stream !== stream) {
        this.clear(b);
        if (stream) this.showStream(b, stream);
        else this.showIdle(b);
      }
      if (b.audio) audio = 'room';
      else if (stream?.getAudioTracks().length) audio = 'device';
    }
    return audio;
  }

  /** Shared-screen volume (0..1 gain) for sound playing from the boards. */
  setVolume(gain: number) {
    this.gain = Math.min(1, Math.max(0, gain));
    if (this.out && this.audioCtx) this.out.gain.setTargetAtTime(this.gain, this.audioCtx.currentTime, 0.03);
  }

  /** Hear boards from the player's position, with left/right matching the camera's view. */
  update(ear: { x: number; z: number }, camYaw: number) {
    const ctx = this.audioCtx;
    if (!ctx || !this.boards.some((b) => b.audio)) return;
    const l = ctx.listener;
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const t = ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(ear.x, t, 0.05);
      l.positionY.setTargetAtTime(EAR_HEIGHT, t, 0.05);
      l.positionZ.setTargetAtTime(ear.z, t, 0.05);
      l.forwardX.setTargetAtTime(fx, t, 0.05);
      l.forwardY.setTargetAtTime(0, t, 0.05);
      l.forwardZ.setTargetAtTime(fz, t, 0.05);
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    } else {
      // Older Safari / Firefox.
      l.setPosition(ear.x, EAR_HEIGHT, ear.z);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  dispose() {
    for (const b of this.boards) {
      this.clear(b);
      b.surface.geometry.dispose();
      b.surface.material.dispose();
      b.video.geometry.dispose();
      b.video.material.dispose();
    }
    for (const t of this.idleTextures.values()) t.dispose();
    this.idleTextures.clear();
    this.audioCtx?.close().catch(() => undefined);
    this.audioCtx = null;
    this.out = null;
    this.boards = [];
    this.root.removeFromParent();
  }

  private clear(b: Board) {
    if (b.audio) {
      b.audio.source.disconnect();
      b.audio.panner.disconnect();
      b.audio = null;
    }
    b.video.material.map?.dispose();
    b.video.material.map = null;
    b.video.visible = false;
    if (b.element) {
      b.element.pause();
      b.element.srcObject = null;
      b.element = null;
    }
    b.stream = null;
  }

  private showIdle(b: Board) {
    let tex = this.idleTextures.get(b.zoneName);
    if (!tex) this.idleTextures.set(b.zoneName, (tex = idleTexture(b.zoneName)));
    b.surface.material.map = tex;
    b.surface.material.color.set(0xffffff);
    b.surface.material.needsUpdate = true;
  }

  private showStream(b: Board, stream: MediaStream) {
    b.surface.material.map = null;
    b.surface.material.color.set(0x15181b);
    b.surface.material.needsUpdate = true;
    const el = document.createElement('video');
    el.muted = true;
    el.playsInline = true;
    el.autoplay = true;
    el.srcObject = stream;
    el.play().catch(() => undefined);
    const tex = new THREE.VideoTexture(el);
    tex.colorSpace = THREE.SRGBColorSpace;
    b.video.material.map = tex;
    b.video.material.needsUpdate = true;
    b.element = el;
    b.stream = stream;
    // Fit the stream inside the board without stretching it.
    const fit = () => {
      if (!el.videoWidth || !el.videoHeight || b.element !== el) return;
      const { w, h } = D.whiteboard;
      const aspect = el.videoWidth / el.videoHeight;
      const vw = Math.min(w, h * aspect);
      b.video.scale.set(vw, vw / aspect, 1);
      b.video.visible = true;
    };
    el.addEventListener('loadedmetadata', fit);
    el.addEventListener('resize', fit);
    this.playInRoom(b, stream);
  }

  /**
   * Captured audio that the browser has taken off your own speakers (Chrome's
   * suppressLocalAudioPlayback for tabs) plays from the board instead. Anything else (whole-screen
   * system audio, other browsers) still plays from its source, so it isn't heard twice.
   */
  private playInRoom(b: Board, stream: MediaStream) {
    const track = stream.getAudioTracks()[0];
    const settings = track?.getSettings() as (MediaTrackSettings & { suppressLocalAudioPlayback?: boolean }) | undefined;
    if (!track || settings?.suppressLocalAudioPlayback !== true) return;
    const ctx = (this.audioCtx ??= new AudioContext());
    ctx.resume().catch(() => undefined);
    if (!this.out) {
      this.out = new GainNode(ctx, { gain: this.gain });
      this.out.connect(ctx.destination);
    }
    const source = ctx.createMediaStreamSource(new MediaStream([track]));
    const panner = new PannerNode(ctx, {
      panningModel: 'HRTF',
      distanceModel: 'inverse',
      refDistance: AUDIO_REF_DISTANCE,
      rolloffFactor: AUDIO_ROLLOFF,
      positionX: b.speaker.x,
      positionY: b.speaker.y,
      positionZ: b.speaker.z,
    });
    source.connect(panner).connect(this.out);
    b.audio = { source, panner };
  }
}

/** A clean whiteboard with a faint doodle and the "share here" hint. */
function idleTexture(roomName: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = TEX_W;
  c.height = TEX_H;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fbfbf8';
    g.fillRect(0, 0, TEX_W, TEX_H);
    const sheen = g.createLinearGradient(0, 0, TEX_W, TEX_H);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(225,232,236,0.35)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, TEX_W, TEX_H);
    // Ghosts of old marker strokes.
    g.strokeStyle = 'rgba(60,79,107,0.07)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(TEX_W * 0.08, TEX_H * 0.82);
    g.bezierCurveTo(TEX_W * 0.2, TEX_H * 0.7, TEX_W * 0.3, TEX_H * 0.95, TEX_W * 0.42, TEX_H * 0.8);
    g.moveTo(TEX_W * 0.7, TEX_H * 0.16);
    g.lineTo(TEX_W * 0.9, TEX_H * 0.12);
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(40,52,70,0.55)';
    g.font = `600 ${Math.round(TEX_H * 0.12)}px ${FONT}`;
    g.fillText('Share your screen here', TEX_W / 2, TEX_H * 0.44);
    g.fillStyle = 'rgba(40,52,70,0.38)';
    g.font = `400 ${Math.round(TEX_H * 0.065)}px ${FONT}`;
    g.fillText(`Press “Share screen” in ${roomName}`, TEX_W / 2, TEX_H * 0.6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
