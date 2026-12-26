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
