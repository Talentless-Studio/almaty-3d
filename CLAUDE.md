# almaty-3d

A 3D map of Almaty in the browser, built from OpenStreetMap. What it does and all the numbers: README.md. Decisions and traps: NOTES.md.

Stack: TypeScript for the builder and the page (Node 24 runs it as it is, Vite bundles it), three.js with own shaders, Python only inside Blender. Chosen on 2026-12-26: everything has to run in a browser anyway, and one language on both sides shares the projection, the file format and the address matching.

## Commands

```
npm run dev          # http://127.0.0.1:5183
npm test             # also counts the README numbers again
npx tsc --noEmit
npm run build        # type check and dist/
npm run data         # download, public/data, data, stats.json, landmarks; 25 to 60 s with a warm cache
npm run landmarks    # after landmarks/out/*.glb changed
node scripts/measure.ts --port 9222     # sizes and frame times, needs npm run preview and a browser with a debugging port
```

## Rules

- The page lives at https://almaty.talentless.studio/ on the studio's own server, a push does not update it: the studio's deploy script ships a commit there. GitHub Pages keeps building as a spare, and its old address (it is in captions, letters and lists) redirects to ours: keep the custom domain set.
- Built data (`public/data`, `data`, `stats.json`) is committed: GitHub Pages is built without downloading anything. Never edit it by hand. After `npm run data` the numbers in the three READMEs and in `web/index.html` have to follow, a test checks them.
- `shared/address.ts` works on both sides: after a change there run `npm run data` as well.
- Quote the city number (inside the boundary), never the whole map, and never round up.
- No runtime requests to other sites, no keys, no trackers. "© OpenStreetMap contributors" stays visible on the page.
- `shared/projection.ts` and `blender/import_almaty.py` carry the same formulas; the test compares both with PROJ.
- Texts of the page are in `web/src/ui/text.ts`, always in Kazakh, Russian and English at once.
- `landmarks/` has its own NOTES.md and SOURCES.md. The page works without any of its models.
- After a change to a shader look at the city at night, by day, with smog and with a house chosen, on a phone-sized screen too. One pixel that is not a number becomes a black square after the glow: guard `pow`, `normalize` and divisions.
- Code and comments in English.
