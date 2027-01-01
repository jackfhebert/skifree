# Olympic Valley: data and build notes

Gathered January 2027 with `pipeline/olympic.json`.

- **Size:** a 6.2 km detailed square, the biggest so far. It holds the whole
  resort, the Five Lakes and the Alpine end of the gondola, from Granite Chief
  to Red Dog.
- **Terrain, photos, trees:** USGS 3DEP at 2 m, NAIP at 1 m and the Meta/WRI
  canopy height map, with single firs picked out of the photo.
- **Lifts and runs (OpenStreetMap):** the chairlifts, the funitel, the tram and
  117 rideable stretches of run. Names and colours have not been compared with
  the resort's own trail map.
- **The gondola** is one real line with a station at KT-22 and a turn above
  Alpine. You can ride it both ways, get off at KT-22, and the far end hands you
  over to the Alpine Meadows map (`to` in each config, `cross` in `main.js`).
  The real ride is about 16 minutes. Here it takes about a minute, and it slows
  down where the lakes can be seen.
- **Five Lakes:** sight lines worked out from the terrain say the lakes show from
  the cabin for roughly 450 m south of KT-22, then a ridge hides them. That
  stretch is `sights` in the config. The lakes are frozen and drawn on both maps
  (`ice_lakes`). They are in wilderness outside the boundary, so you look but do
  not ski there. The two tents are ours.
- **The tram hall** is off the mapped edge of the ski area, behind the Olympic
  House. The rope is moved out a little so you can walk round to it.
- **Lift stations** and the white cabins follow photos on Lift Blog.
- **Food:** Wildflour's cookies, The Arc at Gold Coast and High Camp pizza are
  from search results. Cocoa, soup and the cupcake are guesses.
- **Look, checked against photos** (Lift Blog's gondola pictures and the resort's
  blog, January 2027): thicker forest around the valley and across from Alpine,
  firs a fifth taller than the canopy map says, steep faces mostly snow with
  small patches of rock, and gondola cabins that are wide at the waist with dark
  windows, white slats and a curved arm. We found no winter photo of the Five
  Lakes themselves.
