# Status

Updated 2026-12-27 00:10 (Almaty time).

## Milestone 1: data and the Blender importer. Works

```
npm install && npm run data          # 20 s with a warm cache; first run downloads 230 MB of OSM and 4 MB of elevation
blender --background --python blender/import_almaty.py -- --radius 3000 --save city.blend
blender --background --python blender/night.py -- docs/blender.png
```

Built data is in `public/data` and `data` (committed), so Blender work needs no download and no Node.

From another script (Blender 5.2, no extra packages):

```python
import sys; sys.path.append("/path/to/almaty-3d/blender")
from import_almaty import import_city, project

city = import_city()                                            # the whole map, 3 s on an M5 Max
city = import_city(center=project(76.9575, 43.2451), radius=1500)   # one district, metres
city = import_city(skip=["way/123456789", "relation/98765"])    # leave out buildings, same ids as in landmarks.json
city["buildings"], city["terrain"], city["roads"], city["rails"], city["rivers"], city["water"], city["parks"]
```

- Metres, X east, Y north, Z above sea level, origin at Republic Square (43.238 N, 76.9455 E). The city lies between 600 and 1100 m, the mountains are in the south (negative Y).
- `Buildings` is one mesh. Face attributes: `building_id` (OSM id), `height`, `source` (0 height tag, 1 floor count, 2 estimate), `known` (1/0), `rand` (0..1 per building), `distance` (metres from `center`), `kind`, `in_city`, `roof`. Corner attribute `UVMap`: metres along the wall, metres above the ground, ready for windows.
- `Roads`: strips with face attributes `road_class` (0 motorway ... 7 pedestrian, order in `builder/classes.ts`) and `width`; UV is metres along, metres across.
- `radius` cuts everything except the terrain; `terrain_radius` cuts the terrain; `terrain_step=60` makes it four times lighter.
- `blender/night.py` has ready night materials (`night_materials()`), sky, moon, bloom and a camera helper. Import them or bring your own through `import_city(materials={...})`.
- `Ground().at(x, y)` gives the height of the ground at any point, for placing things (arrays or scalars as numpy).

## Numbers (stats.json, OSM data of 2026-12-25 21:21 UTC)

| | city of Almaty | whole map |
|---|---|---|
| buildings | 183,814 | 287,236 |
| height tag | 614 | 668 |
| floor count tag | 14,005 | 14,705 |
| height estimated | 169,195 | 271,863 |
| roads, km (no driveways) | 3,936.5 | 6,457.3 |

Estimate against the 15,290 buildings with a known floor count: exact for 9,418, within one floor for 12,783.

## Known problems

- Roofs are flat everywhere, also on private houses.
- 92 % of the heights in the city are estimates.
- `building:part` details are not used yet.
- Bridges lie on the ground.

## Next

Milestone 2, the browser viewer in `web/`. The file format may still change; `import_city()` will keep its signature.
