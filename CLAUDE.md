# Working in this repo

What the app is meant to be is what it does: the code and its tests say it.
`README.md` is for people who find the repo, `CONTRIBUTING.md` for working
on it.

## Commands

```
npm install                            # the tools: playwright-core, wrangler
node scripts/prepare.mjs               # fetch and build everything the site and the tests need
node --test 'test/*.test.mjs'          # all tests, no runner or config
node --test 'test/live/*.test.mjs'     # the live site, as the deploy checks it
node --test 'test/ahead/*.test.mjs'    # the coming week played in a browser, as the Watch does
node scripts/build-quiz.mjs            # build/data/quiz.json
node scripts/build-quiz.mjs --all --out build/data/quiz-all.json  # and everything outside Grunden, for the builder
node scripts/serve.mjs                 # http://127.0.0.1:8080, with the API
node scripts/serve.mjs --fake 200      # and 200 made-up players today
node scripts/serve.mjs --trickle 10    # and one more every 10 seconds
node scripts/handmade.mjs review       # the days sent in from the builder, from D1, each with a Friday that fits
node scripts/handmade.mjs take all     # play every one that can be, each on the first free Friday that fits
node scripts/handmade.mjs take 12@2026-12-05 14  # or only these, on that date or the first Friday that fits
node scripts/handmade.mjs decline 13   # leave one out from now on, in learn/declined.json
node scripts/played.mjs                # pin the days played so far in learn/played.json
node scripts/join.mjs areas --dry      # what joining the waiting areas a week from now would do
node scripts/join.mjs areas            # and do it: pending.json to core.json, under a date in since
node scripts/join.mjs landmarks --dry  # the same for places, whose entries move to places/places.json
node scripts/check-dates.mjs           # the Check's test that no new date is too close
node scripts/proof.mjs                 # that this build is the game main builds, unless the data differs
node scripts/check-live.mjs            # that the live site deals the sets this build deals, as the Watch checks
```

`/dev/crowd.html` on the local server shows the comparison card for many
made-up crowds, `/dev/week.html` the coming days' sets on the map, with
`?from=` and `?days=`, `/dev/frame.html` the game at a phone, tablet or
desktop size, with a button that starts the day over, `/dev/review.html`
the days sent in, waiting or scheduled ahead, from `build/review.json`, each
with its date, to look over. `/dev/week.html` tries such a
day with `?dag=<date>.<link code>`. The `review-days` skill in
`.claude/skills/` takes them to a pull request and changes what the owner asks. `/bygg/` is the day
builder, also on the live site, linked from the end screen on a day a player
earns it: a day made by hand on
a map of everything in the data, core or not, sent in with suggested changes
to what the game asks. `serve.mjs` mounts `dev/` itself (`DEV_MOUNTS` in
`scripts/lib/site.mjs`), so the site build leaves it out. `bygg/` is in the
site, but outside the offline worker and the name of the code cache.
`plans/handmade.md` holds the builder's decisions and what is still open.
`plans/crowd.md` holds the card's decisions and what is still open.
`plans/pending.md` holds what waits to join the game, how it was chosen, and
what has to happen before it goes live.
`plans/streets.md` holds how streets are chosen and what is still open.
`plans/release.md` holds how a batch of waiting names is released.

Read the skip count, not just the failures. Tests that need `build/`, `data/`
or a browser skip instead of failing, so a green run can be an empty one.

In a web session `.claude/hooks/session-start.sh` runs `prepare.mjs`, so nothing should
skip but Firefox and WebKit in `test/browsers.test.mjs`, which the sandbox
cannot download and the Check runs. Do not run the heavy pipeline there (`build-basemap.sh`,
`build-districts.mjs`, `build-streets.mjs`, `build-shapes.mjs`): it needs
osmium, Java and hosts the sandbox cannot reach.

## Layout

- `app/questions.mjs`: question types. Each one builds itself from the items,
  describes its prompt and what the map shows, and grades an answer.
- `app/daily.mjs`: the day's set, seeded from the local date, and the share text.
  From `SPACED` on, each deck is dealt so a target waits most of a round before
  it comes back, and nothing named on the map is asked within `SHOWN_GAP` days.
  Days before `SPACED` keep the deal they were played with, and a test pins them.
  A name listed under a date in `since` in `learn/core.json` joins on that
  date: every day before it is dealt and built as if it were not there, and
  the deck it joins is dealt anew from then, with the new names spread among
  the rest and what was asked lately at the back. Decks that gain nothing carry on.
  Names and places in `learn/pending.json` are checked by the build, shown in the
  builder and kept out of `quiz.json` until they move into `core.json` with a date,
  a place's entry into `places/places.json`.
  A place whose `apart` names another place is in that place's group from the
  day both are in play (`grouped`), so a new place can belong with a live one
  without changing it, and a krog in a group is dealt from the place deck, where
  the deck keeps a group apart. A decoy carries the dates it is offered
  between (`decoysOn`). The builder shows everything as it ends up: each place
  in its last version and group (`settled`), and the decoys that stay (`lasting`).
  A place in `places/places.json` can change on a date under `changes`: every
  day before it sees the place as it was, and the deal carries on.
  A day made by hand, under its date in `learn/days.json`, is played in place
  of the dealt one, credited to `by` and called its `title` when it has one,
  built from its targets, types and seeds the way the builder builds them,
  with each answer in a place of its own among the choices that day, and every deck is dealt anew the day after it, with what was
  asked lately at the back. It keeps from the map only what it asks itself,
  and the days before it are dealt and built as if it were not there.
  It is a Gästfredag on a Friday and a Gästdag on any other day (`guestDay`).
  `scripts/lib/made.mjs` checks a date fits it and that no other made day
  asks the same targets, and `scripts/lib/dates.mjs`
  that a date new since `main` is `SOONEST` days ahead or more.
  `learn/played.json` pins the set of every day already played, and a test
  fails if the data or the deal changes one, or dates anything on or before
  the last of them.
- `app/geo.mjs`: distances and containment.
- `app/crowd.mjs`: your view of the day's numbers, the polling schedule, and
  the end screen's comparison in words with every threshold it uses, and
  what unlocks the day builder (`UNLOCK`).
- `app/crowd-view.js`: the comparison card on the end screen: the chart, its
  hover and keyboard reading, and the waiting and paused states.
- `app/confetti.js`: the confetti for a score of 1000, loaded only when it is
  thrown.
- `app/map.js`: map layers, hiding labels, framing, and the pin a guess is
  set with.
- `app/palette.mjs`: the basemap palette and the answer colours, applied at
  load. The UI colours are in `app.css`. `test/palette.test.mjs` checks that
  every coloured basemap layer is recoloured.
- `app/app.js`: boot and the screens.
- `app/sw.js`: the offline worker. Each version answers only from its own
  cache, so a page never mixes versions. A new one waits until the page asks
  for it, which `app.js` does before the first answer of a page load or while
  the page is hidden, and then reloads; a reload resumes the saved day. Taking
over from a worker without that handshake, it reloads the old pages itself. A
  start that makes no progress for `STUCK` milliseconds on a page the worker
  answers drops the worker and the code caches and reloads, once per tab, since
  a worker that leaves a request unanswered also keeps the next one from taking
  over. The
  build stamps its cache names, and `serve.mjs` stamps them per request.
- `scripts/build-quiz.mjs`: curated data plus map data into `quiz.json`, with
  the long list's other places as `decoys` for "Vad ligger här?", worked out
  again on each date a place joins or changes, so a decoy leaves on the day
  the place it is joins and the days before keep theirs.
- `worker/`: the Cloudflare Worker. `results.mjs` checks a posted result
  against the day's set, which `sets.mjs` works out from `quiz.json`, stores
  it in D1 and answers with your first round, how many days in a row you have
  played, and the day's numbers.
  `live.mjs` writes the day's numbers to R2 for polling, from a post or the
  cron. `handmade.mjs` stores a day sent from the builder under the same
  player key as the sender's results, a few a day per player and a few
  hundred a day in all.
  `migrations/` is the schema, whose trigger keeps the running count,
  which `scripts/lib/d1.mjs` also loads into `node:sqlite` for `serve.mjs`
  and the tests; `scripts/lib/r2.mjs` stands in for the bucket. Deployed by
  `wrangler.jsonc`. `plans/live.md` has how the numbers travel and what they
  cost.

`questions.mjs`, `daily.mjs`, `crowd.mjs` and `geo.mjs` are pure and tested without a
browser, and so is `bygg/handmade.mjs`, the builder's questions, what a usual
day looks like, and what it sends:
`scripts/lib/resolve.mjs` resolves the site's absolute imports the way
`serve.mjs` mounts them. To add a question type, add it to `TYPES` and give it slots in
`plan` in `daily.mjs`.

## Conventions

`test/conventions.test.mjs` holds the ones a test can: comments, imports, pinned
tools, the shape of a commit's subject, and how long a file or a function may be.

- No framework, bundler or runtime dependencies. The browser loads the modules
  as written, and nothing under `app/` or `worker/` imports from `node_modules`.
  `package.json` holds the tools only, pinned exactly: `playwright-core` and
  `wrangler`. A new one needs a reason the standard library cannot meet.
- No code comments.
- No version history in docs or code: describe what is, not what was.
- UI text is Swedish.
- Phone and desktop matter equally.
- `main` takes changes only through a pull request whose Check passes, so
  work on a branch and open one.
- Commits are `Topic: a lowercase clause` with a prose body. The container's
  git identity is not the owner's, so commit with
  `-c user.name=… -c user.email=…` matching `git log`.
