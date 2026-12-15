/** Café ambience: a looping music track, faded in and out with the sound toggle. */
const TRACK_URL = `${import.meta.env.BASE_URL}audio/kahwaji-ambience.mp3`;
/** Background level: present but under conversation and shared-screen sound. */
const VOLUME = 0.35;
const FADE_MS = 1200;

export class Ambience {
  private audio: HTMLAudioElement | null = null;
  private fade = 0;
  private wanted = false;
  /** Waiting for a click / key press because the browser blocked autoplay. */
  private unlock: (() => void) | null = null;

  start() {
    this.wanted = true;
    const a = (this.audio ??= this.createAudio());
    a.play()
      .then(() => this.fadeTo(VOLUME))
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
    const from = a.volume;
    const t0 = performance.now();
    this.fade = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      a.volume = from + (target - from) * k;
      if (k < 1) return;
      clearInterval(this.fade);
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
