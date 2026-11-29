# Cleaning up

The game works and many people play it. The code that runs it is concentrated
in a few large files, its conventions are held by prose alone, the docs have
not been read by a person, and a release goes out on every push. This plan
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
  the set of every day from launch to a year ahead are compared before and
  after each refactoring pull request, and must be identical. `learn/played.json`
  already pins the days played; this extends the same idea to the days to come.
- **One concern per pull request**, small enough to read. A move and a
  rewrite of the same code are two pull requests.
- **No test is skipped, loosened or deleted to get green.** A test that is
  wrong is fixed in a pull request of its own, with the reason.
- **Dated data still has to reach players.** While deploys are manual, a pull
  request that dates anything is followed by a release by hand.
- A thought that is not this step's work is written under "Ideas for a later
  pass" and left alone.

## To do

### 0. Stop the automatic deploy

- [ ] Deploy runs only when started by hand. The map data is still built and
      published on every push to `main`, in a workflow of its own, so a pull
      request that changes map inputs can pass its Check.
- [ ] Watch fails when `main` dates something within `SOONEST` days that the
      live `quiz.json` does not hold, so a release that was forgotten is
      noticed before the date.

### 1. A Check that can be trusted

- [ ] The browser tests play pinned dates, not today's, and one test walks
      the sets of the coming two weeks at a phone's and a desktop's size.
- [ ] One script builds everything the tests need. The Check, the deploy and
      the session hook call it.
- [ ] A script writes the proof named above (the two data files and a year of
      set ids) to a file, and a test compares it with the one from `main`.
- [ ] Tests hold the conventions: no code comments, nothing under `app/` or
      `worker/` imports from `node_modules`, commit subjects have their shape,
      and no file or function grows past a size it has today.
- [ ] No export is unused. The ones that are go, or get a test that uses them.

Checkpoint: a release by hand. Nothing in it reaches a player but the same site.

### 2. Docs that can be trusted

- [ ] `BRIEF.md` is removed, and what refers to it follows.
- [ ] `CLAUDE.md` holds commands, conventions and where things are, in a line
      each. What a module does is read from the module.
- [ ] A test runs every command `CLAUDE.md` lists, in its dry form.
- [ ] Each claim in `CONTRIBUTING.md` and `plans/` is checked against the
      code. What is wrong or cannot be checked is listed for the owner, and
      what repeats the code is cut.

### 3. Types

- [ ] `typescript` joins the tools, pinned. `serve.mjs` and `build-site.mjs`
      strip types and change nothing else, and a test holds that the stripped
      file differs from the source only where a type stood.
- [ ] The shapes everything shares are written once: item, place, question,
      slot, made day, result, the day's numbers.
- [ ] The pure modules are typed, one pull request each: `geo`, `questions`,
      `crowd`, `daily`, `tiles`, `bygg/handmade`.
- [ ] The Worker is typed.
- [ ] `scripts/lib` is typed, then the scripts that are part of a release.
- [ ] The Check type-checks, strictly, with no `any` it was not given.

Checkpoint: a release by hand, watched on a phone and a desktop.

### 4. The large files

- [ ] Small helpers that are written many times are written once: element
      lookup, storage that may fail, script arguments, reading JSON. Storage
      and cache names sit in one place.
- [ ] `dealer` in `daily` is taken apart into named steps, the proof unchanged.
- [ ] `app.js` is split into boot and offline worker, round state, and the
      screens, each typed as it moves.
- [ ] `chart` in `crowd-view.js` is split into its drawing, its reading by
      hover and keyboard, and its states.
- [ ] `builder.js` is split the same way, and its colours come from variables.

Checkpoint: a release by hand, watched on a phone and a desktop.

### 5. Releases

- [ ] Every push to `main` builds a release candidate: the tested site, kept
      as an artifact under the commit it was built from.
- [ ] A nightly run releases the newest candidate if it is newer than what is
      live, at an hour when the fewest play, and checks the live site after.
      A failed check puts the previous candidate back.
- [ ] The deploy does not run the tests again; it releases what the candidate
      tested.
- [ ] The live checks block on malmodle.se, and report on the mirror.

## Open

- The hour of the nightly release. 04:00 in Malmö is assumed. The day's
  first posts in D1 would say when the fewest play.
- Whether a release candidate is also put somewhere it can be opened. The
  mirror at malmoe.damk.eu could show the newest candidate instead of the
  live build, if nobody plays there.
- Who merges. The pull requests of this plan are opened and left for the owner.

## Ideas for a later pass

- A notice that a new version is ready, in place of the reload the page does
  itself. The data would then have to refresh on its own at the turn of the day.
- The Worker's errors read from Cloudflare into Watch (issue 26).
- The "Open" sections of the plans as issues, so they are tracked in one place.
- Faster browser tests: the suite takes four minutes, most of it in the browser.
