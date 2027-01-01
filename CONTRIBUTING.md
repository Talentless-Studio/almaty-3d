# Contributing

Thank you for looking in. Small changes are welcome, and so are questions: open an [issue](https://github.com/Talentless-Studio/almaty-3d/issues) in Kazakh, Russian or English.

## Without any code

- **Your house has the wrong height.** Add `building:levels` to it in [OpenStreetMap](https://www.openstreetmap.org/). The map takes it over at the next rebuild of the data.
- **A word on the page sounds wrong.** Texts are in [web/src/ui/text.ts](web/src/ui/text.ts), always in Kazakh, Russian and English side by side. Tell us in an issue how you would say it.
- **You know a story about a place.** Open an issue with the place and a page that confirms the story. Stories without a source are published only as tall tales and say so.
- **It is slow or broken on your phone.** Write the model, the browser and the link of the view: the address bar keeps the place and the camera.

## With code

Node 24 or newer.

```
npm install
npm run dev          # http://127.0.0.1:5183
npm test
npx tsc --noEmit
```

The data of the city is in the repository, nothing has to be downloaded first. [README](README.md#how-it-works) says what is in which folder, [NOTES.md](NOTES.md) why things are the way they are and what is known to be missing.

Before you open a pull request:

- `npm test` and `npx tsc --noEmit` pass.
- A text on the page is there in all three languages. If you do not speak one of them, say so and we will help.
- Files in `public/data`, `data` and `stats.json` are built, please do not edit them by hand.
- The page asks no other site for anything and has no keys and no trackers. "© OpenStreetMap contributors" stays visible.
- After a change to what one sees, add a picture from a phone-sized window.

Issues marked [good first issue](https://github.com/Talentless-Studio/almaty-3d/labels/good%20first%20issue) need no knowledge of the whole project.

Code is under [MIT](LICENSE), the map data under ODbL, see [LICENSE-DATA.md](LICENSE-DATA.md). Everybody here follows the [code of conduct](CODE_OF_CONDUCT.md).
