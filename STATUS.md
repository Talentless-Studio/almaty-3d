# Status

Updated 2026-12-27 (Almaty time). A working note for the team, delete it before publishing. What the project is: README.md. Why things are the way they are: NOTES.md.

## Done

- Data and the Blender importer.
- The page: night, day, smog, search in three languages, compass, shared links, the yurt, nine landmarks.
- The repository: README in three languages, licences, tests, Pages workflow, link previews.

Nothing has been published or pushed.

## Commands

```
npm install
npm run dev                          # http://127.0.0.1:5183
npm test && npm run build            # dist/ is the whole site
npm run preview                      # http://127.0.0.1:5184, the built page
npm run landmarks                    # after new models in landmarks/out, then commit public/data/landmarks*
npm run data                         # rebuild everything from OpenStreetMap
blender --background --python blender/import_almaty.py -- --radius 3000 --save city.blend
blender --background --python blender/night.py -- docs/blender.jpg
```

A clip or a picture for an address from the comments, or a film (needs `npm run preview`, ffmpeg and a Chromium with `--remote-debugging-port=9222`):

```
node scripts/record.ts house.mp4 --find "жандосова 58" --fps 30        # 6.5 s, 1080 x 1920
node scripts/record.ts house.jpg --find "жандосова 58" --plate kk      # plate: ru, kk, en, no
node scripts/record.ts flight.mp4 "43.2246,76.9492,7000,176,13@0;43.25797,76.94668,330,180,15,w755386747@6" --size 1080x1920 --fps 60 --over 2
```

`--find` prints what the map found, `--pick 2` takes the second answer. A street without a number, a landmark, a named building, a park or an estate work too. For anything else move the camera on the page, press share, and what follows the `#` is a key of the film. `day` and `smog` can be switched per key. A name ending in .jpg or .png with a single key gives a still.

## From another Blender script (5.2, no extra packages)

```python
import sys; sys.path.append("/path/to/almaty-3d/blender")
from import_almaty import import_city, project

city = import_city()                                                # the whole map, 3 s on an M5 Max
city = import_city(center=project(76.9575, 43.2451), radius=1500)   # one district, metres
city = import_city(skip=["way/123456789", "relation/98765"])        # leave out buildings, same ids as in landmarks.json
city["buildings"], city["terrain"], city["roads"], city["rails"], city["rivers"], city["water"], city["parks"]
```

- Metres, X east, Y north, Z above sea level, origin at Republic Square (43.238 N, 76.9455 E). The city lies between 600 and 1100 m, the mountains are in the south (negative Y).
- `Buildings` is one mesh. Face attributes: `building_id` (OSM id), `height`, `source` (0 height tag, 1 floor count, 2 estimate), `known` (1/0), `rand` (0..1 per building), `distance` (metres from `center`), `kind`, `in_city`, `roof`. Corner attribute `UVMap`: metres along the wall, metres above the ground, ready for windows.
- `Roads`: strips with face attributes `road_class` (0 motorway ... 7 pedestrian, order in `builder/classes.ts`) and `width`; UV is metres along, metres across.
- `radius` cuts everything except the terrain; `terrain_radius` cuts the terrain; `terrain_step=60` makes it four times lighter.
- `blender/night.py` has ready night materials (`night_materials()`), sky, moon, bloom and a camera helper. Import them or bring your own through `import_city(materials={...})`.
- `Ground().at(x, y)` gives the height of the ground at any point, for placing things (arrays or scalars as numpy).

## Before publishing

Only after the owner's yes. The first two lines of `gh` go one right after the other: the build takes longer than turning Pages on, so the first run can already deploy.

```
git rm STATUS.md && git commit -m "Remove the working note"
gh repo create Talentless-Studio/almaty-3d --public --source . --push --homepage https://talentless-studio.github.io/almaty-3d/ --description "A 3D map of Almaty that runs in a browser, built from OpenStreetMap"
gh api -X POST repos/Talentless-Studio/almaty-3d/pages -f build_type=workflow
gh run watch -R Talentless-Studio/almaty-3d
gh workflow run pages.yml -R Talentless-Studio/almaty-3d      # only if that run was red at "deploy"
curl -sI https://talentless-studio.github.io/almaty-3d/ | head -1
```

- The workflow tests, builds and deploys; it has never run. The page of the runs shows the name of the GitHub account that pushed, the commits are signed Talentless Studio.
- The address https://talentless-studio.github.io/almaty-3d/ stands in the READMEs, in the link previews of `web/index.html` and in `package.json`. The code link in the "About" card goes to the repository.
- Open the page on a real iPhone, on an Android phone and inside TikTok and Instagram. None of that has been done.
- Somebody who grew up with Kazakh should read `web/src/ui/text.ts` and README.kk.md. Two models proofread both on 2026-12-27 and 23 phrases were fixed; no person has read them yet.

## Known weak points

- 169,195 of the 183,814 heights in the city are estimates. Every house says so on its plate.
- The pitched roofs of small houses are made up, all other roofs are flat (in Blender all of them). `building:part` is not used. Bridges lie on the ground.
- Trees in yards and along streets, windows and cars are made up.
- 54,846 buildings of the city have no house number in OpenStreetMap; they can be tapped but not searched by address.
