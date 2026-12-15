/** Procedural café ambience (murmur + occasional glass clinks) via WebAudio. No audio files needed. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer = 0;

  start() {
    if (this.ctx) return void this.ctx.resume();
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(ctx.destination);

    // Brown noise shaped into a low room murmur.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 420;
    lp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(lp).connect(g).connect(this.master);
    src.start();

    const clink = () => {
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 2200 + Math.random() * 1800;
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.05, t + 0.005);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(og).connect(this.master);
      o.start(t);
      o.stop(t + 0.4);
      this.timer = window.setTimeout(clink, 2500 + Math.random() * 6000);
    };
    clink();
  }

  stop() {
    clearTimeout(this.timer);
    this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
