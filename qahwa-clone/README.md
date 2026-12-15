# qahwa-clone

A single-player study clone of the [Qahwa](https://joinqahwa.com/cafe/dar-qahwa) "Dar Qahwa" virtual café:
a cosy isometric Moroccan café where you sit, focus with a Pomodoro-style timer, order mint tea from
the qahwaji, and share your screen on the Atelier whiteboard.

Stack: Vite, React 19, plain Three.js, TypeScript.

## Run

```
npm install
npm run dev        # http://localhost:5173/cafe/dar-qahwa
npm run typecheck
npm run build
```

Dev helpers: open with `?credits=1000` or run `__qahwaCredits(1000)` in the console to set credits.
`window.__qahwa` is the engine (dev builds only).

## Controls

| Input | Action |
|---|---|
| WASD / arrows | Walk (camera-relative); in free camera, move the camera |
| Click | Walk to, sit, open doors |
| E | Sit / stand, doors |
| Q | Order from the qahwaji |
| Scroll | Zoom |
| Middle drag | Rotate the camera |
| Right drag | Pan (switches to free camera) |
| C / HUD button | Follow ↔ free camera |

## Features

- **Rooms:** the Library, the Atelier, the Café and the Games Room, with NPC regulars and a qahwaji who serves orders.
- **Focus:** focus sessions with to-dos, XP and credits. Seated at a table during focus, your laptop comes out and you type.
- **Orders during focus:** your order is placed beside the laptop and you take sip breaks.
- **Screen share:** share your screen (and a tab's sound, positional) on the Atelier whiteboard (local only).
- **Sound:** café music with Music and Shared-screen volume sliders in Settings.

## Docs

- [`docs/STATUS.md`](docs/STATUS.md): progress, backlog, decisions, known issues
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): code map, systems, gotchas
- [`docs/TESTING.md`](docs/TESTING.md): type-check and headless browser testing
- [`../AGENTS.md`](../AGENTS.md): rules and workflow for AI agents working in this repo

## Assets

`public/assets/` holds assets copied from the original game, and `public/audio/` holds a commercially
released song. They're for local study only; don't redistribute them.
