# Notes

Working log: decisions, findings, traps. Newest at the bottom.

## 2026-12-27

- Source is the Geofabrik extract of Kazakhstan (230 MB), not Overpass: one file with a timestamp and an md5, the whole build is one command and does not depend on a public API. A pass over it in plain Node takes 7-10 s.
- The builder has no dependencies except earcut: own reader for .osm.pbf (`builder/pbf.ts`), own PNG decoder for Terrarium tiles.
- Trap: `this.p += this.varint()` reads `p` before `varint()` moves it.
- "In the city" means: the centre of the footprint is inside relation 2465058 (Almaty, admin_level 4). The city reaches further south and east than the bbox of the task, so the map is the union of the bbox and the city: 287,236 buildings against 284,294 ways + 260 relations in the bbox alone.
- A building relation and its own outer way are both tagged `building` in 66 cases; the way is dropped, so nothing is counted twice.
- Terrain: zoom 12 (28 m a pixel) resampled to 30 m. The radar data sees roofs and trees; flat ground is smoothed, slopes over 14 degrees are left alone.
- Heights: 5.4 % of the buildings carry a height or a floor count. The rest get the median floor count of tagged buildings of the same type and footprint size; blocks of flats look at the nearest tagged blocks first. Cross-check is in stats.json.
- Idea, not checked: GlobalBuildingAtlas (TUM, 2025) has LoD1 heights for the whole world; licence has to be read before touching it.

### Data for the browser

- `public/data`: `index.json` (tiles, counts, date), `ground.bin` (heights every 64 m, quarter metres), `land.bin` (parks, woods, water), three road files by importance, 306 building tiles of 2 km, `addresses.bin`, `landmarks/`. Everything is the `ALM1` container of `shared/container.ts`, columns of small integers with deltas, gzipped on disk so that the size does not depend on how a host is set up.
- `dropped.broken` in stats.json once said 296. Those were buildings outside the map, cut by the edge of the terrain rectangle. Now only broken outlines inside the map count: 2.
- Every street in the address index carries the nearest settlement or district: besides the avenue the map has 15 streets named after Abay. The place is shown only when names repeat or the street is outside the city.
- `npm run data` empties `public/data`, so it ends with the landmarks step.
- Elevation tiles of this area come from SRTM and GMTED2010 only, checked in the `x-amz-meta-x-imagery-sources` header of the tiles.

### Search

- Everything is folded to a Latin skeleton (`shared/address.ts`), then ranked in `web/src/search.ts`: match, size of the street, distance to the centre, minus half a point for villages.
- An avenue that lacks the number still comes before a village street that has it ("Достык 5", "Абая 5"): that is what people mean. "ул." in front of an avenue costs almost nothing, people write it in front of everything.
- Older spellings and titles are a short list in `fold` and `TITLES`. Add new ones there together with a line in `tests/address.test.ts`. The builder groups streets by the same rules, so after a change there run `npm run data`, otherwise stats.json does not say what is in the files (it said 4,923 streets for a while, there are 4,918).
- Only `old_name` is a former name. `alt_name`, `loc_name`, `short_name` and other spellings on the same street are in use today and are shown as another name: nobody in Almaty would say "formerly Arbat".
- What people call the landmarks (Medeo, the Zenkov cathedral, Kok-Tyube) is in `web/src/called.ts`.
- Parks, campuses, estates, markets and the airport are areas in OpenStreetMap, not buildings (`builder/grounds.ts`). An area is left out when a building inside it has the same name or when it is a district with house numbers. Everyday names that OpenStreetMap lacks ("Парк Горького") are a short list there. On the page such a place has a plate and a link, but nothing lights up.
- A number far from all the numbers of a street ("Саина 81", the map has 40 numbers there) leads to the street.
- Weak: the circus is not found, its building has no name in OpenStreetMap.

### The page

- One worker unpacks and builds, the main thread only uploads. `window.early` in `index.html` starts the first five downloads before the script has arrived.
- Every tile that arrives starts the next download (`City.pull`). It used to happen once per frame, and with a slow frame clock the city took 5 s instead of 1. While the address list is on its way, no new tiles start (`City.hold`): people come for their address.
- Geometry is dropped from memory after the upload (`handOver`), 86 MB of buffers became 23. A closure that mentions `data` keeps a whole tile alive, so values are taken out first.
- A lost graphics context means a reload: the state is in the address anyway.
- Houses with four corners are instances of ten vertices, all others are plain walls and roofs. Windows, snow, light and the chosen house are worked out in the shaders. The first vertex of a triangle carries the flat values (`WEBGL_provoking_vertex`); without the extension the index order changes.
- Parks, building shadows and street light are painted into two maps from above, one for the whole city and a sharp one around the camera (`Painter`). Ground, walls and trees read their light there, so there are no lights in the scene.
- The mesh of the ground is simplified (`detail`, the allowed error in metres), roads lie on the exact ground, so the mesh stands above them in places. With 1.5 m on a phone that is 5 % of the road points in the centre by more than a metre, and whole pieces of an avenue were missing. Now a road is moved towards the eye by a share of the way that depends on the height of the eye, and the stencil lets it draw only on pixels where the ground is what one sees, so it cannot shine through a house. Cable cars hang in the air and are drawn without both (`wireMaterial`). The factor for the far ridges stands twice, in `worker.ts` and in `glsl.ts`.
- Trees are one mesh, their vertex shader decides from the map where one stands. Parks are real, trees in yards and along streets are not.
- A pixel that is NaN becomes a black square, because the glow spreads it. It came from `pow(1.0 - v, 1.6)` with `v` slightly over 1 at an antialiased edge. Guard `pow`, `normalize` and divisions. The first step of the glow also throws away NaN and infinity, by their bits, since `isnan` may be optimised away.
- Without float render targets the picture is drawn in 8 bits; it is plainer but complete.
- A single tap waits 250 ms for a second one. A tap on a house smaller than a finger brings the camera closer instead of choosing it.
- Chrome has no Kazakh month names, so they are in `ui/text.ts`.
- Oldest browsers by the features used (not tried): Safari 16.4, Chrome 103, Firefox 114. Anything older gets a sentence instead of a picture.
- Around a landmark in a park the trees are cleared away in a circle. Medeu is too wide for that: trees come up to it and only its own outline is kept free. Its note says how high the rink lies, not how tall it is.
- The page shows a landmark from its front, turned from the south view by 45 degrees at most (`heading` in `builder/landmarks.ts`): the backs are often guesses, see landmarks/NOTES.md. The palace and Medeu have directions chosen by eye. `record.ts --find` takes the same direction. The plate of the cathedral says that 46.5 m was measured on photos, because Wikipedia prints 54 and 56 m.
- A landmark opened from a link is chosen before its model has arrived; the model asks when it comes (`chosen` in `city.ts`), otherwise it stays dark.
- A model may bring a piece of ground (slot `ground`: the slope at Medeu, the lawn of the museum). It is drawn as the snow around it, throws no shadow, goes dark with the city when the building is chosen, and is packed facing the sky whichever way its polygons were wound (Blender draws both sides, so a lawn turned upside down looks fine there).
- A building of ours (`Mark`) has its own height note and no "fix it in OpenStreetMap" link: its height does not come from there. The yurt has the word `yurt` in its link instead of an id.

### Measured

- `scripts/measure.ts` takes the fastest of eight series per view, because other programs share the graphics card. Mac Studio M5 Max, 27 December, with other jobs going on: 0.6 to 1.6 ms at 780 x 1688, 0.8 to 2.7 ms at 1170 x 2532, 1.2 to 3.3 ms at 2880 x 1800; up to 236 draw calls and 2.3 M triangles on a phone screen, 435 and 4.4 M on a laptop. The worst run of six said 6.6 ms for the whole city on the laptop, with another program on the card. The stencil for the roads costs nothing that can be measured.
- Behind a local HTTP/2 server with a line of 10 Mbit/s and 100 ms, processor slowed six times: first 3D picture after 1.7 s, all buildings after 7.9 s. With 30 Mbit/s and 80 ms: 0.9 and 4.0 s. With 4 Mbit/s and 150 ms: 3.5 and 14.9 s. An address typed right after the first picture at 10 Mbit/s: answer at 2.8 s, at the house at 5.8 s.
- The hosts serve many files at once only over HTTP/2. Over HTTP/1.1 the browser takes six at a time and the same line needs 10.5 s.
- No real phone has been measured.

### Films and pictures

- `#...` of a shared link plus a second is a key of a film: `scripts/record.ts`. `?shot=` puts the page into this mode (no interface, finer trees and shadows, all data loaded before the first frame); `scripts/record.ts` then draws frame by frame. At 1080 x 1920 with `--over 2` it makes 6 to 8 frames a second on a quiet Mac and 1.6 on a busy one.
- `scripts/record.ts house.mp4 --find "address"` asks the page itself (`scripts/answer.ts`): it chooses the answer like a visitor, reads the way of the camera from the link that the page writes, and takes the plate and the line about OpenStreetMap as pictures without a background. ffmpeg lays them over the film. The plate begins 190 pixels from the top, because TikTok and Instagram draw over the first 150.
- A film that shows the interface as well is made of two layers. The city: `?shot=` mode, every frame the mean of many pictures taken while a shutter is open (`readPixels`, averaged in linear light, each picture shifted by a part of a pixel), so a flight of 0.9 s has motion blur. The interface: the ordinary page at 540 x 960 with a transparent background (`Emulation.setDefaultBackgroundColorOverride`), typed into through `Input.insertText`, its transitions paused and set to the second of the frame (`document.getAnimations()`). The script belongs to the film that needed it, not to this repository; `Tab.send` in `scripts/tab.ts` is there for such things.
- `docs/night.jpg`, `docs/phone.jpg` and `public/og.jpg` are stills of the page, `docs/blender.jpg` comes from `blender/night.py`.
