# Map data that is built the same twice

Three things that wait on each other, in this order: the OpenStreetMap
extract is pinned, the Check builds the map data when a pull request changes
what it is built from, and the modules the build reads get their types. The
first is built, and waits for its first clip: `config/osm.json` names a
clip that is not there, and has to name the one the first run published.

## Why

The map data is the basemap archive, the delområde polygons, the street
index and the shapes of places and bridges. The Map data workflow builds it
and publishes it as a release named after a hash of everything the build
reads (`scripts/lib/dev-assets.mts`).

- A build that downloads `sweden-latest.osm.pbf` from Geofabrik reads
  another day's OpenStreetMap each time. Then any change to a file the
  build reads, a type or a renamed variable included, moves shapes, and
  what an answer scores with them. The pin ends that.
- That is why `app/geo.mjs`, `scripts/lib/geo.mjs` and the four build
  scripts have their types written beside them and are otherwise left
  alone, and why a change to them cannot be shown to change nothing.
- A pull request that changes one of those inputs fails its Check at the
  fetch, until the owner starts the Map data workflow by hand on its branch
  (`CONTRIBUTING.md`).

## 1. The extract is pinned

Every step reads one file: the clip to the bounding box,
`data/cache/malmo.osm.pbf`. `build-basemap.sh` fetches it, and the three
other scripts read it.

- `scripts/clip.mjs` clips a Sweden extract from Geofabrik, the latest or a
  day's, and with `--publish` keeps the clip as a release of its own with
  its SHA-256 beside it. The release is named `osm-` and the day of the
  newest edit in the clip, which the clip itself says, whichever extract it
  was cut from.
- It writes the date and the hash to `config/osm.json`, the pin. The pin is
  an input of the map data like `config/bbox.json`, so it is in the name of
  the map data's release (`test/dev-assets.test.mjs`).
- `build-basemap.sh` fetches the clip with `scripts/fetch-clip.mjs`, which
  takes only the bytes with the pin's hash (`scripts/lib/clip.mts`,
  `test/clip.test.mjs`). It downloads nothing from Geofabrik.
- `scripts/moved.mjs` builds the polygons, the street index and the shapes
  from a clip and says by name what differs from the map data at hand.
- The Map data workflow, started by hand with `clip` ticked, clips,
  compares and publishes, and builds no map data.
- Refreshing OpenStreetMap is a pull request that changes the pin. What
  moved is that pull request's to show, as `plans/release.md` asks of a
  refresh. `scripts/proof.mjs` runs for it, so a refresh that moves the
  game carries the label `changes the game`.

So the same inputs build the same OpenStreetMap, and a build takes
minutes, with no 772 MB download and no clipping in it.

Geofabrik's own dated files are not used as the pin. How long they are kept
has not been checked, and a pin that can vanish is not one.

## 2. The Check builds the map data

With the clip pinned, building is cheap enough for a pull request.

- When the release the inputs name is missing, the Check builds the map
  data and tests against it.
- It does not publish from a pull request. The Candidate workflow publishes
  on `main`, as now. A pull request's build is kept as an artifact of its
  run.

Not publishing keeps a pull request from writing to the repository's
releases, which a Check has no business doing.

## 3. Types for the modules the build reads

`app/geo.mjs` and `scripts/lib/geo.mjs` become `.mts`, and the four build
scripts a few lines over typed modules, as `build-quiz.mjs` is over
`scripts/lib/quiz/`.

The pull request renames the map data's release, so it builds anew. With
the clip pinned, the proof is that the new build is the old one: the same
polygons, street index and shapes, byte for byte, and the same quiz files.

## Open

- Whether the first pinned clip is the one the live map data was built
  from. The files in `dev-assets-c9059d872891` carry a local user's id and
  two dates, 22 and 28 November 2026, so it was built on the owner's
  machine and not by the workflow, and the clip it was built from is on
  that machine if anywhere. `node scripts/moved.mjs` there says whether it
  is, and `node scripts/clip.mjs --keep --publish` pins it. Failing that,
  the Sweden extract of 21 or 22 November is the likeliest, while Geofabrik
  keeps it. If no clip builds the same three files, the first pin moves
  shapes once, like any refresh, and what an answer scores near a moved
  edge with them. Which days are dealt does not move unless a name comes or
  goes.
- Whether the basemap archive comes out the same twice. Planetiler also
  downloads sources of its own (`--download`), which are not pinned, and
  its output may not be byte for byte the same on two runs. The archive is
  not only drawn: the quiz build reads the lines of the streets and the
  roads a street view stands on from its tiles (`scripts/lib/quiz/`). So
  `moved.mjs`, which builds no archive, cannot say that a clip moves
  nothing. The proof of a whole build can: the quiz files come out the
  same or they do not.
- Whether two versions of osmium write the same files from one clip. The
  runner's comes from its image. If they do not, the version is an input
  that is not in the release's name.
- How often to refresh. `CONTRIBUTING.md` says every few months, and
  `plans/handmade.md` wants one before people are asked to build days.
