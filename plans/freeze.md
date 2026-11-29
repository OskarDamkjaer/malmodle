# Recorded days in place of dates

A plan, not built. New data joins the game without a date: the days dealt so
far are recorded, and everything after them is dealt from the data as it is.

## Why

A name joins on a date under `since` in `learn/core.json`, and a place
changes on a date under `changes`. The dates exist to say one thing: a day
already dealt does not move. They say it indirectly, and it costs

- a date to choose, far enough ahead, and a release to remember before it,
- a chain of eras in `app/daily.mts`, one for each date and one after each
  made day, each built from the one before,
- `scripts/join.mjs`, most of which is about the date,
- nothing can be removed or renamed, since every day since launch is dealt
  again from the data to find what a later day asks.

Recording the days says the same thing directly.

## What holds

- `learn/played.json` records the ten names of every day through a last
  day. A recorded day asks those names, built into questions as a dealt day
  is.
- Every day after the last recorded one is dealt from the data as it is, in
  one era that starts the day after. Its decks are ordered by when each name
  was last asked in the record, with names never asked spread evenly among
  them, as an era's decks are ordered now (`lastShown`, `spread`).
- A commit that changes the data also records the days through a day or
  more ahead, dealt with the data as it was. One script does both checks and
  the recording. The new data is in play from the first day after.
- A commit that leaves the data alone records nothing. The one era runs on
  for as long as the data stays, so the record grows only when the data
  changes.
- Every day not recorded is dealt anew when the data changes. Nobody has
  played it, so nobody sees it. The week ahead in `/dev/week.html` and
  `test/ahead/` shows what the days would ask, and holds until the next
  change of data.
- A made day in `learn/days.json` is played on its date as now.

## Why a day or more ahead

The commit is not the release. If the record ends on the day of the commit
and the release lands two nights later, the day between was played with the
old data and is dealt with the new. Nobody can play a past day, so that
alone does no harm, but the day the release lands on is being played while
it lands.

So the record reaches the day of the release:

- the script records through `SOONEST` days ahead,
- the Check fails when a change of data leaves the record ending sooner
  than that, as `scripts/check-dates.mjs` does for a date,
- the release does not go out when it would deal today another set than the
  live site does. `scripts/check-live.mjs` makes that comparison for the
  Watch.

With the nightly release `SOONEST` can be 1 or 2.

## What a day is known by

`setId` is a hash of the day's ten names. The Worker stores a result under
its day and its set, and keeps a crowd for each set of a day
(`worker/results.mts`). So a day dealt two ways is two crowds that day and
nothing worse.

The id does not see what an item holds. A shape drawn anew or other options
for a name in today's set changes what an answer scores, under the same id,
if a release lands during the day. A release at night does not have that. If
it should be seen, the id hashes the built questions, and the guard above
then stops such a release too.

## What goes

- `since` and `changes` in the data, and `inPlay`, `asOf`, `onDay`,
  `settled`, the chain of eras and the dealing before `SPACED` in
  `app/daily.mts`.
- The date in `scripts/join.mjs`, which is left moving names from
  `learn/pending.json`.
- `scripts/played.mjs` as a command of its own.
- `since` and `until` on the decoys (`scripts/lib/quiz/decoys.mts`), if a
  recorded day can take the decoys of the day it is built on.

## The switch

One release changes how every day is dealt. It is safe when

- every day from launch through the day of the release is recorded first,
  from the game as it is, and each recorded day gets the set id
  `learn/played.json` pins for it now,
- the days after are dealt anew, once.

`scripts/proof.mjs` proves that a pull request that leaves the data alone
builds the game `main` builds. After the switch it proves the recorded days
and the era after them, which is the same promise.

It waits for the nightly release, since the guard is part of the release.

## Open

- Whether a made day ahead still starts an era the day after it, as now, or
  the one era deals around it.
- Whether a recorded day needs more than its names. The types and the
  options come from the date and the data. A name with new neighbours gets
  other options on a recorded day that is still to be played.
- Whether the decoys can lose their dates, as above.
- What a recorded day does with a name that is gone. A past day needs only
  the name, to know when it was last asked. A recorded day still to be
  played needs the item, so a removal waits until the record's last day has
  passed, or the check refuses it.
- Whether the id should hash the built questions.
