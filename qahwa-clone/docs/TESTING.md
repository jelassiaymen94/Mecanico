# Testing qahwa-clone

## 1. Type-check

```
cd qahwa-clone && npx tsc --noEmit -p .
```

There's no unit test suite. Behaviour is verified headlessly against the running dev server.

## 2. Headless browser checks

Prerequisites (already set up in this workspace):

- dev server on :5173 (see `AGENTS.md`);
- Chromium wrapper `/workspace/.cache/chromelibs/chrome-wrapper` (SwiftShader WebGL);
- `playwright-core` in `tmp_rovodev_probe/node_modules`.

Write scripts as `tmp_rovodev_probe/tmp_rovodev_<name>.mjs`, run them from inside `tmp_rovodev_probe/`,
and delete the script and any screenshots afterwards.

Template:

```js
import { chromium } from 'playwright-core';
const b = await chromium.launch({
  executablePath: '/workspace/.cache/chromelibs/chrome-wrapper',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  // add '--autoplay-policy=no-user-gesture-required' for audio tests
});
const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto('http://localhost:5173/cafe/dar-qahwa');
await p.getByText('Enter the café').click({ timeout: 30000 });           // landing → café
await p.waitForFunction(() => window.__qahwa && window.__qahwa.player, null, { timeout: 60000 });
await p.getByText('Skip').click().catch(() => {});                      // skip the tour
// … drive the game …
await p.screenshot({ path: 'tmp_rovodev_shot.png' });
await b.close();
```

Run it with: `cd tmp_rovodev_probe && timeout 200 node tmp_rovodev_<name>.mjs`

## Useful hooks (dev only)

`window.__qahwa` is the Engine; private fields are reachable from tests:

- **Player and world:** `player` (`.pos`, `.avatar`), `regulars`, `qahwaji`, `world` (`.seats`, `.zoneAt`, `.def`)
- **Actions:** `sitDown(seat)`, `standUp()`, `setDoor`, `startConsuming(item, makeHeldItem(item))`, `sipNow()`
- **Seating and consuming state:** `seated`, `parked`, `sipBreak`, `consuming`, `seatLaptops`, `staticLaptops`, `occupied`
- **Camera:** `camYaw`, `camPitch`, `camTarget`, `zoom(f)`, `fadeWalls`
- **Whiteboards:** `whiteboards` (`.boards`, `.audioCtx`, `.out`)

Recipes:

- **Teleport:** `__qahwa.player.pos.x = 4; __qahwa.player.pos.z = 12` (inside the Atelier).
- **Free seat at a table without a decorative laptop:**
  `world.seats.filter(s => s.surface && !occupied.has(s.id)).find(s => !staticLaptops.some(l => dist(l, front(s)) < 0.4))`
- **Camera:**
  - Set `camYaw` and `camPitch`, press `C` for free mode, then `camTarget.set(x, y, z)`.
  - Zoom with `p.mouse.wheel(0, -400)` (repeat).
  - Orbit and pan with `p.mouse.down({ button: 'middle' | 'right' })` + `move` + `up`.
- **Focus:** click through the Focus panel, or use the store. Note: after hot reload,
  `await import('/src/state/store.ts')` may be a different module instance than the app's. Prefer UI
  clicks or `__qahwa`.
- **Fake screen share:** in `p.addInitScript`, replace `navigator.mediaDevices.getDisplayMedia` with
  one that returns `canvas.captureStream()`, plus a WebAudio oscillator track for audio. To simulate
  Chrome tab-audio suppression, override the audio track's `getSettings()` to include
  `suppressLocalAudioPlayback: true`. To simulate a tab, return `displaySurface: 'browser'` on the
  video track.
- **Media elements:** wrap `HTMLMediaElement.prototype.play` in an init script to collect `<audio>` /
  `Audio()` instances, then read `.volume`, `.paused` and `.currentTime`.

## Caveats

- ~2 fps headless with dt capped at 0.1 s: animations and walking are slow, so wait generously.
- A real `getDisplayMedia` picker, focus switching and the browser's sharing bar can't be exercised
  headlessly. Ask the user to try in Edge or Chrome.
- Always look at screenshots for anything visual (orientation, clipping, visibility), not just numbers.
