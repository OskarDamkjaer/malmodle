# Recorded days

New data joins the game without a date. The days dealt so far are recorded,
and everything after them is dealt from the data as it is.

## Why

A day already dealt must not move. A date on every name and every change
says that indirectly: it has to be chosen far enough ahead and released
before it comes, the deal has to keep one era for each date, and nothing can
be removed or renamed, since every day since launch is dealt again from the
data to find what a later day asks. Recording the days says it directly.

## What holds

- `learn/played.json` records every day from launch through a last day: the
  ten questions of each, in order, as they were built. A recorded day is
  played from the record (`replayed` in `app/daily.mts`), and the build puts
  the record in `quiz.json`, so the page and the Worker read the same one.
- Every day after the last recorded one is dealt from the data as it is, in
  one era that starts the day after. Its decks are ordered by when each name
  was last asked or shown in the record, with names never asked spread
  evenly among them (`lastAsked`, `decksFrom`, `spread`).
- A commit that changes the data also records the days through `SOONEST`
  days ahead, as the base deals them: `node scripts/record.mjs` builds the
  base beside the working tree, deals the missing days with the base's own
  code and data, and writes them. The new data is in play from the first day
  after.
- A commit that leaves the data alone records nothing. The one era runs on
  for as long as the data stays, so the record grows only when the data
  changes.
- Every day not recorded is dealt anew when the data changes. Nobody has
  played it, so nobody sees it. The week ahead in `/dev/week.html` and
  `test/ahead/` shows what the days would ask, and holds until the next
  change of data.
- A made day in `learn/days.json` is played on its date as it was made.

## Why a day or more ahead

The commit is not the release. If the record ended on the day of the commit
and the release landed two nights later, the day between would have been
played with the old data and be dealt with the new. Nobody can play a past
day, so that alone does no harm, but the day the release lands on is being
played while it lands.

So the record reaches the day of the release:

- `scripts/record.mjs` records through `SOONEST` days ahead
  (`scripts/lib/made.mts`),
- the Check runs `node scripts/record.mjs --check`, which fails when the
  data differs from `main` and the record ends sooner than that, when a
  recorded day is not what `main` deals for it, or when a recorded day still
  to be played asks a name that is gone (`recordProblems` in
  `scripts/lib/record.mts`),
- the Deploy workflow runs `node scripts/check-live.mjs --release` before
  anything is built, which fails when the release would ask something else
  today or tomorrow than the live site does,
- the Watch runs `node scripts/check-live.mjs`, which fails once the first
  day `main` and the live site deal apart is `SOONEST` days away or less, so
  a merge that was not released is noticed while the record still covers it.

`check-live.mjs` deals the live site's days with the live site's own code:
it fetches the three modules that deal a day (`CODE` in
`scripts/lib/live.mts`) and `quiz.json` from it.
So the comparison holds across a release that changes how days are dealt.
It compares whole questions, not ids.

With a nightly release `SOONEST` can be 1 or 2.

## What a day is known by

`setId` is a hash of the day's ten names. The Worker stores a result under
its day and its set, and keeps a crowd for each set of a day
(`worker/results.mts`). So a day dealt two ways is two crowds that day and
nothing worse.

## Decided

- **A made day ahead is dealt around.** The one era runs on past it. On the
  made day no card is drawn, and a name it asks is left out of the days
  nearer to it than `WAIT` for its kind, a week for an area and two for a
  street or a place (`heldBy` in `app/daily.mts`). A card left out is not
  dealt again that round, since the made day asks it. So a made day needs no
  era of its own, and its names wait as long around it as any name does.
- **A recorded day is its questions, not only its names.** Each question is
  recorded with its type, its options in order, the decoys among them, what
  it shows and the region it asks within. Names alone would be built again
  from the data, and a name with new neighbours, or a place that has joined
  near the target, gives other options on a day recorded and still to be
  played. With the questions recorded, what a recorded day asks cannot
  change, whatever joins and however a question is built. The shapes are
  the data's, so a shape drawn anew still changes what a tap scores. The
  record is about 1.3 KB a day, in `learn/played.json` and in `quiz.json`.
- **The decoys have no dates.** They are worked out once, from the places as
  they are, since a recorded day carries the decoys it offered
  (`scripts/lib/quiz/decoys.mts`). Every place in the game is tied to the
  long list's entries by its OpenStreetMap ids.
- **A name that is gone.** A day that has passed needs only the name, to
  know when it was last asked: a question whose target, or what it shows, is
  not in the data is left out of the day, and the rest stands. A recorded
  day still to be played needs the item, so the Check refuses the removal
  until the day has passed.
- **The id stays a hash of the names.** A recorded day cannot ask anything
  else under its id, and the guard on a release compares whole questions for
  the days that are not recorded. Hashing the questions would give every
  recorded day another id than the one its results are stored under.

## Open

- **A record that has run out.** If a change of data is merged and not
  released before its last recorded day has passed, the release would deal
  the day being played anew, and the guard stops it. The way out today is to
  run the Deploy workflow with `redeal` set, at an hour when few play: that
  day then has two sets, and a player on the old one keeps it. Recording
  from the live site instead of from `main` would mend the record, and the
  Check would have to compare with the live site to accept it.
- **A change that only touches text.** Any file under `learn/`, `places/`,
  `landmarks/` or `config/` counts as a change of data, so a mended
  description also records and deals the days after anew. Comparing what
  the base and the working tree deal would tell the two apart.
- **Whether `SOONEST` should be 3 days.** It is how long a merge may wait
  for its release.
