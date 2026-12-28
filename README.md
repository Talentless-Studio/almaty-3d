# almaty-3d

![An avenue in Almaty in autumn, with the mountains at its end](docs/street.jpg)

All of Almaty on a scale of 1:1, in a browser: 183,814 buildings inside the city limits, their streets and the mountains behind them, built from OpenStreetMap. Find your house from above, step out to its door, then walk on, drive, or fly over the roofs as an eagle. 114 easter eggs are hidden on the way.

**Open it: https://almaty.talentless.studio/**

[Қазақша](README.kk.md) · [Русский](README.ru.md)

![Six pictures: a winter night, rain, the city under smog, the ice of Medeu, a cable car, an eagle over the avenues](docs/life.jpg)

## What it does

From above:

![Almaty at night: street lights, the Kok-Tobe tower and the snowy mountains in the south](docs/night.jpg)

- Finds a house by its address in Kazakh, Russian or English, without a server. Former street names work too: «Фурманова 100» leads to Nazarbayev Avenue 100.
- Finds parks, campuses, housing estates and markets by name.
- Tap a house to see its address and its height.
- One button brings the smog, the same button calls the wind from the mountains.
- The compass says «верх» and «низ», up and down. In Almaty up means towards the mountains, which are in the south.

In the streets:

- Step outside anywhere: at the house you have found, or wherever the map is right now. Houses carry their real numbers, shops their real names.
- Aryks with running water, poplars with white feet, fountains, bus stops, playgrounds, the Malaya Almatinka in its bed of concrete. Cars keep to their lanes and stop at red lights and for you.
- A tour of 20 places, from the Palace of the Republic to the glaciers. It goes on by itself.
- Take off and you are an eagle. Get behind the wheel. Ride any of the 9 cable cars and chair lifts from one end to the other, take the metro to any of its 12 stations. On the ice of Medeu you have skates on.
- Put on skis at Talgar Pass and go down to the hotel of Shymbulak on its real runs: 3.5 km, 890 m of height. At night only those are lit that have lamps in OpenStreetMap.
- Any hour of the day with the sun where it stands over Almaty then, four seasons, rain, snow, thunder and fog. The snow line in the mountains moves with the season.
- The sound of all this is computed in the browser too: there are no recordings.
- The photo button signs the picture with the address.

Every view has a link: `#43.25797,76.94668,330,180,21,w755386747` is a place, a camera and a building, `#43.2433,76.9575,2,100,4,walk,t16,summer` is somebody who stands in front of the Palace on a summer afternoon.

Seventeen landmarks have models of their own, made from photos: the Kok-Tobe tower, Hotel Kazakhstan, the Ascension Cathedral, the Palace of the Republic, Esentai Tower, the Independence Monument, the old Government House, the Central State Museum, the Medeu ice rink, the Central Mosque, the Abay Opera House, the Auezov Theatre, the Academy of Sciences, the main building of KBTU, the Almaty-2 station, Nurly Tau and the monument to Abay. A black yurt stands on Kok-Tobe. It is not in OpenStreetMap.

It works on a phone: the left thumb walks, the right one looks. There are no API keys, no trackers and no requests to other sites. A first picture needs about 1.1 MB, the whole map 7.6 MB, a walk in the centre 0.1 MB more.

![Three phone screens: a house that was found, apples over the map, the Golden Man on the square at night](docs/phone.jpg)

## Easter eggs

![Almaty at night from above, red and golden apples hang over the city](docs/apples.jpg)

114 easter eggs are hidden in the city. 98 apples of the aport kind hang where their stories belong: inside is a story or a fact with a link to where it comes from, or a tall tale that says it is one. Another 16 surprises walk, fly and ride about on their own, each at its own hour.

All of it is behind the button "Easter eggs", and then it is up to you:

- Search. The compass points at the nearest apples, riddles lead to the surprises, and what you have found is counted.
- Just look. The page takes you to all 114, with pause, back and next. Step out wherever you like and walk on.
- Hang all of them over the map. Press an apple and you are there. Surprises live in the golden ones.

A link with [#eggs](https://almaty.talentless.studio/#eggs) opens the list at once, [#apples](https://almaty.talentless.studio/#apples) hangs the apples over the city. Every one of the 114 has a link of its own too: [#arasan](https://almaty.talentless.studio/#arasan) leads to the baths. The button "Share" under its text sends it to a friend.

<details>
<summary>Six of the surprises. Do not open this if you want to find them yourself</summary>

![The Golden Man on a square at night, a yeti on top of the ski runs, a green beast in a lake, a tram that one can see through in the rain, a flying saucer over houses in the mountains, a white horse with wings](docs/surprises.jpg)

</details>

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

"City" is what lies inside the administrative boundary, "whole map" adds the towns and villages around it. A building counts once, even if it is drawn in several parts. The search knows 134,674 addresses, 2,458 named buildings and 816 parks, campuses, housing estates and markets. Along the streets of the whole map stand 6,332 marked crossings, 841 traffic lights, 2,248 bus stops, 3,186 benches and 5,780 shops, cafes and other places.

`npm run data` writes these numbers to [stats.json](stats.json). `npm test` counts them again in the files that the browser loads and compares them with this page.

## Where the heights come from

OpenStreetMap knows the height or the number of floors of 14,619 buildings in the city out of 183,814. For the rest the height is a guess. In this order:

1. the `height` tag;
2. `building:levels`: 3 m a floor, 1 m on top for the plinth and the parapet;
3. the median number of floors among buildings of the same type and a similar footprint that do have the tag. Blocks of flats look at the five nearest tagged blocks within 400 m first, because a micro-district was usually built in one go.

To see how good the guess is, the rule was asked about 15,290 buildings whose floors are known. It was right for 9,418, within one floor for 12,783, and off by 0.87 floors on average.

The page tells for every house which of the three it was. The landmarks were measured on photos and plans, see [landmarks/SOURCES.md](landmarks/SOURCES.md). If your house is wrong, add `building:levels` in OpenStreetMap: the map will have it after the next rebuild.

## What is real and what is made up

Real, from OpenStreetMap: outlines of houses, roads and their lanes, pavements and crossings, traffic lights, stops, fences and gates where somebody has drawn them, rivers, lakes, fountains, parks, playgrounds, the entrances of the metro, cable cars with their pylons, ski runs with their names and difficulty, names of shops, house numbers. The mountains come from open elevation data. The browser gets one height for every 64 m, and ribs finer than that are noise.

Made up, by rules that try to look like Almaty: the walls, windows and balconies of nearly every house, the pitched roofs of small houses, most of the trees, street lamps, the aryks beside the roads, the depth of the rivers, wires, parked cars, traffic, people, birds, who is at home, and the smog. The rules know what a panel block of the seventies, a private house and a new tower look like. They do not know your balcony.

The notes were checked one by one. Every story and every fact links to where it comes from, and [content/notes.json](content/notes.json) keeps the sentence that says so.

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

This downloads the Geofabrik extract of Kazakhstan (230 MB) and 109 elevation tiles (4 MB) into `.cache/`, once. Then it takes about a minute on an M5 Max and writes `public/data` for the browser, `data` for Blender and `stats.json`. Delete `.cache/osm` to get a fresh extract. What to cut out is set in [builder/config.ts](builder/config.ts).

The notes and the tour are plain JSON in [content/](content). After a change there `npm run notes` is enough.

## Another city

The same builder makes other cities. For Astana we changed five values, and with the downloads in place 50,464 buildings were ready in 21 seconds:

```ts
// shared/projection.ts: the middle of the city
export const ORIGIN = { lat: 51.1283, lon: 71.4304 } as const;

// builder/config.ts: the box to fill, two terrain grids around it, the boundary
export const BBOX = { south: 51.02, west: 71.24, north: 51.28, east: 71.66 };
export const TERRAIN = { west: -27000, south: -33000, step: 30, cols: 2241, rows: 1961 };
export const GROUND = { west: -27000, south: -33000, step: 64, cols: 1025, rows: 1025 };
export const CITY = { name: 'Астана', adminLevel: '4' };
```

`CITY` holds the name and the `admin_level` of the boundary in OpenStreetMap. `TERRAIN` and `GROUND` are in metres from the middle, and the whole boundary has to fit into `TERRAIN`, or the build stops with "the city boundary does not close". For a city outside Kazakhstan put another [Geofabrik](https://download.geofabrik.de/) extract into `OSM_URL`. Then `npm run data` and `npm run dev`.

The seventeen landmarks, the easter eggs, the words on the page and the tests stay Almaty's. They live in `landmarks/`, `content/`, `web/src/ui/text.ts` and `tests/`.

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
node scripts/record.ts walk.mp4 "43.2433,76.9575,900,180,22,t16,summer@0;43.2433,76.9575,2,100,4,walk,t16,summer@4;43.2433,76.9581,2,130,6,walk,t21,summer@9" --size 1920x1080
```

The first line makes a clip of 6.5 seconds: the camera comes down to the house, its windows light up, the plate with the address appears. The second makes a picture. In the other two the way is written by hand: each key is what follows the `#` in a shared link, plus the second it is reached. A key with `walk` or `fly` is in the streets, its third number says how high above the ground the eye is, and from the map the camera comes down to it. The hour, the season and the weather may differ from key to key, the light goes from one to the other. Frames are drawn one by one, so the film is smooth on any computer. It needs `npm run preview`, ffmpeg and a Chromium with a debugging port, see [scripts/record.ts](scripts/record.ts).

## How it works

| Folder | What is there |
|---|---|
| `builder/` | OpenStreetMap and elevation in, compact files out. Own readers for `.osm.pbf` and PNG, `earcut` for roofs with holes |
| `shared/` | the projection, the file format, the address matching and the vocabulary of the streets, used on both sides |
| `web/` | the page: three.js for the buffers and the scene graph, own shaders for everything that is drawn. `web/src/city/` is the view from above, `web/src/street/` everything that somebody on foot sees |
| `content/` | the notes, the stops of the tour and where to stand for them |
| `landmarks/` | models of well-known buildings, written as Blender scripts |
| `blender/` | the importer and the night scene |
| `scripts/` | films, pictures and measurements |

From above a house with four corners is ten vertices drawn as an instance; its walls, windows and roof are worked out in the shaders from the footprint and the height. The city is cut into 306 tiles of 2 by 2 km that load outwards from the camera and are unpacked in a worker. Parks, building shadows and street light are painted into a map from above, and the ground, the walls and the trees read their light from it.

In the streets the 25 blocks of 125 m around the visitor are built in a second worker, 35 ms each on an M5 Max, and thrown away behind them. A block is a picture of distances (to the road, the pavement, the nearest wall, the lawn), from which the shader draws the ground, and one mesh for all that stands still. Trees, cars, lamps and people are instances of models that are grown and built by code. There are no textures to download: leaves, bark and asphalt are drawn on the graphics card when somebody goes out for the first time.

The surprises are built by code too. Each has a few lines of behaviour in [web/src/street/wonders.ts](web/src/street/wonders.ts): it goes its own way along real streets, walks around walls and people, and is there only at its hour. Texts and riddles are in [content/wonders.json](content/wonders.json).

Frame time on a Mac Studio with an M5 Max, measured with `node scripts/measure.ts` while other programs were running: from above 0.6 to 1.6 ms at 780 × 1688 and 1.6 to 3.8 ms at 2880 × 1800, in the streets 0.8 to 1.9 ms and 2.4 to 10 ms. It has not been measured on a real phone yet. If frames come slowly, the page lowers its resolution.

## Licence

Code: [MIT](LICENSE). Map data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Elevation: Mapzen Terrain Tiles, from SRTM and GMTED2010 courtesy of the U.S. Geological Survey. Details in [LICENSE-DATA.md](LICENSE-DATA.md).

Made by [Talentless Studio](https://talentless.studio/en/) in Almaty, together with Claude and Astra (Codex).
