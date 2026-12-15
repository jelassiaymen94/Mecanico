# qahwa-clone status

Last updated: 2026-12-15. Branch `feat/qahwa-clone`, draft PR #9. Update this file whenever you ship
something or the plan changes.

## How we got here

The user asked to clone https://joinqahwa.com/cafe/dar-qahwa with REA (reverse engineering), with no
multiplayer and no voice. Choices made at the start:

- Install Playwright Chromium for headless study.
- Put the clone in the top-level `qahwa-clone/`.
- Match the original stack: Vite + React 19 + plain Three.js + TS.
- Reuse the original assets for local study.

The original's prettified bundle (`tmp_rovodev_probe/pretty/CafePage-D_llwxMr.js`, local only, untracked)
is the reference for behaviour, dimensions and lighting. When cloning a feature, grep it first.

## Done (newest first)

| Commit | What |
|---|---|
| `6246f57` | Settings → Sound: **Music** and **Shared screen** volume sliders (persisted, squared curve) |
| `05d5073` | Shared-screen **audio** (tab audio plays positionally from the board); **no focus jump** to the shared tab (CaptureController); café tab excluded from the picker; **ambience = looping MP3** with fades |
| `37faa64` | **Screen share onto the Atelier whiteboard** (local only): Share screen / Stop sharing, letterboxed VideoTexture, idle "Share your screen here" board |
| `8bb385c` | Walls pushed outward from the room centre (whiteboard and west zellige were buried in the wall) |
| `099e65c` | **Camera modes:** follow / free (C or HUD button), middle-drag orbit, right-drag pan, camera-relative WASD, fading of walls that block the view |
| `bc8bd75` | Laptops face the sitter; **ordering during focus**: item parked beside the laptop, sip breaks every 30–60 s or on Sip, finish toast deferred |
| `d13e7c4` | Laptops for people typing at seats; player types (laptop out) only during a focus session |
| `a026ddb` | Walk cadence synced to ground speed (no moonwalking) |
| `dd77ac3` | Lighting matched to the original; floor tile 2 m |
| `8a23949` | Per-item menu models in hand and on the table; dev `?credits=` helper |
| `c7f30aa` | Initial clone: landing, café world, avatars, focus timer, ordering, chat, map, settings |

Earlier fixes, folded into the commits above: chairs sunk under the floor, arch doors clipping the walls,
real seat heights, herringbone terracotta floor, arcade cabinet, SVG icons, brand pill, brass env map.

## Backlog / ideas (offered to the user, not started)

- Quick music slider popping up from the speaker button (without opening Settings).
- Make hot reload swap long-lived objects (ambience player) so a page reload isn't needed.
- Camera "reset view" key (for example **R**) back to the default isometric angle.
- Let WASD walk the player in free-camera mode too (pan only with the mouse).
- Freeze the typing animation during a sip break (currently only the right arm lifts the cup).
- **Multiplayer:** others see your avatar and the shared screen (needs a realtime server plus WebRTC;
  `Engine.shareOnWhiteboard(zone, MediaStream)` already accepts any stream, including a remote one).
- Slow the walk to ~1.6 m/s.
- Make **E** prefer doors when standing in a gateway.
- Make the Games Room playable (arcade cabinet).

## Decisions

- **Single player.** NPC "regulars" fill the café; the zone label's "· Social" etc. is the zone kind.
- **Typing is tied to focus:** sit at a table or desk without focus and you just sit; Start Focus brings
  the laptop out.
- **Orders during focus** don't interrupt work (parked cup plus sip breaks), rather than ending focus.
- **Free-camera WASD** moves the camera (the player walks by clicking).
- **Assets and MP3 committed** to the public repo, at the user's choice, after a warning.
- The browser's "… is sharing this tab" bar can't be removed by a web page (security UI). Only a desktop
  wrapper (for example Electron) could avoid it; not pursued.

## Known issues / caveats

- Screen-share audio from a whole screen, or in non-Chromium browsers, keeps playing from the device and
  isn't affected by the Shared screen slider.
- Real `getDisplayMedia` and focus behaviour can't be tested headlessly. They were verified with a fake
  stream, so test in Edge or Chrome by hand.
- The working tree shows ~350 Mecanico files as deleted (not ours; see `AGENTS.md`).
- `qahwa-clone/dist/` is an old build (git-ignored); the dev server doesn't use it.
