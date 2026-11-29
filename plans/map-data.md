# Map data that is built the same twice

Three things that wait on each other, in this order: the OpenStreetMap
extract is pinned, the Check builds the map data when a pull request changes
what it is built from, and the modules the build reads get their types. The
tools of the first are built. The pin itself waits for the first clip to be
published, and the rest waits for the pin.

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

Built:

- `scripts/clip.mjs` clips a Sweden extract from Geofabrik, the latest or a
  day's, and with `--publish` keeps the clip as a release of its own with
  its SHA-256 beside it. The release is named `osm-` and the day of the
  newest edit in the clip, which the clip itself says, whichever extract it
  was cut from.
- It writes the date and the hash to a file under `config/`, the pin.
- `scripts/fetch-clip.mjs` fetches the clip the pin names and takes only
  the bytes with that hash (`scripts/lib/clip.mts`, `test/clip.test.mjs`).
- `scripts/moved.mjs` builds the polygons, the street index and the shapes
  from a clip and says by name what differs from the map data at hand. That
  is what a refresh has to show, as `plans/release.md` asks of one.
- The Map data workflow, started by hand with `clip` ticked, does all four
  and builds no map data.

Waiting for the first clip:

- The pin is committed. `build-basemap.sh` fetches the clip it names and
  downloads nothing from Geofabrik. The pin is then an input of the map
  data like `config/bbox.json`, so it is in the name of the map data's
  release.
- Refreshing OpenStreetMap is then a pull request that changes the pin, and
  what moved is that pull request's to show.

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
- A change under `config/` counts as a change to the data, so
  `scripts/proof.mjs` steps aside for a pull request that changes the pin.
  For the first pin and for 3 the map data is meant to stay the same, and
  the proof should say so.
- How often to refresh. `CONTRIBUTING.md` says every few months, and
  `plans/handmade.md` wants one before people are asked to build days.
