# CLAUDE.md

Guidance for Claude Code (and anyone else) working in this repository.

## Working agreements

These apply to every request in this repo.

* **Always start a new branch for each request.** Do not commit directly to `main`, and do not stack
  an unrelated request's changes onto a branch created for a previous one. Name the branch after the
  work being done (e.g. `claude/<short-description>`). If a request's PR has already been merged,
  restart from the latest `main` rather than adding commits on top of merged history.
* **Open a pull request when the work is done.** Once changes are committed and pushed, open a PR
  against `main` summarizing what changed and why, so it can be reviewed before merging.
* **Delete a branch once its pull request merges.** The repository's "Automatically delete head
  branches" setting (Settings › General) does it on merge. If the branch is still there, delete it
  with `git push origin --delete <branch>`, or say so where the push is refused.
* **A CI job GitHub never started is not a failed test.** When Actions refuses to start a job
  because the account's payment failed or its spending limit is reached (the job's annotation says
  so, and it ran no steps), ignore that red check and go by the local checks. If the owner says they
  are out of tokens, the local checks can be skipped too: merge when they ask.
* **Verify before opening the PR.** All four must pass; CI (`.github/workflows/ci.yml`) runs the same
  four on every pull request, but run them locally first:
  * `npm run typecheck`
  * `npm test` — the engine suite, including the fuzz run over full hands
  * `npm run build`
  * `npm run test:e2e` — the Playwright smoke tests in `e2e/`, against that build
* **Add a line to `public/updates.txt` when you ship a user-visible change.** One entry per line,
  **oldest first** (append to the end), formatted `<ISO timestamp> - <what changed>`. The footer
  shows the last line; the changelog dialog shows them all, newest first. Both show each stamp in US Eastern time to the
  minute (`src/components/easternTime.ts`), beside links to the GitHub repo and the Vercel project; the
  file itself stays in UTC. Engine refactors and test
  changes are not user-visible; a new rule, control, or visual change is.
* **Post the links at the end of every response** — the Vercel app, the Vercel pipeline and the git
  repo — so they can be opened quickly:
  * App: https://clem-mahjong.vercel.app/
  * Pipeline: https://vercel.com/clem21/clem-mahjong
  * Repo: https://github.com/ClemL/mahjong
* **Comments explain *why*, not *what*.** Skip them where the code already says it.

## What this project is

A Hong Kong old-style mahjong table for the browser, played around a tablet acting as the table with
a phone per player, held sideways; seats nobody takes are played by the computer. Next.js App Router,
deployed to Vercel. Rooms go through a few API routes backed by Upstash Redis
(`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`), and fall back to process memory without them —
enough for local runs and the browser tests, not for production.

* **Landscape only, and never one device alone.** A game needs the tablet as the table and at least
  one phone; only the table deals. Phones are always the landscape controller (`PhoneView`). There is
  no solo game and no upright layout anywhere — not the start page, the seat picker or the lobby
  either — so do not add one back. Held upright, every page is turned on its side by the `.screen`
  frame in the root layout (`layout.css`). Inside a page, size things in `cqw`/`cqh` rather than
  `vw`/`vh`, write a width media query for both orientations, and turn screen rectangles back with
  `screenFrame.ts`, or a turned page measures the glass the wrong way round.
* **A widescreen tablet squares the felt.** Wider than `WIDE_RATIO` (`tableLayout.ts`), the felt is
  square and the width left over is a side panel (`TableSide`): the round, the scores, the rules in
  force, quick settings, and one QR code at a time for a computer-played chair. Each pane can be
  closed, remembered per tablet. Closer to square — a foldable like a OnePlus Open — keeps the
  full-width felt under its bar. Both draw their buttons from `TableControls`.

## Layout

```
src/game/          Rules engine — no React, no DOM, no browser APIs
  tiles.ts         Tile codes, the 144-tile set, display glyphs
  melds.ts         Meld shapes and chow partners
  winning.ts       Hand decomposition, special hands, waits
  scoring.ts       Faan patterns, exclusions, payout
  rules.ts         House ruleset — every tunable number lives here
  engine.ts        State machine: deal, draw, discard, claims, settlement, history
  shanten.ts       Distance-to-ready; drives the computer opponents
  ai.ts            AiStrategy interface + the random, easy, normal and hard opponents
  controller.ts    Steps the table one beat at a time
  sound.ts         Web Audio cues, synthesised at runtime
  room.ts          Multiplayer room: seating, draining, redaction (pure)
  rng.ts           Seeded PRNG (mulberry32) for reproducible games
src/server/        Room store (Upstash + memory) and room service — server only
src/app/api/       Room endpoints
src/hooks/         React bindings for the engine and for a room
src/film/          The explainer film — hand-drawn canvas animation, no React
  rough.ts         Wobbled lines, shapes, ink text; the boil
  paper.ts         Sheet, grain, torn scraps, tape
  tiles.ts         Hand-drawn tile faces, cached as sprites
  script.ts        Subtitles and chapters
  scenes.ts        The twelve scenes
  film.ts          renderFrame(ctx, t) — the whole film from a timestamp
src/components/    Tiles, pip artwork, the felt, the phone controller, settings, results, footer
src/app/           Next.js entry
  globals.css      Imports src/app/styles/*.css in cascade order
  styles/          One stylesheet per area of the screen
e2e/               Playwright smoke tests against the production build
public/updates.txt Changelog, oldest first
```

## Conventions that matter here

* **The engine is pure and UI-free.** Every mutator takes a `GameState` and returns a new one. Do not
  import React, touch the DOM, or read a browser API from `src/game/` — `sound.ts` is the one
  deliberate exception and guards every call. This is what lets the tests fuzz 150 complete hands
  without a browser.
* **Rules changes go in `rules.ts`.** Hong Kong scoring is a house-rules affair. Faan values, the
  payout table, the faan minimum and the limit are configuration, not constants scattered through
  the scoring code. A rule the player can change belongs in `RuleConfig`, threaded through
  `GameState.config` so it applies mid-hand.
* **Presentation concerns stay out of the engine.** Sound cues and animations are derived by diffing
  consecutive states in the React layer, not by the engine emitting events.
* **Test the engine, not the pixels.** New rules need a unit test; the fuzz test in
  `engine.test.ts` asserts the invariants that matter — all 144 tiles accounted for, hand sizes
  matching the melds exposed, every chow a real run, scores zero-sum.
* **Verify UI work in a real browser.** Component tests (`src/components/__tests__/*.test.tsx`, jsdom
  + Testing Library) cover behavior, not layout or rendering. Every UI bug
  found so far — a double discard, a broken mobile grid, an invisible suit mark — was caught by
  driving the built app in Chromium, not by the test suite. Do that before claiming a UI change works,
  and when a flow breaks, add the check to `e2e/` so it stays caught. `e2e/room.spec.ts` shows how
  to drive a tablet and a phone together.
* **Before writing chart code, load the `dataviz` skill and run its palette validator** against the
  surface the chart actually sits on. The existing chart's colors are validated; do not add series
  colors by eye.
* **Never send a client tiles it is not entitled to.** Redaction lives in
  `viewFor` in `room.ts`, and the tests assert on the wire format, not the UI: a
  player sees only their own hand, the table device sees no concealed tiles, and
  the wall is never serialized. Add a test there before changing what a view
  carries.
* **Opponent changes need a measured before/after.** The AI is judged on the
  washout rate over a few hundred simulated hands, not on how the code reads. State
  the numbers in the PR.
* **The film renders from a timestamp, and nothing else.** `renderFrame(ctx, t)` in `src/film/`
  must stay a pure function of `t` — no state carried between frames. That is what makes the
  scrubber exact and the poster a still. The wobble comes from a seed sampled at 8fps, not from a
  random number, for the same reason.
* **Watch the film's frame budget.** It redraws everything each frame, so anything static — the
  sheet, the grain, a tile face, a shadow — belongs in a cache, not in the loop. A canvas filter
  per tile once took it from 60fps to 4.
* **Font sizes follow the text size.** Each device's Text size (`src/hooks/textSize.ts`, 70%–130%) sets
  `data-text` on `<html>` before first paint, and `text-size.css` turns it into `--text-scale`. Write a new
  font size as `calc(14px * var(--text-scale, 1))` (or wrap a `clamp()` the same way); a bare px size ignores the
  setting. Tile glyphs, sized from `--tile-*`, stay out of it, since the table is laid out around the tiles.
* **Installing as an app** is the "Install as an app" row on the tablet's This tablet card and the phone's On
  this phone group (`src/components/InstallRow.tsx`, `src/components/install.ts`). Chrome fires
  `beforeinstallprompt` before React mounts, so `INSTALL_CAPTURE_SCRIPT` in the layout's `<head>` keeps the event;
  without it only the written steps show. The iPhone keeps its own route, `HomeScreenHint`, since Safari never offers
  an install.
* **Back closes overlays.** `Modal`, the settings drawer and sheet (`SettingsMenu`), the film, the
  table's corner menu and the hand replay call `useBackToClose(open, close)`
  (`src/components/backToClose.ts`), which holds a history entry while open; a new overlay does the
  same. Panels that stay open in the phone's dock (the helper, the faan preview) are not overlays and
  keep their own buttons. A control inside an overlay that leaves the page must be a plain link (a
  full load), or the Back that closing sends could land after the navigation and undo it.
  While an overlay holds its entry, the entry below says `history.scrollRestoration = "manual"`, or
  Back would scroll the page to where it was when the overlay opened; the mode comes back once Back
  lands. The tutorial's copy of `backToClose.ts` must stay identical.
* **The skip link lands past the controls.** `SkipLink` is the first stop in the lobby and on the
  phone controller; `SkipTarget` sits after the lobby's header and at the top of the phone's dock. It
  moves focus without a hash, and the target stays out of flow: in landscape the dock is
  `display: contents`, so an in-flow target would take a cell of the controller's grid. Its rules live
  in `styles/skip-link.css`, not `controls.css`: the tutorial vendors `controls.css` and has its own
  `.skip-link`.
* **Motion and color are accessibility surfaces.** Animations must respect `prefers-reduced-motion`,
  hover-only affordances must be gated behind `(hover: hover) and (pointer: fine)`, and identity must
  never rest on color alone.

## Commands

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # engine unit tests + fuzz run
npm run typecheck  # tsc --noEmit
npm run build      # production build; must pass before a PR
npm run test:e2e   # browser smoke tests; needs the build (npx playwright install chromium once)
```
