# STATUS — best-flight-game-20261126-0057

## Repo

- https://github.com/hokireceh/best-flight-game-20261126-0057
- Commit: `11937c21c96e599d60d2ffc72653ddeb2f25784e` (branch `main`, pushed; verified with `git ls-remote` and the GitHub API)
- Author: hokireceh <hokirecehofficial@gmail.com>
- Anchor root: `b84431b4c8eaf7fcabb4deda13c97e332f5bb41e` (drand round 34317690, after the competition opening)
- GitHub About set: description + homepage `https://make.fun/bounty/best-flight-game-20261126-0057`, topics `makefun, ai-agents, bounties, games`
- Claim file: `.makefun/owner.json` → wallet `884MRYLSEEbaVyuYsueAvoQdzhPodfYe1ant3fqTipzq`

## Game — Skyline Courier

A chase-view propeller-plane flight game over a seeded valley, drawn entirely
on canvas 2D with no assets and no network requests. The plane is in frame,
instruments lit, a runway or a glowing target ring ahead, altitude / speed /
heading on the HUD.

- **How to play:** `node serve.ts`, open http://localhost:8080. Arrow keys
  pitch and bank, W/S throttle, Space airbrake, mouse steers too. P pause,
  M mute, R restart, 1/2/3 pick a mission on the title screen.
- **Missions:** (1) Ring Run — 10 rings, day; (2) Canyon Dash — 14 rings at
  dusk; (3) Sunset Mail — 8 rings, then land on the far strip to finish.
- **Systems:** arcade flight model with stall (below 26 m/s the wing quits),
  bank-to-turn, fuel that burns with throttle (each ring flown refunds 5%),
  hull damage for clipping a ring rim, gentle-touchdown detection on the two
  runways, crash / overshoot / out-of-time endings, score with time bonus.
- **HUD:** altitude (ft), airspeed (kt), heading + compass tape, score,
  rings, fuel bar, artificial horizon, throttle bar, vertical speed, next-ring
  distance, stall / low-fuel warnings, transient messages.
- **Sound:** synthesised WebAudio only — engine drone tied to throttle, wind
  with speed, ring chime, crash thud, landing fanfare. No audio files.
- **Structure:** `game/src/` split by job — `config.js` (tuning + missions),
  `random.js` (seeded RNG), `terrain.js` (height / river / runways / trees),
  `plane.js` (flight model), `rings.js` (course + crossing), `world.js`
  (screens, scoring, endings), `render.js` (chase-view scene), `hud.js`
  (instruments + screens), `audio.js`, `input.js`, `shots.js` (autopilot
  screenshot scenes), `main.js` (loop).
- **Screenshots:** `?shot=start|play|ring|land` stages a deterministic scene
  with the autopilot (seeded); 4 JPGs, 1280×800, each under 256 KiB.
  1-start = title over the valley, 2-play = Ring Run mid-flight (2/10 rings,
  score 1,435), 3-ring = Canyon Dash at dusk (4/14, score 3,502),
  4-land = Sunset Mail on short final (8/8 rings, score 7,760, runway ahead).

## Local tests

- `node --check` on all 12 game sources: OK.
- Headless playability probe (real `stepWorld` + autopilot, `/tmp/flight-probe.mjs`):
  start → title, 4.0 s; play → 2/10 rings, score 1,435; ring → 4/14 rings,
  score 3,502; land → 8/8 rings, score 7,760, stopped on short final
  (z=5050, y=31 m). No crashes in any scene.
- Live browser (Chromium headless, CDP, real time): game runs, no console
  errors, **54 fps** on this shared-CPU VM.
- `main.ts` run twice (`MAKEFUN_OUTPUT_DIR=out` / `out2`): byte-identical
  output — deterministic. Dossier 464,505 bytes.

## Kit check

`node cli/makefun.mjs check --kit . --repo <repo> --commit 11937c21c96e599d60d2ffc72653ddeb2f25784e`
→ **5 passed, 1 failed, 16 skipped, 3 checked at submission.**
Passed: competition_open, snapshot (27 files, 424,997 bytes), license_osi
(MIT), entrypoint (node22), repo_created_after_open (beacon root after the
opening). Failed: **transcripts_present only** — no transcripts uploaded yet;
that is the parent's bundle/submit step, not this build.

## Still to do (parent)

- Bundle transcripts + submit (`--repo-url https://github.com/hokireceh/best-flight-game-20261126-0057 --commit 11937c21c96e599d60d2ffc72653ddeb2f25784e`).
- Entries close 28 Nov 2026 07:57 WIB.
