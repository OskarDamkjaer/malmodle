# Descriptions from collected facts

Every name in the game has a short Swedish description for the end screen,
written only from source text collected beforehand and checked by script and
by a second reader. A missing description is better than an invented one.

## What a description is

One or two sentences, at most about 200 characters, dry and about the thing
itself: what it is, when, by whom, what it is known for. No marketing words,
no opinions, no "Malmös bästa", no addresses, opening hours or prices.

## Where the text is

| Kind | File | Field |
| --- | --- | --- |
| Places | `places/places.json` | `description`, `source` |
| Waiting places | `learn/pending.json` | `landmarks[].description`, `source` |
| Areas | `learn/about.json` | `areas[name].text`, `source` |
| Streets | `learn/streets.json` | `description`, `source` |
| Bridges | `learn/bridges.json` | `description`, `source` |

## How one is made

```
node scripts/facts-collect.mjs           # the facts for each name, --only a,b for some names
node scripts/descriptions-check.mjs      # what the script rejects, with reasons
node scripts/descriptions-merge.mjs      # what passed, into the files above
node scripts/descriptions-factcheck.mjs  # the verdicts of the check against the web, into the same files
node scripts/build-quiz.mjs
node --test 'test/*.test.mjs'
```

1. `facts-collect.mjs` gathers snippets of source text for a name, each with
   its URL. What it reads is in the script.
2. A writer, with those snippets and no web access, writes the text and gives
   a word-for-word quote for every statement.
3. `descriptions-check.mjs` rejects what its rules catch, and a second reader
   goes through what is left against the same snippets, cold.
4. `descriptions-merge.mjs` writes what passed.
5. The merged texts are checked once more against the web, and
   `descriptions-factcheck.mjs` writes the verdicts: keep, a corrected text
   that holds only what could be backed, or remove.

The writing and reading between the scripts are done by agents, and their
working files (`places/facts/`, `places/descriptions/`, `places/factcheck/`)
stay out of the repo. The merged text is what gets committed.

## Decisions

- **Only from the snippets.** Every statement is backed by a quote copied
  word for word. Nothing the writer knows on its own is used, however sure.
- **The research note is not a source.** The `why` note from the research
  behind a pick may be quoted only for a fact another snippet also has.
- **A text never says where a fact comes from** ("på kartan", "enligt
  webbplatsen"); it states the fact. The first year a place appears in
  OpenStreetMap is not when it opened, and is not used.
- **The second reader is strict.** Plausible but not in the snippets is
  unsupported. So is a statement about another branch or venue of the same
  name, promotion taken from the place's own website, a weekly schedule, and
  a text that never says what the place is.
- **On the web, the source has to be about this place in Malmö.**
- **One retry.** A rejected text goes back to the writer once, with the
  reason. If it fails again the name keeps no description.
