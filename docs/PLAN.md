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
- Yetis live across the boundary rope on every mountain. Cross it and the nearest
  one throws you back in, without a crash. Landmark trees (`landmarks` in a
  mountain's settings) get signs, a place in the lift finder and 100 skittles.
- Trail map (M, or the Map button): the real mountain from above with the lodge at
  the bottom. Pick any run, lift or lodge and the guide works out which lifts to ride
  and leads you there. Places no trail reaches say so.
- Snacks: ski up to a lodge (`snacks` in `mountains.js`). Cocoa is free (faster push),
  fries cost 10 skittles (big hops), a cookie costs 20 (double skittles), a minute each.
