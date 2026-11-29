# Releasing a batch of names

Names wait in `learn/pending.json` until they join the game. This plan makes
that a routine: one command to move them, one to record the days dealt so
far, checks that cannot be forgotten, and nothing a player notices except
new questions. `plans/freeze.md` has why the days are recorded.

## What it guards against

- **A day being played that changes.** A browser on the old version deals
  the old set, and one on the new deals the new, so the day has two crowds.
- **A record that ends too soon.** The record protects the days it holds. If
  it ends on the day of the merge and the release comes two days later, the
  day it lands on is dealt anew while it is played.
- **The move itself.** A batch is dozens of names cut from one file and
  pasted into another.

## What holds

- A name in `learn/core.json` is in the game from the first day after the
  last one in `learn/played.json`. Every recorded day is played as recorded
  (`app/daily.mts`).
- The decoys of "Vad ligger här?" are worked out from the places as they
  are, and a recorded day keeps the ones it offered
  (`scripts/lib/quiz/decoys.mts`).
- A description or a link can change without rebuilding the map data
  (`scripts/lib/dev-assets.mts`).

## The commands

```
node scripts/join.mjs areas streets bridges            # every waiting name of those kinds
node scripts/join.mjs landmarks                        # every waiting place
node scripts/join.mjs --names "Kroksbäck, Hamngatan"   # only these
node scripts/join.mjs areas --dry                      # say what would happen, write nothing
node scripts/record.mjs                                # record the days through SOONEST days ahead, as main deals them
node scripts/record.mjs --dry                          # say how many, write nothing
```

`join.mjs`, in order, stopping at the first thing that is wrong:

1. Pick the names: the given sections of `learn/pending.json`, `--names`, or
   both.
2. Refuse a name without a description, and an area, street or bridge whose
   description is not `verified` (`scripts/lib/join.mts`).
3. Move the names: out of their section in `pending.json`, onto the end of
   the same section in `core.json`. A place's whole entry goes to the end of
   `places/places.json`. `scripts/lib/join.mts` writes each file in its own
   shape, `core.json` wrapped at 79 columns, and a test reads and writes the
   three untouched files and gets the same bytes.
4. Build the quiz from the moved files, through `--core`, `--pending` and
   `--places`, to a temporary folder. Print how many names join each deck,
   the first day each would be asked over 60 days from the day after the
   record, and the names not asked within those 60.
5. Write `core.json`, `pending.json`, and `places.json` if a place moved,
   unless `--dry`, and say what is left to do: record, rebuild, run the
   tests, commit, open a pull request and merge it, and for places, that the
   map data needs a release for its new inputs.

`record.mjs` builds `--base` (`origin/main` by default) in a worktree of its
own, deals every day the record lacks through `SOONEST` days ahead with the
base's code and data, and writes them to `learn/played.json`, a question a
line. It writes nothing if a day already recorded is not what the base
deals. `--base` can be any commit, so the days can be recorded from the
commit that is live.

## The checks

A test cannot compare a day with today: it would pass on the day it was
written and fail a month later. So the comparison is with `main`, in the
Check, by `node scripts/record.mjs --check`. When no file under `learn/`,
`places/`, `landmarks/` or `config/` differs from `main` it passes, and
`scripts/proof.mjs` then holds that the build is the game `main` builds.
When one differs it builds `main` and fails

- if a recorded day is not what `main` deals for it, whether `main` has it
  recorded or deals it from its data,
- if the record ends sooner than `SOONEST` days ahead,
- if a recorded day from today on asks or shows a name that is not in the
  game.

What it decides is `recordProblems` in `scripts/lib/record.mts`, a pure
function of the record, a deal, the names and today, tested in
`test/release.test.mjs`. The build itself refuses a record that skips a day
or holds a made day as another day (`scripts/lib/quiz/checks.mts`).

Merging releases nothing: a release is started by hand, with the Deploy
workflow. Its first step is `node scripts/check-live.mjs --release`, which
stops a release that would change today's questions or tomorrow's from what
the live site asks. The Watch runs `scripts/check-live.mjs`, which fails
once `main` and the live site deal a day apart that is `SOONEST` days away
or less, so a merge that was not released is noticed while the record
covers the days between.

## Not covered

- **Refreshing the map data.** A scheduled workflow that rebuilds from fresh
  OpenStreetMap data, runs the tests and opens a pull request. Shapes move
  and scores with them; sets do not.

## Open

- Whether a batch should be spread over several releases. Many names at once
  deal three decks anew on one day.
