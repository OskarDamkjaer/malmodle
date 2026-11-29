# Places people know

Why the places in the game are the ones they are. The long list they were
picked from is built by `scripts/places-collect.mjs` into
`places/longlist.json`, and the ones picked are in `places/places.json`.

## Decisions

- **The bar.** A place belongs in the game if a Malmö resident would know
  where it is, would use it to give directions ("vid X"), and it will still be
  there in a few years. Popularity alone is not enough: a new restaurant with
  a lot of hype fails the last part.
- **Several independent sources, then a pick by hand.** The long list is
  gathered from guides, Wikivoyage, Visit Malmö, Wikipedia, Wikidata,
  OpenStreetMap and Malmö stad's register of public art, and scored in one
  function (`score` in `scripts/places-collect.mjs`) so the weights are easy
  to argue with. The score only orders the list. What joins is chosen by hand.
- **Names, coordinates and which source listed a place, nothing more.** Guide
  text is never copied into the repo. Descriptions are written from sources,
  as `plans/descriptions.md` says.
- **No Google, Tripadvisor or other commercial map data.** Their terms forbid
  storing it, which is what a static build does.
- **One kind, many categories.** Every place is a `landmark` with a
  `category`, so a pub is asked among pubs and not among churches.
- **No source for a description means not well known enough.**

If photographs are ever counted: many Flickr imports on Wikimedia Commons
carry the generic city point 55.604981, 13.003822 instead of a real location,
so files at exactly that point have to be dropped first.

## Open

- Who it is for: places most Malmö residents know, or places a newcomer
  should learn. The picks so far assume the first.
- Whether places in the neighbouring municipalities count. There is no rule
  for a single place; chains keep to Malmö's stadsdelar.
