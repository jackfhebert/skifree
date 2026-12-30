# skifree

A 3D ski game for learning the real layout of Alpental, Crystal Mountain and Alpine Meadows.
See [docs/PLAN.md](docs/PLAN.md). Current step: the Alpental look test (fly around, no skiing yet).

## Run it

    cd game && python3 -m http.server 8000

Then open http://localhost:8000. There is no build step.

## Rebuild the mountain from source data

    pip install -r pipeline/requirements.txt
    cd pipeline
    python fetch.py  alpental.json ../raw/alpental     # terrain, photos, map data
    python canopy.py alpental.json ../raw/alpental     # tree heights
    python bake.py   alpental.json ../raw/alpental ../game/data/alpental

## Data credits

Terrain: USGS 3DEP. Photos: USDA NAIP. Trees: Meta and WRI Global Canopy Height Map v2.
Lifts, runs, buildings: © OpenStreetMap contributors (ODbL). 3D library: three.js (MIT).
