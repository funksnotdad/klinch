# Research — tier 1 layout (2026-11-19, #81)

Request: the tier under all of Кромка; then the playtest said «rooms too big, tunnels too narrow and
too many, too long and alike — put mini-rooms, collectors, secret rooms on them; base the level on a
known large maze».

Sources:
- The Alexandrian, «Jaquaying the Dungeon» and «Xandering the Dungeon, Part 2: Techniques»
  (thealexandrian.net/wordpress/13085, …/13103): loops, multiple entrances, several level
  connections, discontinuous links, secret and unusual paths, sub-levels. The analysed classic
  (Caverns of Thracia, level 1): three separate entrances, two conventional ways down and eight
  unconventional or secret ones.
- Sly Flourish, «Simpler Jaquay-style maps» (slyflourish.com/simpler_jaquay_style_maps.html): the
  test of a map — loops, multiple paths and entrances, asymmetry, secret doors, shortcuts; failure
  signs — one entrance into a hub, tight «loops» around a block, dead-end traps.
- 19th-century city sewer plans (Paris, Emmery 1861; maps.princeton.edu, Rumsey «Égouts de Paris»
  1821): a hierarchy — the main collector under the boulevard, collectors under the streets, a
  branch to every house; manholes and access shafts along the runs.
We take the STRUCTURE (patterns), not a copied map: the plan of the town stays our base.

What it changes in tools/make-tier1.mjs:
1. Three widths: ':' main collector 6 m (descent road and gate road — the spine), ',' collector 4 m,
   ';' crawl 2.4 m with a low earth vault (breaks between cellars, drains to doors).
2. Long runs broken every ≤ 8 cells (a check in the generator): wells (shaft to a street grate,
   cold light from above), sumps, niches right off the collector.
3. Three ways up (the Пролом, the gravediggers' cellars, Marten's crawl to the convoy yard), two
   ways down (the gravediggers' stair, the overflow drop by the fissure).
4. Secret masonry (secretAt): three caches behind a wall a shade fresher than the rest; the hint
   shows only when the hero faces it.
5. House cellars are low (3.6 m vault); chambers and ravines keep the height; the big ravine and the
   store shrank.
