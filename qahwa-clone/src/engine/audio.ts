/** Café ambience: a looping music track, faded in and out with the sound toggle. */
const TRACK_URL = `${import.meta.env.BASE_URL}audio/kahwaji-ambience.mp3`;
/** Track gain at full slider: keeps the music under conversation and shared-screen sound. */
const MAX_VOLUME = 0.7;
const FADE_MS = 1200;

export class Ambience {
  private audio: HTMLAudioElement | null = null;
  /** Playback level from the volume slider (0..1 gain, before MAX_VOLUME). */
  private level = 0.49;
  private fading = false;
  private fade = 0;
  private wanted = false;
  /** Waiting for a click / key press because the browser blocked autoplay. */
  private unlock: (() => void) | null = null;

  start() {
    this.wanted = true;
    const a = (this.audio ??= this.createAudio());
    a.play()
      .then(() => this.fadeTo(this.target))
      .catch(() => this.waitForGesture());
  }

  /** Fade out and pause; the track picks up where it left off next time. */
  stop() {
    this.wanted = false;
    this.clearUnlock();
    const a = this.audio;
    if (!a || a.paused) return;
    this.fadeTo(0, () => a.pause());
  }

  /** Stop for good (leaving the café). */
  dispose() {
    this.wanted = false;
    this.clearUnlock();
    clearInterval(this.fade);
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio = null;
    }
  }

  /** Set the music level (0..1 gain); applies straight away while playing. */
  setVolume(gain: number) {
    this.level = Math.min(1, Math.max(0, gain));
    const a = this.audio;
    if (a && !a.paused && this.wanted && !this.fading) a.volume = this.target;
  }

  private get target() {
    return this.level * MAX_VOLUME;
  }

  private createAudio() {
    const a = new Audio(TRACK_URL);
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    return a;
  }

  private fadeTo(target: number, done?: () => void) {
    const a = this.audio;
    if (!a) return;
    // A timer rather than animation frames, so the fade also finishes in a background tab.
    clearInterval(this.fade);
    this.fading = true;
    const from = a.volume;
    const t0 = performance.now();
    this.fade = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      // Fading in follows the slider if it moves mid-fade.
      const to = target > 0 ? this.target : 0;
      a.volume = from + (to - from) * k;
      if (k < 1) return;
      clearInterval(this.fade);
      this.fading = false;
      done?.();
    }, 40);
  }

  /** Autoplay was blocked (e.g. sound was left on and the page reloaded): start on the next gesture. */
  private waitForGesture() {
    if (this.unlock) return;
    const go = () => {
      this.clearUnlock();
      if (this.wanted) this.start();
    };
    this.unlock = go;
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
  }

  private clearUnlock() {
    if (!this.unlock) return;
    window.removeEventListener('pointerdown', this.unlock);
    window.removeEventListener('keydown', this.unlock);
    this.unlock = null;
  }
}
