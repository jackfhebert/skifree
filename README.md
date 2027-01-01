# skifree

A 3D ski game for learning the real layout of Alpental, Crystal Mountain and Alpine Meadows.
See [docs/PLAN.md](docs/PLAN.md). Playable now: Alpental, Summit West, Summit Central, Alpine Meadows, Olympic Valley, Stevens Pass and Crystal Mountain.

Play: https://jackfhebert.github.io/skifree/ (add `#alpental`, `#west`, `#central`, `#alpine`, `#stevens` or `#crystal` to open one mountain).

## Run it

    cd game && python3 -m http.server 8000

Then open http://localhost:8000. There is no build step.

## Rebuild the mountain from source data

    pip install -r pipeline/requirements.txt
    cd pipeline
    python fetch.py  alpental.json ../raw/alpental     # terrain, photos, map data
    python canopy.py alpental.json ../raw/alpental     # tree heights
    python bake.py   alpental.json ../raw/alpental ../game/data/alpental

Summit West and Central share one map: use `summit.json` and `data/summit` in the same three commands.

## Data credits

Terrain: USGS 3DEP. Photos: USDA NAIP. Trees: Meta and WRI Global Canopy Height Map v2.
Lifts, runs, buildings: © OpenStreetMap contributors (ODbL). 3D library: three.js (MIT).
