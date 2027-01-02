# Ski resort game: data findings and plan

**Goal:** the boys learn the real layout of Alpental, Crystal Mountain and Alpine
Meadows by skiing them. Easy and silly to play, accurate where it matters.
**Status:** step 1 (Alpental look test) passed. Step 2 (ski test) is built, with lift signs and touch controls. Summit West and Summit Central were added for a friend; they share one map joined by the crossover trails. Alpine Meadows is built; its run names await a check (see ALPINE.md). Crystal Mountain is built; its names await a check too (see CRYSTAL.md).

## Can real data carry this? Yes.

Samples for all three resorts were downloaded and overlaid (images in
[`data-check/`](data-check/)). Lifts, runs and terrain line up by eye.

| | Alpental | Crystal | Alpine Meadows |
|---|---|---|---|
| Ground elevation (USGS lidar, 1 m) | yes, 2019 and 2021 surveys | yes, 2019 survey | yes, 2018 and 2022 surveys |
| Raw lidar listed (for trees) | yes | yes | yes |
| Aerial photos (NAIP, 0.6 m) | newest Oct 2023 | newest Aug 2023 | newest Aug 2024 |
| Lifts in OpenStreetMap | all 5 chairs + carpet | gondola, 9 chairs, carpet | 11 chairs, carpet, Base to Base Gondola |
| Named runs in OpenStreetMap | good, very detailed | good, very detailed | good |

Raw run counts are 129 (Alpental area), 152 (Crystal) and 281 (Alpine area).
They count line segments and include neighbours: Summit West and backcountry
routes for Alpental, much of the Olympic Valley side for Alpine Meadows.

### Sources

| What | Source | Terms |
|---|---|---|
| Terrain, lidar | USGS 3DEP | public domain |
| Aerial photos | USDA NAIP | public domain |
| Runs, lifts, towers, peaks, cliffs, buildings | OpenStreetMap | free with on-screen credit (ODbL) |
| Resort trail maps | resort websites | copyrighted: check against them, don't copy the artwork |

### Gaps, and what to do about them

1. **Photos are from summer or fall.** Draped on the ground they would look brown and green.
   Use them to locate rock, forest and clearings, and draw snow ourselves.
2. **Runs are mostly lines, not shapes.** Get run width from the gaps between trees.
3. **Trees: solved.** The raw lidar download is throttled to hours per resort, so
   tree positions and heights come from Meta's 1 m canopy height map (v2) instead.
   Against the Alpental aerial photo it matches clusters, glades and lift cuts. Small
   gaps are filled from the photo, and dense forest gets extra trees.
4. **Names need a human check.** OpenStreetMap mixes official names, local
   nicknames and backcountry routes. Lifts also change: Crystal replaced
   Rainier Express in 2025, and Alpental's Edelweiss chair is new.
   Compare each resort with its current official map.
5. **Lidar shows summer ground.** Smooth it slightly to act like a snowpack.

## The game

**Platform:** 3D in a web browser (plain JavaScript and Three.js, no build step). No install; built
for a computer with keyboard and mouse. Terrain is prepared ahead of time into small files,
so play needs no live map service.

**What must be true to life:** mountain shape, where trees and cliffs are, lift
lines, run names and difficulty, base buildings, and the skyline. Mt. Rainier
from the top of Crystal is a landmark, so distant terrain is included too.

**What is forgiving:** steering is left/right plus brake, with gentle auto-speed.
Crashes are funny and short. Boundary ropes turn you back.

**How it teaches the map:**
- Signs at real junctions, and the run name on screen as you enter it.
- Ride the actual lifts, with a view of the runs below.
- A trail map that starts blank and fills in as runs are skied.
- "Meet me at...": get to a named lift or run, with hints that fade over time.
- "Where am I?": dropped somewhere, look around, click the spot on the map.
- Turns earn skittles: 1 for an easy turn, up to 100 for a round, controlled turn on
  truly steep ground. Straight-lining, wiggling and circling earn nothing. (Built.)
- The yeti chases anyone who dawdles, and hides at real landmarks to be found.

## Build order

1. **Look test (Alpental).** Real terrain, snow, trees, lifts, sky, fly-around camera.
   *Pass: someone who skis there recognises it without labels.*
2. **Ski test.** Controls, riding lifts, crashes. *Pass: the boys want another run.*
3. **Learning layer.** Signs, fill-in map, "Meet me at...", yeti.
4. **Crystal**, with Mt. Rainier on the horizon.
5. **Alpine Meadows.**
6. **Polish.** Sound, weather, "Where am I?", saved progress.

Alpental goes first because it is the smallest, and its steep cliffs and trees are
the hardest test of realism. The data pipeline is one script with a settings file
per resort, so the other two are mostly name-checking and landmarks.

**Main risks:** drawing enough trees smoothly (use simple distant trees), and
steep real terrain being hard for kids (add steering help on steep runs).

## Decisions made

- **Device:** computer with keyboard and mouse. Phones and tablets get thumb controls with the same graphics.
- **Scope:** Alpental only and Alpine Meadows only, plus Crystal. Neighbouring
  areas (Summit West, Olympic Valley) are scenery, not skiable.
- **Text:** use real run names, signs and stats freely.
- Yetis teem across the boundary rope on every mountain (1,900 to 3,500 of them). Cross
  it and the nearest one runs over and tosses you back inside, without a crash. Others
  wander the runs: pass close for a high five (10 skittles), bump one and it flops over.
- Landmark trees (`landmarks` in a mountain's settings) get signs, a place in the lift
  finder and 100 skittles.
- Trail map (M, or the Map button): the real mountain from above, turned so straight ahead
  is up, with the skier in the middle. Pick any run, lift or lodge and "Guide me" leads there.
- Players (C, or "Change player"): name, skis or snowboard, coat, pants and helmet colors,
  tutu, unicorn horn. Each has their own jar of skittles, saved only on that device.
- Snow gems (`gems.js`): lines of 12 crystals in S curves down the runs, so chasing them means
  turning. 2 skittles each, 10 for the big last one, 25 more for the whole line. They come
  back after every lift ride. A chime climbs as you string them together; the menu turns
  sound off.
- Missions (G, or the pink button; `missions.js`): ski a run to the bottom, ride one lift and
  ski to another without taking a third, fetch a snack (free on that mission), high five 3
  yetis, grab 30 snow gems, find a landmark. They pay 300 to 1,000 skittles, double with no arrows. Only places the
  guide can reach are offered. Nothing is timed and nobody fails; leave a run and you try
  again from its top.
- Snacks: ski up to a lodge (`snacks` in `mountains.js`, menus in `snacks.js`). Prices and
  powers are made up; the food is what the real place is known for:
  - Alpental, West and Central: summitatsnoqualmie.com/dining (Tiroler Stube, Stan's Café,
    Timberhouse Café in the Central Lodge, Coyote's).
  - The Chalet and Alpine Lodge: palisadestahoe.com, dining and après. Alpine Lodge's page
    lists only soup, a salad bar and a bakery.
  - Crystal: from search results for crystalmountainresort.com/things-to-do/dining and
    reviews. The page itself could not be read, so check these. The cocoa, sandwich and
    cookie at Mountain Commons are guesses at its "coffee and quick items".

**Speed:** distant forests are drawn in 600 m blocks and distant mountains with fewer triangles; the game lowers its own sharpness when frames take over 20 ms.

**The rider's look:** modelled on what good ski games do (Steep, Shredders, Lonely Mountains: Snow Riders): a bold, simple shape in loose clothes, a low active stance, clean surfaces, goggles over a simple face, and skis and poles that match the coat. Players choose a man or a woman (braids and a closer cut). `data/people/*.bin` are made by `tools/rider/bake.py male female` (run from the repository with PEOPLE set) from MakeHuman body data, which is CC0 (public domain). In the game, `solve()` in `rider.js` bends the hips, knees and elbows to follow the skis.

**Lift stations:** `game/js/stations.js` has nine station shapes (glass barrel, faceted terminal, glass pod, open deck, A-frame, single tower with a roof, open wheel, counterweight frame, snowshed). The table `REAL` gives each lift its shape and colors, bottom and top, from the photo pages for each lift at liftblog.com (photos used only to look at, none are in the game). Armstrong's blue bottom comes from reader comments there; the look of the Base to Base Gondola's stations is a guess from its maker, Leitner-Poma.

**Skating.** Pushing on flats or uphill, a skier skates with the skis in a V (wider on steeper climbs), and a snowboarder takes the back foot out of the binding and kicks. It is only a change of look; the pushing speed is the same.

## Jumps, silly lines and losing skittles
- Tricks (`trick` in `game/js/ski.js`, `trickOf` in `game/js/judges.js`): in the air, steer to spin (letting go lines you up with the nearest half turn, and landing backwards is a clean 180), a fresh ↓ is a back flip, ↑ a front flip, Space a grab. One flip only starts when there is time to finish it; a second press goes for a double and can run out of sky. Each trick has its own points, halved each time it shows up in your last four jumps, and 100 more the first time a player ever lands it (`tricks` on the player). On phones the three buttons turn into the tricks while you are in the air.
- `game/js/judges.js`: three judges score each real jump out of 10. Yeti likes size, Patrol likes soft, straight landings, Grandma likes spins and style. A repeat of the same jump loses points, a personal best gains some. A landed jump pays its total in skittles, triple from 28.5 of 30; a fall pays nothing. Steering in the air spins the skier.
- `game/js/lines.js`: every line shown for trees, falls, walls, yetis and high fives. A shuffled bag uses each once before repeating.
- A crash, a bonked yeti or a yeti toss spills 10 skittles, never below zero. Nintendo star power prevents the loss from crashes and bonks.

## Races
- `game/js/race.js` lays gates down a run's own line (30 m apart, clear of trees, stopping where the run goes flat), runs the clock and draws the rival. `missions.js` offers one race in every set of missions, pays medals and keeps each player's best time (saved with the player, on this device only).
- `pipeline/races.js` makes `game/data/races/AREA.json`: a robot skis each course at several speeds. Only courses it gets down clean at two or more speeds, with at least 11 gates, are offered. Its best run, slowed by 12%, is the yeti. Run it again after changing a map, the trees or the skiing: courses whose gate count no longer matches are dropped.
- You choose who to race. `game/js/animals.js` has the penguin, bear, moose, yeti and fox; all follow the yeti's line, each at its own pace (`k`) and gold payout (`pay`). Once anyone has a time on a course, the family record can be raced too.
- Gold: beat your rival. Silver: within 15%. Bronze: within 35%. They pay 100%, 60% and 40% of the rival's gold, finishing pays 20%. A missed gate adds 2 seconds.

## Rocks and ski damage
- `terrain.rock(x, z)` repeats the ground shader's rock sums in JavaScript, so sparks fly exactly where rock is drawn. If the rock drawing in `terrain.js` changes, change both.
- `ski.js` `scrape`: skiing on rock wears the skis (`s.wear`, 0 to 1, saved with the player). About 150 m of solid rock breaks them: a crash, splinters, then loaners that are about 15% slower until a lodge sells new ones. Star power prevents wear.
- Lodges fix worn skis for 10 skittles and replace broken ones for 50, or for whatever you have if that is less, so nobody gets stuck.

## The Alpine look, checked against photos
Compared with public photos from the resort's blog and SnowBrains (used for comparison only, none are in the game).
- `sierra: true` in `mountains.js` turns on a deep blue sky, dark pines (some rounded, with bare trunks), red-brown volcanic rock, skied-up snow and bluer distance. Other mountains keep their own look.
- `outcrops` in `pipeline/alpine.json`: rock placed from the bare-ground survey plus the summer aerial photo, kept off green and blue runs. It lives in the blue channel of `core_bump.webp`.
- `towers`: the rocks on the Wolverine ridge, [x, z, height, half width], placed from the survey. `mogul_width`: The Face is bumped wall to wall.
- Lift cables fade with distance on every mountain.

Buildings: `game/js/lodges.js` draws every building from its real footprint. `LOOKS` and `PLACES` hold the roof, walls, windows and trim that photos show for each base lodge. Seen clearly in photos: Tye Creek, Alpine Lodge, Olympic House and the village around it, Silver Fir, Mountain Commons, Cascade Lodge. Seen only from far off or not at all: Granite Peaks, Pacific Crest, Alpental Lodge, and the West and Central base lodges.
