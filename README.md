# almaty-3d

![Almaty at night: street lights, the Kok-Tobe tower and the snowy mountains in the south](docs/night.jpg)

Almaty in 3D, in a browser: 183,814 buildings inside the city limits, their streets and the mountains behind them, built from OpenStreetMap. Type an address and the camera flies to the house.

**Open it: https://talentless-studio.github.io/almaty-3d/**

[Қазақша](README.kk.md) · [Русский](README.ru.md)

![Three phone screens: an address typed in, the house that was found with its windows lit, the city under smog](docs/phone.jpg)

## What it does

- Finds a house by its address in Kazakh, Russian or English, without a server. Former street names work too: «Фурманова 100» leads to Nazarbayev Avenue 100.
- Finds parks, campuses, housing estates and markets by name.
- Tap a house to see its address and its height.
- Every view has a link. `#43.25797,76.94668,330,180,21,w755386747` is a place, a camera and a building.
- Night by default, day on request. One button brings the smog, the same button calls the wind from the mountains.
- The compass says «верх» and «низ», up and down. In Almaty up means towards the mountains, which are in the south.
- Nine landmarks have models of their own, made from photos: the Kok-Tobe tower, Hotel Kazakhstan, the Ascension Cathedral, the Palace of the Republic, Esentai Tower, the Independence Monument, the old Government House, the Central State Museum and the Medeu ice rink.
- A black yurt stands on Kok-Tobe. It is not in OpenStreetMap.

There are no API keys, no trackers and no requests to other sites. A first picture needs about 1 MB, the whole map 6.7 MB.

## The numbers

OpenStreetMap as of 25 December 2026.

| | City of Almaty | Whole map |
|---|---:|---:|
| Buildings | 183,814 | 287,236 |
| with a height in OpenStreetMap | 614 | 668 |
| with a number of floors | 14,005 | 14,705 |
| with an estimated height | 169,195 | 271,863 |
| Streets and roads, km | 3,936.5 | 6,457.3 |
| Service roads and driveways, km | 2,743 | 3,310.3 |

"City" is what lies inside the administrative boundary, "whole map" adds the towns and villages around it. A building counts once, even if it is drawn in several parts. The search knows 134,674 addresses, 2,458 named buildings and 816 parks, campuses, housing estates and markets.

`npm run data` writes these numbers to [stats.json](stats.json). `npm test` counts the buildings again in the files that the browser loads and compares them with this page.

## Where the heights come from

OpenStreetMap knows the height or the number of floors of 14,619 buildings in the city out of 183,814. For the rest the height is a guess. In this order:

1. the `height` tag;
2. `building:levels`: 3 m a floor, 1 m on top for the plinth and the parapet;
3. the median number of floors among buildings of the same type and a similar footprint that do have the tag. Blocks of flats look at the five nearest tagged blocks within 400 m first, because a micro-district was usually built in one go.

To see how good the guess is, the rule was asked about 15,290 buildings whose floors are known. It was right for 9,418, within one floor for 12,783, and off by 0.87 floors on average.

The page tells for every house which of the three it was. The landmarks were measured on photos and plans, see [landmarks/SOURCES.md](landmarks/SOURCES.md). If your house is wrong, add `building:levels` in OpenStreetMap: the map will have it after the next rebuild.

## What is made up

The windows and who is at home, the pitched roofs of small houses, the cars, the trees along the streets and in the yards, the smog. All other roofs are flat. Parks, woods, rivers and lakes have their real outlines. The mountains are real, but the browser gets one height for every 64 m, and ribs finer than that are noise.

## Run it

Node 24 or newer.

```
npm install
npm run dev        # http://127.0.0.1:5183
npm run build      # dist/, for any static web server
npm test
```

## Build the data again

```
npm run data
```

This downloads the Geofabrik extract of Kazakhstan (230 MB) and 109 elevation tiles (4 MB) into `.cache/`, once. Then it takes less than a minute on an M5 Max and writes `public/data` for the browser, `data` for Blender and `stats.json`. Delete `.cache/osm` to get a fresh extract. What to cut out is set in [builder/config.ts](builder/config.ts).

## Use it in Blender

![The same city rendered in Blender](docs/blender.jpg)

Blender 5.2, nothing to install:

```python
import sys; sys.path.append("/path/to/almaty-3d/blender")
from import_almaty import import_city, project

city = import_city()                                                 # everything, 3 seconds on an M5 Max
city = import_city(center=project(76.9575, 43.2451), radius=1500)    # one district
```

Units are metres, X is east, Y is north, the origin is Republic Square. Every building carries its OpenStreetMap id, height, source of the height, type and a random number as face attributes, and UVs in metres for windows. [blender/night.py](blender/night.py) has the night materials of the picture above. The rest is in the docstring of [blender/import_almaty.py](blender/import_almaty.py).

## Film it

```
node scripts/record.ts house.mp4 --find "жандосова 58"
node scripts/record.ts house.jpg --find "жандосова 58" --plate kk
node scripts/record.ts flight.mp4 "43.2246,76.9492,7000,176,13@0;43.25797,76.94668,330,180,15,w755386747@6" --size 1080x1920 --fps 60
```

The first line makes a clip of 6.5 seconds: the camera comes down to the house, its windows light up, the plate with the address appears. The second makes a picture. In the third the way is written by hand: each key is what follows the `#` in a shared link, plus the second it is reached. Frames are drawn one by one, so the film is smooth on any computer. It needs `npm run preview`, ffmpeg and a Chromium with a debugging port, see [scripts/record.ts](scripts/record.ts).

## How it works

| Folder | What is there |
|---|---|
| `builder/` | OpenStreetMap and elevation in, compact files out. Own readers for `.osm.pbf` and PNG, `earcut` for roofs with holes |
| `shared/` | the projection, the file format and the address matching, used on both sides |
| `web/` | the page: three.js for the buffers and the scene graph, own shaders for everything that is drawn |
| `landmarks/` | models of well-known buildings, written as Blender scripts |
| `blender/` | the importer and the night scene |
| `scripts/` | films, pictures and measurements |

A house with four corners is ten vertices drawn as an instance; its walls, windows and roof are worked out in the shaders from the footprint and the height. The city is cut into 306 tiles of 2 by 2 km that load outwards from the camera and are unpacked in a worker. Parks, building shadows and street light are painted into a map from above, and the ground, the walls and the trees read their light from it.

Frame time on a Mac Studio with an M5 Max, measured with `node scripts/measure.ts` over six views while other programs were running: 0.6 to 1.6 ms at 780 × 1688, 1.2 to 3.3 ms at 2880 × 1800. It has not been measured on a real phone yet. If frames come slowly, the page lowers its resolution.

## Licence

Code: [MIT](LICENSE). Map data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Elevation: Mapzen Terrain Tiles, from SRTM and GMTED2010 courtesy of the U.S. Geological Survey. Details in [LICENSE-DATA.md](LICENSE-DATA.md).

Made by [Talentless Studio](https://talentless.studio/en/) in Almaty.
