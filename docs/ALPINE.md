# Alpine Meadows: data and names

Terrain, tree heights, lifts, runs and the resort boundary are downloaded with
`pipeline/alpine.json`. The square is 4.2 km (Alpental's is 3.6 km).

OpenStreetMap has nearly every run line, but few names. The names below were
read off the resort's front side and back side trail maps (palisadestahoe.com,
trail maps page, read December 2026) and matched to the lines in
`pipeline/alpine.json`. The map artwork itself is not used in the game.
[`alpine-names.png`](alpine-names.png) shows the match: orange labels are named
places with no run line of their own.

Matched with less certainty, to be checked by someone who skis there: D-5, D-6
and D-8, North Peril, Lower 40 Face and Gully, Gentian Gully, High Yellow Face
and Gully, Our Father, Robin Hood and Maid Marian, CB Chute, Sun Bowl, Big Bend
Bowl and Keyhole, Grouse Saddle, CK Bench.

**Chairs:** Summit Express, Roundhouse Express, Treeline Cirque (has a mid
station where you can get off), Sherwood Express, Alpine Bowl, Yellow, Kangaroo,
Scott, Lakeview, Meadow, Subway. The Base to Base Gondola goes to the
neighbouring resort: scenery only.

| Area | Runs |
|---|---|
| Beginner | G: Meadow Beginner Area, Subway Beginner Area |
| Kangaroo | B: Kangaroo Main Run, Nick's Run, Kangaroo Ridge, West Runout |
| Roundhouse | B: Werner's Schuss, Boomerang, Charity, Banana Chute, East Runout, Dance Floor, Sandy's Corner (no symbol). K: Sympathy Face, Face Cliffs, The Face, Waterfall. KK: Pete's Peril |
| Alpine Bowl and Summit | B: Alpine Bowl, Sunspot, Rock Garden, Wolverine. K: Top Alpine Bowl, Palisades, Peril Ridge, North Peril, D-5, D-6, D-7, D-8, Upper Saddle, Lower Saddle. KK: Keyholes Slopes, Our Father, High Yellow Face, High Yellow Gully, Counterweight Gully |
| West bowls | K: Wolverine Saddle, Wolverine Bowl, Lower Beaver Entrance, Three Sisters, Poma Rocks, Pond Slope. KK: Idiot's Delight, South Beaver, Beaver Bowl, Estelle Bowl, Bernie's Bowl, The Buttress |
| Yellow and Weasel | B: Upper Weasel One, Weasel Run, Tiegel, Yellow Trail, Fall Line, Ladies Slalom, East Creek, Skateboard Alley. K: Hot Wheels Gully. No symbol: Gunner's Knob |
| Treeline Cirque | B: Return Road. K: Art's Knob, Expert Shortcut, Hidden Knolls. KK: Sherwood Cliffs |
| Scott | B: Scott Ridge, Bobby's Run, Standard Run, Winter Road, Summer Road. K: Chute That Seldom Slides, Promised Land, Gentian Gully, Subway Cirque, Lower 40 Face, Lower 40 Gully. KK: Scott Chute |
| Lakeview | B: Outer Limits, Mountain View, Leisure Lane, Scotty's Beam, Twilight Zone, Shooting Star, Scott Meadow, Lakeview to Weasel, Reily's Run, Ray's Rut |
| Sherwood | B: Sherwood Run, Robin Hood, Maid Marian, Nottingham's Notch. K: Sherwood Face, South Face, East Gully, West Gully, CB Chute, Sun Bowl, Big Bend Bowl, Big Bend Keyhole, S.P. Bowl, CK Bench, Sherwood Creek. KK: Grouse Saddle, Grouse Rock. No symbol: F Tree |

## The Broccoli Tree

A real landmark: a huge old juniper on the ridge north of the top of Scott,
above Gentian Gully (Palisades Tahoe blog, "Most Instagrammable Spots", read
December 2026: "Head left off Scott Chair and travel north along the
ridgeline"). The aerial photo does not show which crown it is, so the spot in
`pipeline/alpine.json` (`landmarks`) is an estimate on the rocky ledges there,
to be corrected by someone who has stood next to it.

## Trees
The satellite tree-height map misses many small and widely spaced firs, most noticeably around Three Sisters. With `photo_crowns` on, the builder also picks out single firs from the 1 m USGS aerial photo (dark but still green; rock shade and brush are left out). It adds about 32,600 trees inside and just around the ski area, off the runs. Their heights are estimates.

## The rope behind the ridge
OpenStreetMap draws the boundary almost on the crest from the top of Summit, past Ward Peak, to Grouse Rock. `rope_out` in `pipeline/alpine.json` moves the rope out to about 130 m behind the ridge there, so there is room to traverse to the back bowls. The distance is our choice from a skier's description; no published rope line was found.

## Munchkins
Side country northeast of Scott Peak, reached along the ridge past Promised Land; it comes out by the houses below the base ([SnowBrains](https://snowbrains.com/some-of-the-secrets-that-make-alpine-meadows-ca-a-must-ski-destination/), [tour article](https://snowbrains.com/squaw-valley-l-alpine-meadows-begins-lift-accessed-guided-backcountry-tours/)). In reality it is outside the ski area. No map of it was found, so the edges (`side_country`), the two lines down, the way home and the gates (`extra_runs`, `gates` in `pipeline/alpine.json`) follow the terrain and are our own. The lanes are cleared 15 m wide to suit kids; the forest around them is from the aerial data.

The Chalet's cocoa, coffee, cinnamon rolls and skittles were asked for by the family.

## Hébert des montagnes
A family request: a house in the neighborhood below Munchkins, reached from Scott. To fit it, the detailed map grew from 4.2 to 5.4 km and its centre moved 600 m north, so every hand-placed z in `pipeline/alpine.json` is 600 larger than before. The street address is deliberately not written anywhere in the game or these docs.

- `Munchkins Traverse` crosses the bowl from Promised Land to the craggy knob; `Munchkins Couloirs` are two chutes down its north side to the house; `Upper Bench Trail` is the gentle way from the bottom of the bowl. The lines follow the terrain and are our own.
- The house (`houses`, drawn by `cabin` in `game/js/fun.js`) stands on its real footprint; its look and the hot tub are invented.
- It is about 50 m lower than the base, so its menu has a free shuttle back.
- Trees well outside the rope are thinned (`thin_scenery`) to keep the larger map fast.
