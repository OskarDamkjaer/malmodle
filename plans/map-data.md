# Map data that is built the same twice

A plan, not built. Three things that wait on each other, in this order: the
OpenStreetMap extract is pinned, the Check builds the map data when a pull
request changes what it is built from, and the modules the build reads get
their types.

## Why

The map data is the basemap archive, the delområde polygons, the street
index and the shapes of places and bridges. The Map data workflow builds it
and publishes it as a release named after a hash of everything the build
reads (`scripts/lib/dev-assets.mts`).

- `scripts/build-basemap.sh` downloads `sweden-latest.osm.pbf` from
  Geofabrik. So any change to a file the build reads, a type or a renamed
  variable included, builds from another day's OpenStreetMap. Shapes move,
  and what an answer scores moves with them.
- That is why `app/geo.mjs`, `scripts/lib/geo.mjs` and the four build
  scripts have their types written beside them and are otherwise left
  alone, and why a change to them cannot be shown to change nothing.
- A pull request that changes one of those inputs fails its Check at the
  fetch, until the owner starts the Map data workflow by hand on its branch
  (`CONTRIBUTING.md`).

## 1. The extract is pinned

Every step reads one file: the clip to the bounding box,
`data/cache/malmo.osm.pbf`. `build-basemap.sh` makes it from the Sweden
extract, and the three other scripts read it.

- The clip is kept as a release of its own, named by its date, with its
  SHA-256 beside it.
- A file under `config/` names the date and the hash. It is an input of the
  map data like `config/bbox.json`, so it is in the name of the map data's
  release.
- The build fetches the clip that file names and checks the hash. It
  downloads nothing from Geofabrik.
- Refreshing OpenStreetMap is a pull request that changes the date: a
  script downloads the Sweden extract, clips it, publishes the clip and
  writes the file. What moved is then that pull request's to show, as
  `plans/release.md` asks of a refresh.

Then the same inputs build the same OpenStreetMap, and a build takes
minutes, since the 772 MB download and the clip are gone from it.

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

- Whether the basemap archive comes out the same twice. Planetiler also
  downloads sources of its own (`--download`), which are not pinned, and
  its output may not be byte for byte the same on two runs. If not, the
  proof in 3 compares the three files the quiz is built from and leaves the
  archive, which is only drawn.
- How large the clip is. It has to fit as a release asset, which it will
  unless it is far larger than the 10 MB archive made from it.
- Whether the first pinned clip can be the one the live map data was built
  from. If that file is gone, the first pin moves shapes once, like any
  refresh.
- How often to refresh. `CONTRIBUTING.md` says every few months, and
  `plans/handmade.md` wants one before people are asked to build days.
