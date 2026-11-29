# Working on Malmödle

How to run it, what the data files hold, how the map data is built and how
the site is hosted. How a thing works is in the code it names, and
[`plans/`](plans) holds why things are as they are.

## Running it locally

Needs Node 22.18 or later and the `gh` CLI. `npm install` fetches the tools:
`playwright-core` for the browser tests, `wrangler` for the Worker,
`typescript` for the type check and `knip` for finding what nothing uses. The site itself needs none of them: Node
takes the types away when it serves or builds the site.

```
node scripts/prepare.mjs             # fetch and build what the site and the tests need
node scripts/serve.mjs               # http://127.0.0.1:8080
```

After a change to the data, `node scripts/build-quiz.mjs` alone is enough.
The Check, the deploy, the Watch and the web session's hook run `prepare.mjs`
too.

`serve.mjs` also answers the API, from an SQLite database in memory (or
`--db file`), and the day's numbers under `/live/` in place of the R2 bucket.
`--fake 200` fills today with 200 made-up players and `--trickle 10` adds one
more every 10 seconds. It serves `dev/`, which is never part of the built
site: `/dev/crowd.html` (the comparison card for made-up crowds),
`/dev/week.html` (the coming days' sets on the map), `/dev/frame.html` (the
game at a phone's, a tablet's or a desktop's size) and `/dev/review.html`
(the days sent in). A `POST` to `/dev/release` makes it serve the offline worker
as a new version, which is how the tests release.

## The day builder

`/bygg/` is the day builder, also at malmodle.se/bygg. The end screen links to
it on a day a player earns it (`UNLOCK` in `app/crowd.mts`). A finished day
is sent to the Worker, which stores it in the `handmade` table under the same
player key as that browser's results. The builder stays out of the offline
worker and out of the name of the game's code cache, so changing it never
sends players a new version. `plans/handmade.md` has its decisions.

```
node scripts/handmade.mjs review            # the days waiting, each with a suggested date, into build/review.json
node scripts/handmade.mjs take all          # play every waiting day that can be, each on the first free Friday that fits
node scripts/handmade.mjs take 12 14        # or only days 12 and 14
node scripts/handmade.mjs take 12@2027-01-05  # or on that date, if it fits
node scripts/handmade.mjs decline 13        # leave day 13 out from now on
node scripts/handmade.mjs review --db file.db  # the same from serve.mjs's database instead of D1
```

Reading D1 goes through `wrangler`, so it needs a login to the Cloudflare
account. Nothing writes to D1: a taken day goes into `learn/days.json` and a
declined day's number into `learn/declined.json`. What makes a date fit a day
is in `scripts/handmade.mjs` and `scripts/lib/made.mts`. The `review-days`
skill in `.claude/skills/` takes the waiting days to a pull request.

## The data

- `learn/core.json`: which names the game asks about.
- `learn/pending.json`: what is on its way in. `areas`, `streets` and
  `bridges` list names the curated data already has, and `landmarks` holds
  whole place entries, shaped like those in `places/places.json`. The build
  checks every one, gives them to the day builder, and leaves them out of the
  game.
- `learn/played.json`: the ten questions of every day from launch through
  a last day, as they were built. A recorded day is played from it, and
  every day after is dealt from the data as it is. `scripts/record.mjs`
  writes it, and nothing else should.
- `learn/days.json`: days made by hand, under the date they are played, with
  the name to credit and each question's target, type and seed.
- `learn/declined.json`: the numbers of the days sent in that are left out.
- `learn/about.json`, `learn/bridges.json`, `learn/streets.json`: the
  descriptions, the bridges and the streets.
- `learn/sources.json`: a link for a name whose entry has none, and
  `unlinked`, the names shown without "Läs mer". A link stays only when the
  page is about exactly that thing: its own Swedish Wikipedia article, its
  page on malmo.se, or the place's own site, with English Wikipedia where
  there is no Swedish article. A place without a link gets one to Google Maps
  instead, and a street, area or bridge none (`readMore` in
  `app/questions.mts`).
- `learn/regions.json`: the delområden in each of the ten stadsdelar. The
  build merges them into the outlines a chain is asked within.
- `places/places.json`: the places the game asks about, each with its
  `category` and OpenStreetMap ids. `apart` names the place a place belongs
  with, and a chain lists its `branches` and says how it is asked under
  `asked`.
- `places/longlist.json`: the wider pool the places came from, by category.
  The build takes the ones the game does not ask about as decoys for "Vad
  ligger här?" (`scripts/lib/quiz/decoys.mts`).
- `places/parked.json`: art kept for a later picture question. Nothing reads it.
- `config/bbox.json`: the part of the world the map covers.

`build-quiz.mjs --all` builds every place rather than only the ones in
`core.json`, for the builder.

## Changing the data

Whatever changes under `learn/`, `places/`, `landmarks/` or `config/` is in
play from the first day after the last one recorded, and every day after
that is dealt anew. The days up to then are recorded first, so the day a
release lands on is asked as it was before it.

```
node scripts/join.mjs areas streets bridges          # every waiting name of those kinds
node scripts/join.mjs landmarks                      # every waiting place
node scripts/join.mjs --names "Kroksbäck, Hamngatan" # only these
node scripts/join.mjs areas --dry                    # say what would happen, write nothing
node scripts/record.mjs                              # record the days through SOONEST days ahead
```

`join.mjs` moves names from `learn/pending.json` to `learn/core.json`, and a
place's entry to `places/places.json`. `record.mjs` builds `main` beside the
working tree and writes the days the record lacks, through `SOONEST` days
ahead (`scripts/lib/made.mts`), as `main` deals them. `plans/release.md` has
what they guard against.

After a change of data, by hand, by `join.mjs` or by `handmade.mjs take`:
run `node scripts/record.mjs`, rebuild the quiz, run the tests, open a pull
request, and once it is merged start a release (below) before the last
recorded day has passed.

Three checks hold this together:

- `node scripts/record.mjs --check`, in the Check: when the data differs
  from `main`, every recorded day has to be what `main` deals for it, the
  record has to reach `SOONEST` days ahead or more, and no recorded day
  still to be played may ask a name that is gone.
- `node scripts/proof.mjs`, in the Check: a pull request that changes nothing
  under `learn/`, `places/`, `landmarks/` or `config/` has to build the game
  `main` builds. One that means to change the game without touching the data
  carries the label `changes the game`.
- `node scripts/check-live.mjs`, in the Watch: the live site has to deal the
  days `main` deals for the days closest ahead, so a release that was
  forgotten is noticed. With `--release`, as the first step of a release:
  today and tomorrow have to be asked as the live site asks them.

## Rebuilding the map data

Needs `osmium` and Java 21. The Map data workflow
(`.github/workflows/map-data.yml`) runs these on every push to `main`, as
the first step of the Candidate workflow, and publishes the result as a
release, which `fetch-dev-assets.mjs` fetches:

```
scripts/build-basemap.sh             # OpenStreetMap → data/cache/malmo.pmtiles
node scripts/build-districts.mjs     # → build/data/districts.geojson
node scripts/build-streets.mjs       # → data/cache/streets.json
node scripts/build-shapes.mjs        # → data/cache/shapes.json, outlines and street addresses of places and bridges
```

The release is named after a hash of everything these steps read
(`scripts/lib/dev-assets.mts`): the four scripts, the modules they import,
and `places/places.json`, `learn/bridges.json` and `config/bbox.json`,
without the fields that hold only text and links. Changing any of them
rebuilds the map data on the next push to `main`, from a fresh OpenStreetMap
extract. Until then the Check of a pull request that changes one fails at the
fetch: start the Map data workflow by hand on the pull request's branch,
which publishes the release its inputs name, and run the Check again.

Locally, `build-basemap.sh` downloads a new extract once the one it has is a
month old. `node scripts/places-collect.mjs --refresh` fetches the long list
anew.

## Tests

```
npm test                             # node --test 'test/*.test.mjs'
npm run test:live                    # node --test 'test/live/*.test.mjs'
node --test 'test/ahead/*.test.mjs'  # the coming week, played in a browser
```

Tests that need built data or a browser skip when those are missing, and the
Check fails if a single one skips. The browser is driven by `playwright-core`,
using its own Chromium or else the installed Chrome. Firefox and WebKit come
from `npx playwright-core install firefox webkit`. Firefox has no WebGL
without a display, so on a machine without one run the tests as
`HEADED=1 xvfb-run -a node --test 'test/*.test.mjs'`, as the Check does.

The browser tests play one day, `DAY` in `test/browser.mjs`, whatever day it
is, on a clock shifted to noon that day (`scripts/lib/clock.mts`). The days
to come are played by `test/ahead`, which the Watch runs.

`test/live` checks a deployed site and never finishes a day, so it never
posts a result or counts as a player. `SITES` picks the sites (malmodle.se by
default) and `BUILD` the built site to compare with.

## Hosting

The site and its API run as one Cloudflare Worker (`wrangler.jsonc`): the
built site as static assets, `worker/` for `/api/`, a D1 database for the
results, and an R2 bucket at data.malmodle.se for the day's numbers the end
screen polls. Setting up the bucket is in `plans/live.md`.

A release is started by hand: the Deploy workflow
(`.github/workflows/deploy.yml`), run on `main`, checks that the release
leaves the day being played as the live site deals it, builds and tests the
site once, migrates the database, deploys the Worker, publishes the same build to
GitHub Pages at malmoe.damk.eu, and then runs `test/live` against both.
Nothing is released by a push. A failure after the release means fixing
forward; nothing is rolled back. Run with `redeal` set, it releases although
the day being played changes (`plans/freeze.md`).

Every push to `main` builds a release candidate
(`.github/workflows/candidate.yml`): the site as tested in three browsers,
kept for 30 days as an artifact named `site-` and the commit it was built
from.

`node scripts/build-site.mjs` builds the same folder locally in `build/site`.
Addresses the site no longer has, `MOVED` in `scripts/lib/site.mts`, get a
page that sends the visitor to the start page. On GitHub Pages there is no
API: the post is refused, and the end screen leaves the comparison out.

A player gets a new build the next time they open the site: the page switches
to it and reloads if nothing has been answered since it loaded, or else once
it is hidden (`app/sw.js`, and the handshake in `app/boot.mts`).

`.github/workflows/watch.yml` checks the live site: that the page and
`quiz.json` load, that the Worker answers a bad post with 400, that the live
site deals what `main` deals, and that the coming week can be played from
`main`. It writes nothing.

Set up once:

```
npx wrangler d1 create malmodle      # put the id in wrangler.jsonc
```

and give the repository the secrets `CLOUDFLARE_API_TOKEN` (Workers, D1, R2 and
the malmodle.se zone, edit) and `CLOUDFLARE_ACCOUNT_ID`. The domain is
attached by the deploy, so the malmodle.se zone has to be on the same
Cloudflare account.
