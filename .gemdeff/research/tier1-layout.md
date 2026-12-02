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

Relief (2026-12-02, author's decisions): the floor has steps of 60 and 120 cm (level.rise, made by
tools/relief-tier1.mjs). Cellars and hall platforms sit higher, some rooms lower. Up only by the
steps in their own places (level.treads), down by jumping off any edge with no damage. The water
runs in a channel by one wall of each collector (level.channel), 120 cm wide (180 in the main
one), its bed 80 cm down and the water 40 cm below the berm, flowing toward the sink and falling
where the floor steps down. The channel blocks the way (level.banks): it is crossed only by a
footbridge (level.footbridges), and a spoke with none past it is a dead end (B-w, B-e).

One way down (2026-12-02, the author's list 4): the gravediggers' stair has caved in and the overflow drain
is a dry room. The way to tier 2 is the hatch at the bottom of the pool under the square, in a pit a whole
floor deep under the lower drains (js/LevelsTier1Low.js, the third floor of the level). The wheel of the pump
room lets the pool out; the hero jumps in over the broken parapet (4 HP) or takes the rungs, and climbs back
by them. The hatch's grate opens with Тибо's key, and from then on the pool stays dry. Between tiers there is
now one connection, behind the master of the tier; the loops stay inside the tier.
