import * as THREE from 'three';

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
}

/** Seeded PRNG so textures look identical on every load. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Terracotta herringbone tiles (the Café floor). One texture tile = 2m. */
export function terracottaTexture(): THREE.CanvasTexture {
  // Herringbone terracotta bricks, ported from the original: 64x32 px bricks on a 512 px tile,
  // each drawn with wrap-around copies so the texture repeats seamlessly.
  const [c, g] = canvas(512);
  const r = rng(11);
  g.fillStyle = '#9c7a5c'; // grout
  g.fillRect(0, 0, 512, 512);
  const palette = [
    [184, 108, 70],
    [174, 97, 62],
    [192, 122, 82],
    [165, 90, 58],
    [188, 116, 76],
    [178, 104, 67],
    [158, 84, 55],
    [198, 136, 94],
  ];
  const brick = (x: number, y: number, w: number, h: number) => {
    const [R, G, B] = palette[Math.floor(r() * palette.length)];
    const jitter = Math.floor(r() * 10) - 5;
    for (const ox of [-512, 0, 512])
      for (const oy of [-512, 0, 512]) {
        const bx = x + ox;
        const by = y + oy;
        if (bx > 512 || by > 512 || bx + w < 0 || by + h < 0) continue;
        g.fillStyle = `rgb(${R + jitter},${G + jitter},${B + jitter})`;
        g.fillRect(bx + 1.5, by + 1.5, w - 3, h - 3);
        const shade = g.createLinearGradient(bx, by, bx + w, by + h);
        shade.addColorStop(0, 'rgba(255,236,210,0.22)');
        shade.addColorStop(0.45, 'rgba(255,236,210,0)');
        shade.addColorStop(1, 'rgba(70,30,10,0.14)');
        g.fillStyle = shade;
        g.fillRect(bx + 1.5, by + 1.5, w - 3, h - 3);
      }
  };
  for (let i = -10; i <= 10; i++)
    for (let t = -20; t <= 20; t++) {
      const x = i * 64 + t * 32;
      const y = -i * 64 + t * 32;
      if (x < -576 || x > 1024 || y < -576 || y > 1024) continue;
      brick(x, y, 64, 32);
      brick(x + 64, y - 32, 32, 64);
    }
  return toTexture(c);
}

/** Oak floorboards (Library, Games Room). */
export function oakTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512);
  const r = rng(11);
  const plankH = 512 / 8;
  for (let i = 0; i < 8; i++) {
    let x = -r() * 300;
    while (x < 512) {
      const len = 180 + r() * 220;
      const shade = 0.85 + r() * 0.2;
      g.fillStyle = `rgb(${[214, 172, 120].map((v) => Math.round(v * shade)).join(',')})`;
      g.fillRect(x, i * plankH, len - 2, plankH - 2);
      g.globalAlpha = 0.08;
      g.fillStyle = '#5a3a1e';
      for (let k = 0; k < 6; k++) g.fillRect(x, i * plankH + r() * plankH, len, 1);
      g.globalAlpha = 1;
      x += len;
    }
  }
  return toTexture(c);
}

/** Pale sand tiles with a small diamond inset (the Atelier). */
export function sandTileTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256);
  g.fillStyle = '#d9cbb1';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? '#ece2cf' : '#e6dac3';
      g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
    }
  g.fillStyle = '#2f5c4f';
  for (let i = 0; i <= 4; i++)
    for (let j = 0; j <= 4; j++) {
      g.save();
      g.translate(i * 64, j * 64);
      g.rotate(Math.PI / 4);
      g.fillRect(-6, -6, 12, 12);
      g.restore();
    }
  return toTexture(c);
}

/** Green/white zellige band for the base of the walls. */
export function zelligeTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(128);
  g.fillStyle = '#efe7d6';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#2f5c4f';
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      g.save();
      g.translate(32 + i * 64, 32 + j * 64);
      g.rotate(Math.PI / 4);
      g.fillRect(-18, -18, 36, 36);
      g.restore();
    }
  g.fillStyle = '#c49a52';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(28 + i * 64, 28 + j * 64, 8, 8);
  return toTexture(c);
}

const RUGS: Record<string, { field: string; line: string; border: string }> = {
  sand: { field: '#ece2cf', line: '#3b332c', border: '#3b332c' },
  green: { field: '#2f5c4f', line: '#d8c7a6', border: '#c49a52' },
  terracotta: { field: '#b45f3c', line: '#efe2cc', border: '#7a3a22' },
};

/** Moroccan rug with a diamond lattice (colours from the original). */
export function rugTexture(variant: string, w: number, d: number): THREE.CanvasTexture {
  const p = RUGS[variant] ?? RUGS.sand;
  const [c, g] = canvas(512);
  g.fillStyle = p.border;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = p.field;
  g.fillRect(24, 24, 464, 464);
  g.strokeStyle = p.line;
  g.lineWidth = 5;
  g.lineCap = 'round';
  const nx = Math.max(2, Math.round(w * 1.5));
  const nz = Math.max(2, Math.round(d * 1.5));
  g.save();
  g.beginPath();
  g.rect(24, 24, 464, 464);
  g.clip();
  for (let i = -nz; i <= nx + nz; i++) {
    const x = 24 + (i * 464) / nx;
    g.beginPath();
    g.moveTo(x, 24);
    g.lineTo(x + (464 * nz) / nx, 488);
    g.stroke();
    g.beginPath();
    g.moveTo(x, 24);
    g.lineTo(x - (464 * nz) / nx, 488);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = p.line;
  g.lineWidth = 3;
  g.strokeRect(34, 34, 444, 444);
  return toTexture(c);
}

/** Name tag sprite like the original's pill labels. */
export function nameTagSprite(text: string, accent = false): THREE.Sprite {
  const [c, g] = canvas(256);
  c.height = 64;
  g.font = '600 26px "Readex Pro", system-ui, sans-serif';
  const w = Math.min(248, g.measureText(text).width + 28);
  const x = (256 - w) / 2;
  g.fillStyle = accent ? 'rgba(180,74,40,0.95)' : 'rgba(250,246,238,0.94)';
  g.beginPath();
  g.roundRect(x, 10, w, 42, 21);
  g.fill();
  g.fillStyle = accent ? '#fff' : '#1f2a26';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 32, 230);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const s = new THREE.Sprite(mat);
  s.scale.set(1.2, 0.3, 1);
  s.renderOrder = 10;
  return s;
}
