# Agent guide (read this first)

This repository is **Mecanico** (GitHub `jelassiaymen94/Mecanico`, **public**). On the branch
`feat/qahwa-clone` it also holds **`qahwa-clone/`**: a single-player study clone of the Qahwa
"Dar Qahwa" café (https://joinqahwa.com/cafe/dar-qahwa), built with Vite + React 19 + plain
Three.js + TypeScript. Almost all current work happens in `qahwa-clone/`.

Read, in this order:

1. this file: rules, git workflow and environment;
2. [`qahwa-clone/docs/STATUS.md`](qahwa-clone/docs/STATUS.md): what's done, what's next, decisions, known issues;
3. [`qahwa-clone/docs/ARCHITECTURE.md`](qahwa-clone/docs/ARCHITECTURE.md): how the code is organised and its gotchas;
4. [`qahwa-clone/docs/TESTING.md`](qahwa-clone/docs/TESTING.md): headless browser testing recipe.

**Keep these docs current.** When you finish a feature or make a decision, update `STATUS.md`
(and `ARCHITECTURE.md` if the structure changed) in the same commit.

## Ground rules

- Scope is the **single-player** clone: no multiplayer and no voice unless the user asks.
  Screen sharing is local-only for now (see STATUS).
- End every reply to the user with a question offering a few concrete next steps.
- Temporary files must be prefixed `tmp_rovodev_` and deleted when done (use the file-delete tool;
  `rm` may be blocked in the shell).
- Don't create extra Markdown files unless the user asks. The docs above are the exception: keep them up to date.
- After changing code: run `npx tsc --noEmit -p .` in `qahwa-clone/`, then verify the behaviour headlessly
  (TESTING.md) before you report.

## Git workflow (important)

- Work on branch **`feat/qahwa-clone`**. It's open as **draft PR #9**:
  https://github.com/jelassiaymen94/Mecanico/pull/9 (base `main`). The PR title is a platform default and
  can't be changed from here; the body can (see below).
- **Never `git add .` / `git add -A`.** The working tree shows ~350 Mecanico files (Backend/,
  Frontend/, Database/, …) as *deleted*. That's unexplained and not ours. Don't commit it; restoring
  it (`git restore .`) needs the user's approval. There are also untracked files at the root
  (`*.png` screenshots, the source `Kahwaji 9ahwaji hetli 9hiwa.mp3`, `tmp_rovodev_probe/`) that must
  not be committed.
- **Stage specific files only**, for example `git add qahwa-clone/src/engine/engine.ts …`. Check with
  `git status --short -- qahwa-clone`.
- Commit message style: `qahwa-clone: <what changed>`, with a short body. Always end with the trailer:

  ```
  Co-authored-by: Marcel Leman <leman.marcel@dreamyhomeguide.com>
  ```

- Ask before any git write (commit/push) unless the user asked for it.
- Push: `git push origin feat/qahwa-clone`. The `origin` is a local path that syncs to GitHub; the
  "incompatible with fsmonitor" warnings are harmless. GitHub's API can lag ~20–30 s. Verify with:

  ```
  curl -s https://api.github.com/repos/jelassiaymen94/Mecanico/branches/feat/qahwa-clone | grep -m1 '"sha"'
  ```

- PR body updates: `/opt/bitbucket-actions/pr-update --id 9 --body-file /tmp/tmp_rovodev_pr_body.md`
  (creating PRs: `/opt/bitbucket-actions/pr-create`). Title updates don't work.

## Environment

- Workspace root: `/workspace/31f296e9-3dce-42eb-b63b-6a902455738e/repository`.
- Dev server (run in `qahwa-clone/`): `nohup npx vite --port 5173 --host > /tmp/vite.log 2>&1 &`.
  Check with `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/`. The app lives at
  `/cafe/dar-qahwa`.
- After the user changes code that holds long-lived objects (for example the ambience player in a
  `useRef`), Vite's hot reload can leave old instances running. Ask the user to **reload the page**
  before debugging "it still does the old thing".
- Headless Chromium wrapper: `/workspace/.cache/chromelibs/chrome-wrapper` (SwiftShader WebGL). `playwright-core`
  is installed in `tmp_rovodev_probe/node_modules`, so run test scripts from inside `tmp_rovodev_probe/`.
- Public preview tunnels were unreliable (Cloudflare quick tunnels rate-limited, localhost.run throttled,
  Pinggy expires after about an hour). `vite.config.ts` already allows their hostnames. A named
  `cloudflared` tunnel may still be running (`pgrep -x cloudflared`; token in `/workspace/.cache/cf_token`);
  it's useless without a domain. When killing helpers, use `pgrep -x <name>`, not `pgrep -f`, which can
  match your own shell.

## Licensing caution

`qahwa-clone/public/assets/` (~14 MB of models, textures and fonts copied from the original) and
`qahwa-clone/public/audio/kahwaji-ambience.mp3` (a commercially released song) are committed to a **public**
repository. The user has been told and chose to commit them. Don't add more third-party assets without
flagging this again.
