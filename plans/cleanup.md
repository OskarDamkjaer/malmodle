# Cleaning up

The game works and many people play it. The code that runs it is concentrated
in a few large files, its conventions are held by prose alone, and the docs
have not been read by a person. This plan
makes the repo safe to keep changing, without a player noticing anything.

It is worked through in order, one pull request per box under "To do". A box
is ticked in the pull request that does it. Whoever picks this up after a
break reads "To do" first, then "Ideas for a later pass".

## Rules while this runs

- **Nothing a player sees changes.** Every screen, text, score and set stays
  as it is. A change that would alter one is not part of this plan and goes
  under "Ideas for a later pass".
- **No automatic deploy.** The first step turns it off, and the last turns
  nightly releases on. In between, a release is started by hand by the owner,
  at the checkpoints marked below, so no release carries more than one phase.
- **The data out is the proof.** `build/data/quiz.json`, `quiz-all.json` and
  what every day from launch to a year ahead asks, shows and scores are the
  same as `main`'s in every pull request that leaves the data alone
  (`scripts/proof.mjs`, in the Check). `learn/played.json` already pins the
  days played; this extends the same idea to the days to come.
- **One concern per pull request**, small enough to read, merged when its
  Check is green. With no automatic deploy, a merge releases nothing. A move and a
  rewrite of the same code are two pull requests.
- **No test is skipped, loosened or deleted to get green.** A test that is
  wrong is fixed in a pull request of its own, with the reason.
- **Dated data still has to reach players.** While deploys are manual, a pull
  request that dates anything is followed by a release by hand.
- A thought that is not this step's work is written under "Ideas for a later
  pass" and left alone.

## To do

### 0. Stop the automatic deploy

- [x] Deploy runs only when started by hand. The map data is still built and
      published on every push to `main`, in a workflow of its own, so a pull
      request that changes map inputs can pass its Check.
- [x] Watch fails when the sets `main` deals part from the live site's within
      `SOONEST` days, so a release that was forgotten is noticed before the date.

### 1. A Check that can be trusted

- [x] The browser tests play a pinned day, not today's, and the Watch plays
      the coming week at a phone's and a desktop's size.
- [x] One script builds everything the tests need. The Check, the deploy,
      the Watch and the session hook call it.
- [x] `proof.mjs` builds `main` beside this build and compares the two data
      files and what every day asks, shows and scores, and the Check runs it.
- [x] Tests hold the conventions: no code comments, nothing under `app/`,
      `bygg/` or `worker/` imports from outside the repo, commit subjects have
      their shape, and no file or function grows past a size it has today.
- [x] No export is unused: what only its own module uses is not exported,
      and a test holds it, by running `knip`.

Checkpoint: a release by hand. Nothing in it reaches a player but the same site.

### 2. Docs that can be trusted

- [x] The brief, a description of an early version, is removed, and what
      referred to it follows.
- [x] `CLAUDE.md` holds commands, conventions, where things are and what
      must hold, each with the test that holds it. What a module does is read
      from the module.
- [x] A test holds that a file a doc names is there, and that a flag a doc
      gives a script is one the script takes (`test/docs.test.mjs`).
- [x] Each claim in `CONTRIBUTING.md` and `plans/` is checked against the
      code. What is wrong or cannot be checked is listed for the owner, and
      what repeats the code is cut. The list is under "Claims nobody could
      check".

### 3. Types

- [x] `typescript` joins the tools, pinned. `serve.mjs` and `build-site.mjs`
      strip types and change nothing else, and a test holds that the stripped
      file differs from the source only where a type stood. `palette` is the
      first typed module, and a test runs the type check.
- [x] The shapes everything shares are written once, in `types/game.ts`,
      and `questions` is typed with them. A typed module is the JavaScript it
      was: without its types it differs from before only by blanks.
- [x] The pure modules are typed: `daily`, `crowd`, `tiles` and
      `bygg/handmade`. `geo` and the scripts that
      build the map data stay as they are, with their types written beside
      them: they name the map data's release, so changing them rebuilds it
      from fresh OpenStreetMap data.
- [x] The Worker is typed, against the few parts of Cloudflare it uses,
      written out in `types/worker.ts`.
- [x] `scripts/lib` is typed, with the shapes of the data files in
      `types/data.ts`. The scripts themselves stay JavaScript for now: see
      "Ideas for a later pass".
- [x] The Check type-checks, strictly: `test/types.test.mjs` runs it.

Checkpoint: a release by hand, watched on a phone and a desktop.

### 4. The large files

- [x] Small helpers that are written many times are written once: element
      lookup, storage that may fail, script arguments, reading JSON. Storage
      and cache names sit in one place. The offline worker cannot import, so
      it names its caches itself, and a test holds that the page agrees.
- [x] `dealer` in `daily` is taken apart into named steps, the proof unchanged.
- [x] The game's one large module is split into boot and offline worker
      (`boot.mts`), round state (`round.mts`), and the screens (`app.ts`,
      `reveal.mts`, `end.mts` and what it uses), each typed as it moved.
      `map.ts` and `confetti.ts` are typed too.
- [x] The chart on the comparison card is split into its drawing, its
      reading by hover and keyboard, and its states, in `app/chart.mts`.
- [x] The day builder is split the same way, around one object that holds
      the day being built (`bygg/state.ts`), and its colours are named in
      `bygg/names.ts`. Its shapes are in `types/builder.ts`.

Checkpoint: a release by hand, watched on a phone and a desktop.

### 5. Releases

- [x] Every push to `main` builds a release candidate: the tested site, kept
      as an artifact under the commit it was built from.
- [ ] A nightly run releases the newest candidate if it is newer than what is
      live, at midnight in Malmö, before the new day's first player, and checks the live site after.
      A failed check puts the previous candidate back.
- [ ] The deploy does not run the tests again; it releases what the candidate
      tested.
- [ ] The live checks block on malmodle.se, and report on the mirror.

## Open

- Whether a release candidate is also put somewhere it can be opened. The
  mirror at malmoe.damk.eu could show the newest candidate instead of the
  live build, if nobody plays there.

## Claims nobody could check

For the owner. Each is in a doc and rests on something outside the repo.

- `plans/live.md`, "Cost": Cloudflare's prices and free limits, as of October
  2026, and the cache rule and rate limit set on the zone.
- `plans/crowd.md` said a `www` record and redirect were still to add. The
  line is cut; whether www.malmodle.se answers is not checked by anything.
- `plans/streets.md`: the table of bus lines and businesses was counted by a
  script that is not in the repo, and its totals do not match today's data.
- `plans/pending.md` accounts for how each batch was chosen, but not for five
  places that joined: Spegeln, Etage, Plan B, Blå Båten and Tanken.
- `plans/descriptions.md`: the writing and reading by agents, and their
  prompts, left no trace in the repo beyond the merged texts. `verified` is
  set on 16 of 221 places, so it says little for places.
- `CONTRIBUTING.md`: the rule for which link a name keeps is editorial, and
  no test holds it.

## Ideas for a later pass

- A notice that a new version is ready, in place of the reload the page does
  itself. The data would then have to refresh on its own at the turn of the day.
- The Worker's errors read from Cloudflare into Watch (issue 26).
- The "Open" sections of the plans as issues, so they are tracked in one place.
- The browser tests take a minute and a half, in four files that run side by
  side, and wait on the page more than they work.
- `test/offline.test.mjs` and `test/browsers.test.mjs` each release a new
  version by touching `app/palette.mts`, which every local server running
  then serves as a new version. The two run at once, so one can release in
  the middle of the other. That may be the WebKit failure below, and is not
  shown to be.
- Types for `geo` and the map pipeline, in a pull request that is meant to
  rebuild the map data.
- The Check builds the map data itself when a pull request changes its
  inputs, so the owner does not have to start the workflow by hand.
- The streak reads up to `STREAK_MOST` rows a post, which the cost table in
  `plans/live.md` leaves out.
- In WebKit the test of a release has failed once with the new offline
  worker installed and the old cache still there a minute later
  (`test/browsers.test.mjs`). A worker already installing when the page
  registered was never watched, which fits, and is mended. If the test
  fails that way again, the cause is another.
- `stripTypeScriptTypes` is marked experimental in Node 22 and warns when a
  script uses it. `test/strip.test.mjs` holds what it does.
- Types for the scripts that are run: `serve`, `handmade`, `join` and the
  rest. Typing them renames every command in the docs and the workflows,
  unless the script stays a few lines of JavaScript over typed modules, as
  `build-quiz.mjs` is over `scripts/lib/quiz/`.
- The day builder's modules import each other in circles, which works
  because only the first five (`make`, `names`, `atlas`, `state`, `layers`)
  do work when loaded, and those import in one direction.
- `make` is written three times: in `app/dom.mts`, `bygg/make.ts` and
  `dev/review.js`. The last two take properties and children where the first
  takes a class and a text, and differ from each other: the builder's also
  takes listeners and attributes and flattens lists of children, the review
  page's assigns the properties as they are.
- The builder's map colours repeat four of the game's (`app/palette.mts`).
- In the day builder's search, Enter picks the highlighted hit by its name
  alone, where a click also passes where it is (`bygg/search.ts`). Of two
  places from the long list with one name, Enter may take the other.
- Typing in the builder's search never shows the first hit on the map: the
  handler resets the highlighted row before it asks for it.
- A place without a category would get one named "undefined" in the
  builder's filters (`bygg/atlas.ts`). The build may already rule it out.
- The quiz build does not report two entries with one name in
  `places/places.json`, records a `sent` it cannot use in `sentOn` all the
  same, and reports a change to a field outside `CHANGEABLE` but applies it.
  Its checks for an item with no geometry or no point cannot be reached.
  Each is kept as it was when the build was taken apart
  (`scripts/lib/quiz/`).
- Recorded days in place of dates, so data joins the game without one:
  `plans/freeze.md`. Planned, not built, and waits for the nightly release.
