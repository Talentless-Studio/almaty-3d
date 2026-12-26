# Where the numbers come from

Footprints, positions and rotations: © OpenStreetMap contributors, ODbL (queried 2026-12-26 through Overpass). Photos were used for reference only and are not in this repository.

## koktobe_tower: Almaty TV tower on Kok-Tobe

| What | Value | Source |
|---|---|---|
| Height | 371.5 m | https://en.wikipedia.org/wiki/Almaty_Tower and OSM relation 7717096 |
| Shaft | "металлический ступенчатый шестнадцатигранник" clad in profiled aluminium: 18.5 m across at the foot, then 13 m and 9 m | https://ru.wikipedia.org/wiki/Алма-Атинская_телебашня |
| Levels 39.067, 43.988, 126.620, 161.336, 173.530, 178.180, 181.080, 214.656, 230.670, 253.000, 286.770 m | as printed | lighting drawing АЛ.2696.КМ, sheet 3, «Башня Коктобе проектная документация (выдержка).png», Wikimedia Commons, category Almaty Tower |
| Mast platform at 315 m | measured on the same drawing (scale 4.30 px per metre, checked on six printed levels) | same |
| Mast platforms at 345.5 m and 367 m, deck profiles (171–185 m and 237–253 m), deck diameters 26.9 m and 20.8 m | not found, estimated from the photo | «Коктобе.jpg» on Commons (long lens, scale checked on the printed levels) |
| LED facade from 44 m to 161 m | as printed (item 2 of the drawing: RGB modules, step 368 × 368 mm) | same drawing |
| Base building: plan | OSM way 539144120 and its parts 1462264276–1462264279 | OpenStreetMap |
| Base building: heights (4.1 / 6.9 / 9.1 / 15 / 17 m) | measured on the drawing's elevation | same drawing |
| Colours | estimated from the photos | Commons, category Almaty Tower |

Wikipedia gives "observation decks at 146 m and 252 m". The drawing has no level at 146 m; the lower deck's floors are at 173.5 and 178.2 m, so the drawing is followed.

## hotel_kazakhstan: Hotel Kazakhstan

| What | Value | Source |
|---|---|---|
| Height and storeys | 102 m, 26 floors | https://en.wikipedia.org/wiki/Hotel_Kazakhstan |
| Plan of the tower: ten saw teeth 3.7 m apart on each long side, four end blocks, a slot with a round pilaster on each short side; podium outline, seven scallops of the canopy, the round "sun" and seven rooflights | OSM relation 19439823 and its parts (ids in `landmarks.json`), made symmetric | OpenStreetMap |
| Rotation | long axis 5° off north-south, front to the west (Dostyk avenue) | OpenStreetMap |
| Floor height 3.25 m; top of the loggias 73.2 m, restaurant sill 76.8 m, parapet 80.4 to 83.7 m above the photographer's ground | measured: camera position solved from ten plan points, residual 2.2 px | photo «Қазақстан қонақ үйі.jpg», https://commons.wikimedia.org/wiki/Category:Hotel_Kazakhstan |
| Same levels from the south | within 0.2 m | https://commons.wikimedia.org/wiki/File:Almaty_Fountain_2007.JPG |
| Crown: 24 folded petals on a 38 × 22 m ellipse, 7.5 m at the valleys, 10.3 m at the ridges, masts to 12 m above the parapet | measured on the same solved photo; petals counted on the aerial photo | https://kazakhstanhotel.kz/gostinica-kazakhstan-vklyuchena-v-gos/ (aerial photo) |
| 21 loggia floors, the lowest three behind smooth curved balconies | counted on a drone photo | https://www.makemytrip.com/hotels-international/kazakhstan/almaty-hotels/hotel_kazakhstan-details.html |
| Podium roof at 9.0 m, lowest loggia at 11.25 m | not found, estimated: 102 m minus the measured levels, checked on the drone photo | |
| Canopy, golden scales of the fascia, columns, stone balcony | shape and heights estimated from the photo | https://dzen.ru/a/Y859IQevZS5phOPf and https://foto-ram.ru/гостиницы-казахстана-фото/ |
| Night light: white lines on the parapet, amber crown, pale floodlight on the loggias | from the photos of the current lighting | https://kazakhstanhotel.kz/obnovlenie-arkhitekturnoy-podsvetki/ |

Not modelled: the low terraces and service blocks around the podium (OSM ways 1453073672, 1453073693, 1453073698 to 1453073703, 1453073749). They stay in the extruded city.
