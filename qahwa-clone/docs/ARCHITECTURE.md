# qahwa-clone architecture

Vite + React 19 + plain Three.js (no react-three-fiber) + TypeScript. The 3D world is driven by one
imperative `Engine` class; React only renders the HUD and dialogs around the canvas. They talk through
a tiny global store.

```
src/
  main.tsx            React root (StrictMode) + dev cheats (?credits=, __qahwaCredits)
  App.tsx             Landing (pick name/look) → CafePage
  state/store.ts      Global store: profile, settings, ui flags, focus timer, todos, orders, chat, XP/credits.
                      Persisted to localStorage key 'qahwa-clone:v1' (ui + toast are not persisted).
                      `loudness(slider)` = slider² (volume curve).
  data/catalog.ts     MENU (drinks/snacks: price, prepMs, focusMinutes, names en/ar, image), MENU_BY_ID
  world/
    types.ts          Vec2, FurnitureType, Placement, Zone, Wall, CafeDef, Seat, Collider, Door, CafeWorld
    darQahwa.ts       The café layout: zones, walls (+openings), furniture placements, spawn
    build.ts          CafeDef → CafeWorld: seats, colliders, doors, nav grid, zoneAt()
    dims.ts           Shared furniture dimensions (DIMS), used by world + engine + furniture
  engine/
    engine.ts         Engine: renderer, camera, lights, input, player/NPC loop, seating, orders, consuming,
                      camera modes, wall fade, whiteboard hookup, status → UI
    scene.ts          buildCafeScene(): floors, walls (tagged for fading), furniture, billboard
    furniture.ts      Procedural + kit-based furniture builders (buildFurniture(item, kit))
    kit.ts            Loads qahwa-kit.glb; kit.instance(name) clones a named model (e.g. 'laptop')
    avatar.ts         Skinned GLB avatars: clips, seated offsets, hold/sip arm layer, walk cadence sync
    menuModels.ts     3D models for each menu item (in hand / on table)
    textures.ts       Canvas-generated textures (herringbone floor, zellige, …)
    pathfinding.ts    Grid A* for click-to-walk and NPCs
    whiteboard.ts     Whiteboards: idle canvas texture / VideoTexture screen share + positional audio
    audio.ts          Ambience: looping MP3 (public/audio/kahwaji-ambience.mp3) with fades
  ui/
    CafePage.tsx      HUD layout; creates the Engine; wires settings → engine/ambience
    Landing.tsx, FocusPanel.tsx, OrderDialog.tsx, ChatPanel.tsx, MiniMap.tsx, Panels.tsx (People, Settings),
    ScreenShare.tsx (Share screen button), Icon.tsx (inline SVG paths)
  styles.css          All styling (CSS variables in :root, for example --terracotta)
public/assets/        Original game assets (GLBs, webp images, fonts) referenced by hashed filenames
public/audio/         Ambience music
```

## Data flow

- **UI → engine:** `CafePage` holds `engineRef`. It calls methods like `sipNow()`, `setPaused()`,
  `shareOnWhiteboard()` and `setShareVolume()`, and it changes store state the engine reads every frame
  (`getState().focus`, `getState().ui.freeCam`, `settings`).
- **Engine → UI:** `engine.on(status => …)`. `EngineStatus` carries prompt, zone, seated, player position,
  people, `holding` (HeldStatus), `shareZone` and `loaded`. It's emitted as partial patches via `emit()`.
- **Store actions** (`actions.*`): `setProfile`, `toggleUi(key, value?)`, `toast`, todos, `startFocus` /
  `pauseFocus` / `resumeFocus` / `cancelFocus` / `tickFocus`, `reward`, `placeOrder`, `setOrderStatus`, `say`,
  `npcSay`, `setSetting(key, value)`.
- **Dev handle:** in dev, `window.__qahwa` is the Engine instance (all private fields reachable in tests).

## World and coordinates

- Units are metres; the floor is y = 0. The café is `def.width × def.depth`, origin at the north-west corner.
- Zones (`world.zoneAt(p)`): `quiet` "The Library", `collaboration` "The Atelier" (has the whiteboard),
  `social` "The Café", `games` "The Games Room".
- Furniture `rotation` is 0–3 quarter turns: `group.rotation.y = rotation · π/2`. Local +Z is "front".
- **Walls:** the wall line is the room edge. Every wall is pushed **outward, away from the room centre**
  (`buildWall(..., centre)`), so the inner face is flush with the line. That's why wall-mounted things
  (whiteboard at x = 0) sit on the line. Full-height walls tag their meshes with `userData.wallNormal`
  for fading. (A previous per-wall special case pushed the west and east walls inward and buried the
  whiteboard.)

## Engine systems

- **Loop:** `tick(dt)` with dt capped at 0.1 s. It updates the player, NPCs (regulars and the qahwaji),
  orders, consuming, the camera, wall fade, whiteboard audio listener and status.
- **Camera:** orthographic. It orbits `camTarget` at `camYaw` / `camPitch`; the defaults reproduce the
  original (1,1,1) isometric view (yaw π/4, pitch asin(1/√3)). Distance is `CAM_DIST`.
  - **Follow mode** (default): the target eases to the player.
  - **Free mode** (`ui.freeCam`, key **C** or the HUD button): WASD pans the camera and the player walks by clicking.
  - **Middle-drag** orbits (pitch is clamped). **Right-drag** pans and switches to free mode.
  - **Scroll** zooms (`zoom()` → `viewHeight`).
  - WASD walking is camera-relative: right = (cos yaw, −sin yaw), up the screen = (−sin yaw, −cos yaw).
- **Wall fade:** `updateWallFade` fades (opacity 0.15) tall wall parts on the camera's side of the
  target that face the camera. Each wall mesh got cloned materials at load.
- **Seating:** `sitDown(seat)` / `standUp()` / `placeSeated(avatar, seat, clip)`. Seats with `surface`
  (tables or desks) have `surface.height` and `surface.reach`.
  - The player types (`'type'` clip) at a surface **only during a focus session**; otherwise they just sit.
    `updatePlayer` switches the clip as focus starts or ends.
- **Laptops:** `setSeatLaptop(avatar, seat|null)` puts `kit.instance('laptop')` at
  `seat + facing·reach`, y = surface height, with `rotation.y = seat.facing + π`. The kit laptop's screen
  faces its local −Z.
  - Seats already near a decorative laptop (`staticLaptops`, within `LAPTOP_CLEARANCE`) don't get a duplicate.
  - Typing regulars and the focused player get one.
- **Orders and consuming:** the qahwaji serves orders; `startConsuming(item, obj)`.
  - **Not working:** the item is held. It sips every `SIP_GAP` (6–11 s), and **Sip** sips now.
  - **Working** (seated at a surface and typing, i.e. focus): the item is **parked** on the table at
    `tableSpot()`, to the sitter's right and clear of the laptop.
  - **Sip breaks while working:** every `FOCUS_SIP_GAP` (30–60 s; first after 8 s), or on **Sip**, the
    `sipBreak` state machine runs reach → sip → settle. The arm layer lifts the cup over the typing clip,
    then it's put back.
  - **Finishing:** the empty glass stays on the table. The "finished" toast is deferred
    (`laterToasts`) until focus ends.
- **Avatars:** `AnimName` = idle, walk, sit, type, chat, chat2, machine, shelf, talk, look.
  - Seated clips have per-clip seat offsets.
  - `hold(obj, style)` and `sip(cb)` layer an arm pose on top of any clip.
  - Walk playback rate is synced to ground speed (no foot sliding).
- **Whiteboard screen share:**
  - **`Whiteboards`** (one per `whiteboard` placement, keyed by zone id): `set(zoneId, stream|null)`
    returns a `ShareAudio` ('room' | 'device' | 'none'). The idle board is a canvas texture; a stream
    becomes a letterboxed `VideoTexture` at `FACE_Z` in front of the board face.
  - **Audio:** tab audio captured with `suppressLocalAudioPlayback` (Chrome/Edge) plays through a
    `PannerNode` at the board (HRTF, ref 2.5 m), then the shared-screen gain node. Other captured audio is
    left playing from the device, so it isn't doubled. `update(ear, camYaw)` moves the listener with the
    player and camera.
  - **`ScreenShare.tsx`:** `getDisplayMedia` with audio, `selfBrowserSurface: 'exclude'` and a
    `CaptureController` with `setFocusBehavior('no-focus-change')` (called right after the promise
    resolves, for tabs and windows only), so Edge/Chrome don't jump to the shared tab. The browser's
    "… is sharing" bar **can't** be hidden by a page.
- **Ambience:** `Ambience.start()` / `stop()` fade a looping `HTMLAudioElement`. Fades use a timer, not
  animation frames, so they finish in background tabs. Stop pauses, so playback resumes in place. If
  autoplay is blocked, playback starts on the next pointer or key press. `setVolume(loudness(slider))`;
  the gain at full slider is `MAX_VOLUME` = 0.7, so the 70% default ≈ 0.343.

## Gotchas

- **Kit model orientation** isn't consistent. The laptop screen faces local −Z, so check visually
  (screenshot) whenever you place a kit model with a heading.
- **Hot reload and long-lived objects:** instances kept in `useRef` or engine fields aren't replaced by
  hot reload. Reload the page when testing audio or engine changes.
- **Headless runs at ~2 fps** with dt capped at 0.1, so movement and animations are slow. Wait longer,
  or teleport (`__qahwa.player.pos.x = …`).
- **Store module copies after hot reload:** `await import('/src/state/store.ts')` from a test can load a
  *different* module instance than the app's. Drive the UI (click buttons) or use `__qahwa` instead.
- Furniture dims live in `world/dims.ts` (`DIMS`). Keep world, collision and visuals in sync through it.
