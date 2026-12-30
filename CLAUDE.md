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
  * `npm test` — the engine suite, including the fuzz run over full hands; needs `redis-server` on
    the PATH, as the browser tests do
  * `npm run build`
  * `npm run test:e2e` — the Playwright smoke tests in `e2e/`, against that build
* **Add a line to `public/updates.txt` when you ship a user-visible change.** One entry per line,
  **oldest first** (append to the end), formatted `<ISO timestamp> - <what changed>`. The footer
  shows the last line; the changelog dialog shows them all, newest first. Both show each stamp in US Eastern time to the
  minute (`src/components/easternTime.ts`), beside a link to the GitHub repo; the
  file itself stays in UTC. Engine refactors and test
  changes are not user-visible; a new rule, control, or visual change is.
* **Post the links at the end of every response** — the Vercel app, the Vercel pipeline and the git
  repo — so they can be opened quickly:
  * App: https://mahjong-roguelite.vercel.app (clem-mahjong.vercel.app is the multiplayer game, not this one)
  * Pipeline: https://vercel.com/clem21/mahjong-roguelite
  * Repo: https://github.com/ClemL/mahjong-roguelite
* **Comments explain *why*, not *what*.** Skip them where the code already says it.

## What this project is

A solo roguelite on Hong Kong old-style mahjong: a tablet acts as the table, one phone holds the
player's hand, held sideways, and the computer plays the other three seats. One screen can be both: a foldable, open or folded, a phone or a tablet. A run is a series of
rounds, each one wind long: the player opens as East and the round ends when the deal comes back.
Round 1 asks for three objectives; every later round raises two of them, or adds one and raises another.
Missing one ends the run, and clearing eight, the length of a story, wins it. Between
rounds the chips a cleared round was finished with buy upgrades that last for the run. Achievements unlock small
bonuses for good, which every later run starts with. Next.js App Router, deployed to Vercel.

Two databases. Each table provisions a temporary Upstash Redis of its own through
`POST https://upstash.com/start-redis`; what a player has done across runs is kept in the regular one
(`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`). `MAHJONG_STORE=memory` keeps both in the
process, for local work offline.

* **One player, one phone.** `PLAYER_SEAT` is 0, and a second phone is refused until the tablet frees
  the seat. The multiplayer features of ClemL/mahjong were removed on purpose; do not bring back
  seats for other people, turn clocks, presence or fixed tables.
* **Landscape only.** The phone is always the landscape controller (`PhoneView`). There is no upright
  layout anywhere — not the start page or the lobby either — so do not add one back. Held upright, every page is turned on its side by the `.screen`
  frame in the root layout (`layout.css`). Inside a page, size things in `cqw`/`cqh` rather than
  `vw`/`vh`, write a width media query for both orientations, and turn screen rectangles back with
  `screenFrame.ts`, or a turned page measures the glass the wrong way round.
* **One screen is one page, drawn from the seat's view.** `/solo` is for one device and nobody else: `PhoneView` with `solo`
  puts `SoloTable` over the hand, a round table opened out (`phone--open`, from `ROOMY_SHORT_SIDE`) and a strip of three
  folded (`phone--strip`). It is one tree, so folding in the middle of a turn keeps the tile picked up: never split it into
  two components. The seat's view already carries everything the table shows; `useRoom`'s third argument is the table's
  handle, for the commands that are the table's. Nothing on it is turned to face a chair, and it is turned on its side only
  when folded and held upright. The rows under the table keep their height whatever is in them, and discards are sized to
  their box by `pondTile`, so a new thing to show has to fit a row that is there. Check it at 864×930, 930×760, 946×425 and
  880×345 with a full table (`nothingSpills` in `e2e/solo.spec.ts`). Ask `alone()` (`src/hooks/oneScreen.ts`) only where
  having no second device matters.
* **On one screen the shop is a page, `SoloShop`,** and with two devices it is still `Shop` inside the summary; both use the same `Buy`,
  `Reroll` and `SellBack`. Opened out it tries each offer on a hand the player won: `engine.ts` keeps those as laid down (`won`), the run
  carries the newest twelve (`wonHands`), and `tryOn.ts` scores them again with `scoreHand` at the next round's limit. Anything new that
  `scoreHand` reads from the table has to be in `WinContext`, or a trial would score it wrongly; `tryOn.test.ts` plays rounds to check. The table
  stays mounted and hidden under the page, or the next deal would not be seen. Check a change to it with three, four and five offers (`shopFits`).
* **A widescreen tablet squares the felt.** Wider than `WIDE_RATIO` (`tableLayout.ts`), the felt is
  square and the width left over is a side panel (`TableSide`): the objectives, the round, the scores,
  the rules in force and quick settings. Each pane can be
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
  objectives.ts    What a round asks for, by round, and where each stands
  run.ts           A run: its rounds, how one is judged, its purse and shop, what is kept of it
  opponents.ts     The twelve opponents and what each says about the play
  story.ts         The storylines: who sits down each round, in what form, and what they say to each other
  parlor.ts        The chat around the shop: its exchanges, which are heard, and how far it has got
  banter.ts        What is said about a change at the table, from two views of it
  synergies.ts     What owning two related upgrades adds
  bosses.ts        The rule each story's boss bends in round 8
  tiers.ts         How hard a run is: what each tier adds
  upgrades.ts      What the shop sells: each upgrade's rarity, price and when it adds faan
  achievements.ts  What can be earned, how, and what each unlocks for good
  coach.ts         Which throw leaves the hand ready, what it then waits on and what a win pays
  tryOn.ts         What an upgrade would do for a hand already won, for the shop on one screen
  codex.ts         What the codex says of a run, the objectives, the upgrades and the characters
  charms.ts        The perks a run chooses one of three from; called charms here, since perks.ts was taken
  perks.ts         The kinds of thing an achievement unlocks, and adding them up
  room.ts          The table: the player's seat, draining, redaction (pure)
  rng.ts           Seeded PRNG (mulberry32) for reproducible games
src/server/        start-redis provisioning, store, sealing, progress, run service — server only
src/app/api/       runs (set up, join, state, action, control) and progress
src/app/table, play  The tablet's page and the phone's
src/app/history    Every run on record, for the device that played them
src/app/solo       Both of those on one screen, as one page
src/hooks/         React bindings for a table, and what each device remembers (device.ts)
scripts/           mock-upstash.mjs: start-redis and the REST API in front of a real redis-server
  portraits/       Draws the opponents: ink.js the pen, zodiac.js the twelve heads, poses.js the bodies, arms.js the arms and each animal's own hands, evil.js the two upgrades and the demon, styles.js the four printings, pixel.js the sprites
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
  and when a flow breaks, add the check to `e2e/` so it stays caught. `gather` in `e2e/helpers.ts`
  seats a phone at a tablet. A test cannot scan a code, so it asks for the ticket the code carries.
* **Before writing chart code, load the `dataviz` skill and run its palette validator** against the
  surface the chart actually sits on. The existing chart's colors are validated; do not add series
  colors by eye.
* **Never send a client tiles it is not entitled to.** Redaction lives in
  `viewFor` in `room.ts`, and the tests assert on the wire format, not the UI: a
  player sees only their own hand, the table device sees no concealed tiles, and
  the wall is never serialized. Add a test there before changing what a view
  carries.
* **Devices hold sealed handles, never credentials.** `src/server/seal.ts` seals the database's address
  and token, the seat and the player's id. Neither those, the `start-redis` idempotency key nor a seed
  may reach a browser. The QR ticket rides in the URL fragment (`/play#t=…`).
* **Objective targets need measured pass rates.** They are in `STEPS` in `objectives.ts`; simulate a
  few hundred rounds with the computer in the player's chair and state the rates in the PR and the README.
* **An upgrade is one entry in `upgrades.ts`:** a price, words, and a pure function from the winning hand to
  the faan it adds. `scoreHand` adds them after the exclusions, for the player's seat only
  (`GameState.upgrades`); nothing else in the engine asks about them. A new one needs a unit test, and
  measured pass rates as a new target does.
* **An upgrade may help with objectives instead:** `helps` says how much more each kind counts, from the round's `RoundTally`, and
  `measure` adds it and names it in `by`. It reaches nothing else: not the chips, the records, the achievements or a story's turn.
  `misses` lets one round be cleared short, and `settleRound` uses the upgrade up on it.
* **The run history is the summaries, all of them.** `/history` reads `/api/progress/runs`. A field added to `RunSummary` is optional,
  since older runs lack it, and the page has to say something without it.
* **A synergy is one entry in `synergies.ts`,** worked out from what is owned and never stored: any two of its upgrades add
  its faan, after the upgrades' own, as a `synergy:` line. The shop, the codex and the count all read it from there.
* **Rerolls and sales are commands of the shop** (`reroll`, `sell` in `ShopCommand`). A sale gives half of what the shop would
  charge now, so nothing can be bought and sold at a profit.
* **A boss has one rule, and it is the story's** (`bossRuleOf`), in round 8 only, through `RuleConfig.boss`. Do not say who
  the boss is before they sit down: the shop before names the rule, never the character. Measure a new one with and without.
* **A tier keeps what the last one asked and adds to it.** What a round asks for is what makes one harder: fewer gems or dearer
  upgrades alone cost 1 to 3 points. `setTier` redraws round 1's objectives with it. What is open is read off the runs won (`Past.tier`). The daily run has
  no tier and none of the player's unlocks, or it would not be the same for everybody. Its seed is made in `src/server/daily.ts` from a
  secret and must never reach a browser, which could otherwise work out the day's walls.
* **What a player has earned is worked out, never stored.** Each run's summary lists what it earned; `pastOf` in
  `run.ts` adds those up, with what older runs' figures show. `startRun` is given the result, and `run.perks` is
  settled there: nothing earned changes the run it was earned in. A record that cannot be read must not stop a run.
* **A gem turns an opponent's win away.** The computer never wins on its own: `room.ts` stops at `room.threat` until the player
  answers, and `dismissWin` in `engine.ts` swaps the tile. The view says who, on what and for how much, since the table would
  see that anyway; never what was drawn instead. The computer needs 2 faan (`botMinFaan`), so ask `minFaanFor`, not `minFaan`.
* **"Perk" on screen is `charm` in the code.** One is chosen before round 1, so every run opens as `opening`. `CharmState`
  in `GameState` is what it has left this hand. A new one is an entry in `charms.ts`, a unit test and a measured run; what the
  player could do with it goes to the phone alone, in `charmMoves`.
* **An objective is something to reach, never how a round ends.** Once all are met, `winTheRest` in `engine.ts` gives the player
  the hands left, undealt. Those records say `outright`: they pay, but `winsOf` and everything counted from play leaves them out.
* **The wall running out knocks a player out** (`knockOut` in `engine.ts`): `PlayerState.out`, for that hand. Ask `nextPlaying` for
  who is next, not `nextSeat`. What a hand pays is capped by round (`limitFaanFor`); what it is worth is not.
* **The wall is a mini one.** `miniWall` in `RuleConfig`, set by `createRound` only, is how many tiles are left to draw once
  everyone is dealt in; the rest are in `GameState.aside`, which no view carries. Count both when counting tiles, and measure
  how often somebody is knocked out before changing `MINI_WALL`.
* **The shop goes by `shopTerms`,** not `run.perks`: a perk may be one for the shop. It has no say before round 1, when the
  perk could be changed after buying with its help. The view sends the result as `terms`.
* **What a perk, gem or knockout did is read off two views.** `effectsBetween` in `effects.ts` is pure and says what to show: a
  badge on both screens, and tiles crossing the felt. A tile nobody has shown is a `back`. Play never waits for it.
* **Every perk and upgrade has a picture that moves once,** in `Emblem.tsx`, which will not compile without one for a new id.
  It plays when chosen or bought, and beside its line when it pays. Moves are the named ones in `emblems.css`.
* **The big moments are read off the view too:** `arrivals.ts` who comes back changed, `moods.ts` how an opponent takes it and who is at
  risk, `RunEnding.tsx` how a run ended, `useTally` the count of a hand. They play once, in `scenes.css`, hold nobody up, and are
  skipped where motion is reduced, so whatever one says must be written somewhere else as well.
* **What is seen is heard.** `soundsBetween.ts` turns the same two views into cues, and will not compile without a sound for a
  new `EffectKind`. A new sound is a name and a case in `sound.ts`; render it through `soundOn` on an `OfflineAudioContext` and
  check its peak against the others (0.1 to 0.25), and that a phone speaker can carry it (above about 150 Hz).
  A sound is `tiles` or `effects` (`groupOf`), and each group has its own volume. A cue plays into its group's fader, never
  straight into the destination, or the slider and the mute miss it.
* **The tutorial opens once.** `Tutorial.tsx` opens by itself on the phone before round 1 until it is finished or skipped
  (`hk-mahjong.tutorial`); `open` in `e2e/helpers.ts` marks it seen. A new mechanic a first run meets gets a page there.
* **The shop may open before round 1.** `openShop` in `run.ts` does it only when something on sale is affordable; the run is
  `opening`, nothing is dealt, and the view says `started: false`, so both screens are on their waiting pages. Ask
  `shopIsOpen` or `isUnderWay`, not for a status by name.
* **The codex reads its numbers from the code.** A new rule, objective, upgrade or mechanic shows up in it, or gets a line in
  `codex.ts`. It never says who is upgraded in a story or who the boss is. Upgrades and characters stay hidden until bought or met:
  each run's summary lists them (`found`), and `RunView.found` adds them up.
* **An achievement unlocks something small and never touches the table.** Starting chips go in the purse, since every
  round is scored from `STARTING_CHIPS` and the objectives read it. A new kind of unlock is a field of `Perks`; measure
  the pass rates with every achievement as well as with none.
* **The opponents talk; they do not play differently.** Bar the boss's one rule, all twelve are the same computer, so a round's pass rate
  does not depend on who sits down. A line is at most 90 characters, never hurries the player, and says
  nothing the table cannot see. What is said is chosen from the run and the log entry, never at random, so the
  tablet and the phone agree.
* **The player is silent, and a story is data.** `story.ts` holds each story's scenes; the opponents talk to each
  other, and nothing offers the player a line or a choice. A story turns on a `RoundRecord`, so where a run is in it is
  worked out and never stored. The tests hold every path to the rules: eight rounds, no table of three twice, no upgrade
  undone, and a last boss who was never upgraded. Measure a new turn's split with and without the shop, or one side is never seen.
* **The parlor chat is worked out from the clock.** The server sends which exchanges and how long the shop has been open
  (`RunView.parlor`); `parlorAt` turns that into lines, so nothing about it is stored but `shopOpenedAt`. Add exchanges at the
  end of `EXCHANGES` in `parlor.ts`, since an open shop goes by their numbers. One about an upgrade says whose in `rebuilt`.
* **Opponents change through the story, in looks only.** Each `Rival` has a `form`: none, `furnace`, `neon`, or `demon` for the boss.
  A form is named in words in the introduction, and has one picture whatever the portrait style.
* **Portraits are generated.** Change `scripts/portraits`, run `render.mjs`, look at the result (`--sheet out.png`
  puts them side by side, `--pixels out.png` the sprites) and commit `public/opponents`; never edit a picture. No two
  characters share a pose, a camera angle or a palette. `<Portrait>` names every
  style's file and `data-portraits` on `<html>` picks one in CSS.
* **The player is never on a clock.** Nothing times, counts or rewards how fast they play. The five
  seconds of take back hold the table, not the player.
* **A round is saved to the player's progress once.** `progressSaved` in the view says whether it was;
  a failed write is tried again when the player goes on, and must never cost them the round.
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
* **Installing as an app** is the "Install as an app" row on the start page, the phone's Sit down page, the tablet's This
  tablet card and the phone's On this phone group (`src/components/InstallRow.tsx`, `src/components/install.ts`). Chrome fires
  `beforeinstallprompt` before React mounts, so `INSTALL_CAPTURE_SCRIPT` in the layout's `<head>` keeps the event;
  without it only the written steps show. Not offered on an iPhone in the player's hand: the installed app keeps its storage apart from Safari's
  and cannot open a scanned code, so it could never sit down.
* **Back closes overlays.** `Modal`, the settings drawer and sheet (`SettingsMenu`), the film, the
  table's corner menu and the hand replay call `useBackToClose(open, close)`
  (`src/components/backToClose.ts`), which holds a history entry while open; a new overlay does the
  same. Panels that stay open in the phone's dock (the helper, the faan preview) are not overlays and
  keep their own buttons. A control inside an overlay that leaves the page must be a plain link (a
  full load), or the Back that closing sends could land after the navigation and undo it.
  While an overlay holds its entry, the entry below says `history.scrollRestoration = "manual"`, or
  Back would scroll the page to where it was when the overlay opened; the mode comes back once Back
  lands.
* **The skip link lands past the controls.** `SkipLink` is the first stop in the lobby and on the
  phone controller; `SkipTarget` sits after the lobby's header and at the top of the phone's dock. It
  moves focus without a hash, and the target stays out of flow: in landscape the dock is
  `display: contents`, so an in-flow target would take a cell of the controller's grid. Its rules live
  in `styles/skip-link.css`, not `controls.css`: the tutorial of ClemL/mahjong vendors `controls.css` and has its own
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
