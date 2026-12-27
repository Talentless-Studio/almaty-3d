# Where the numbers come from

Footprints, positions and rotations: © OpenStreetMap contributors, ODbL (queried 2026-12-26 through Overpass). Photos were used for reference only and are not in this repository.

From the opera on, the photos were looked at on 27 December 2026, and "solved" means: the cameras of several photos and the unknown heights were fitted together to the plan from OpenStreetMap; the residual is the distance in pixels between the photo and the fitted point.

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

## ascension_cathedral: Ascension (Zenkov) Cathedral

| What | Value | Source |
|---|---|---|
| Plan, position, rotation (front 4.8° off west) | OSM way 50648292 and its parts 1456470529 to 1456470537; the outline is taken as the eaves, the walls stand 0.62 m inside | OpenStreetMap |
| All levels | measured: four photos solved together with the plan as a prior, residual 2.4 px; each photo alone gives the same heights within 1 m | «Zenkov cathedral.jpg», «Ascension Cathedral, Almaty KZ.JPG», «Алматы, Вознесенский собор (1).jpg» and «(2).jpg», https://commons.wikimedia.org/wiki/Category:Ascension_Cathedral,_Almaty |
| Main cornice 12.95 m, small domes to 26.5 m (cross 33.4 m), central dome 24.1 to 31.7 m (cross 40.9 m), ball under the tower cross 43.1 m, cross tip 46.5 m | measured on the same photos | same |
| Published height | 41.4 m to the ball under the cross of the bell tower, "54 м в общем" | https://ru.wikipedia.org/wiki/Вознесенский_собор_(Алма-Ата) |
| Published height, English page | 56 m | https://en.wikipedia.org/wiki/Ascension_Cathedral,_Almaty |
| Tent, arches and dormers of the tower, order of the coloured rhombi | «Алматы, Вознесенский собор, сандрики колокольни.jpg», «…, слуховое окно колокольни.jpg» | Wikimedia Commons |
| Pattern of the domes, petals, small onions | «Zenkov Cathedral, Almaty.jpg» | Wikimedia Commons |
| Colours | estimated from the photos taken after the last repainting | same |
| East side with the altar gallery | not found, estimated: the plan is from OSM, windows repeat those of the other sides | |

The published 41.4 m fits the measured ball if it is counted from the floor. 54 and 56 m do not fit any photo: the building is 54 m long and about 46.5 m high.

## palace_republic: Palace of the Republic

State after the reconstruction of 2010 and 2011 (before it the whole roof was golden).

| What | Value | Source |
|---|---|---|
| Roof outline 88.3 × 119.3 m, position, rotation (front 6.1° off west) | OSM way 53280121 | OpenStreetMap |
| Published dimensions | not found | |
| Heights: lip of the visor 19.2 m, underside 14.0 m, glass box from 5.0 to 13.0 m, terrace 2.6 m | measured: three photos solved together with the OSM outline, residual 1.2 px | front: https://raspinovki.com/drawing/dvorets-respubliki-chertezh, oblique: https://alutech-group.com/ru-ru/arhitektor/proekty/almaty-dvorets-respubliki/, aerial: https://topgid.net/9806-dvorec-respubliki-v-almaty.html |
| Visor: slats 0.41 m apart, 11 rows and 56 columns of golden blocks shifted by half a row | counted on the panel maker's photos | https://aluart.spb.ru/fasadnye-paneli-na-dvorec-respubliki-almaty |
| Glass modules 2.03 m, paired piers, six doors, light wells, granite benches in the stairs | measured on the same photos | same |
| Folds of the roof (ridges to 21.2 m), raised hall 61 × 68 m to 24.3 m, ventilation houses | measured on the aerial photo, about ±0.7 m | same aerial photo |
| Side pier and stone tablet | position within about 2 m, estimated from two photos | https://alutech-group.com/cis-ru/arhitektor/proekty/almaty-dvorets-respubliki/ |
| Side walls behind the pier, side entrance, whole rear side | not found, estimated: the visor at the rear is seen on one photo, its golden mat is not, so it has plain slats | |
| Night light: visor, underside and piers in warm floodlight, cool white light inside | photo of the current lighting | https://almatycity.kz/republic-palace-almaty/ |
| Colours | estimated from the photos | |

## esentai_tower: Esentai Tower (The Ritz-Carlton)

| What | Value | Source |
|---|---|---|
| Height | 162 m, 36 floors | https://en.wikipedia.org/wiki/Esentai_Tower |
| Height, second source | 168 m "architectural" and "to tip", 36 floors, 2008 | https://www.skyscrapercenter.com/building/esentai-tower/3224 |
| Height used | highest corner at 162.8 ± 2.8 m, measured on five photos solved together with the OSM plan (103 measurements, residual 1 to 3 px) | photos: https://www.ritzcarlton.com/zh-cn/hotels/alarz-the-ritz-carlton-almaty/experiences/, https://fr.dreamstime.com/almaty-ritz-carlton-tower-esentai-mall-image104079922, https://depositphotos.com/editorial/almaty-the-ritz-carlton-tower-153013932.html, https://www.cathaypacific.com/cx/en_TH/inspiration/travel/almaty-kazakhstan-travel-guide.html, http://capitalpartners.pro/en/projects/ |
| Plan, position, rotation (front to the north-east, 132.7°), canopies | OSM way 1458250144 and its parts 1458250132 to 1458250140, 1458250142 | OpenStreetMap |
| Offices on the first fourteen floors, hotel above | as printed | https://en.wikipedia.org/wiki/Esentai_Tower |
| Floor heights 4.18 m (14 office floors) and 3.5 m (20 upper floors) | not found, fitted: the rows of windows laid over two of the photos match over the whole height | same photos |
| Service floors 65.4 to 73.2 m, glass from 6.9 m, roof of the lower slab 117 to 123 m, leaning creases and seam, slant of both roofs | measured on the same photos | same |
| Balconies next to the north-east corner (7 floors), loggias on the avenue side (6 floors) | counted on the same photos | same |
| Lobby: outline from OSM, leaning patterned wall, roof from about 9.4 m to 14 m | heights estimated from the photo, about ±1 m | https://metalkoza.com/projects/esentai-tower-renovation/ |
| Light line along the seam at night | seen on one photo | https://www.facebook.com/ritzcarltonalmaty/posts/the-esentai-tower-reflecting-all-the-beauty-of-never-sleeping-city-hosting-the-b/1229207030584067/ |
| North-west end, foot of the white blade, outline of the south canopy, plant on the roof, masts | not found, estimated | |
| Colours | estimated: the glass mirrors the sky, so every photo shows another blue | |

## independence_monument: Independence Monument, Republic Square

| What | Value | Source |
|---|---|---|
| Height of the stele | 28 m | https://liter.kz/vysota-svobody-1765435800/ |
| Length of the whole memorial | 180 m (only the round square in the middle is modelled) | same |
| Height of the figure on top | not found | |
| Heights used | stele to 27.9 m, tip of the headdress 33.5 m: measured on a frontal photo, slab 26.4 to 26.8 ± 0.6 m and tip 32.0 to 32.4 ± 0.8 m above the plinth, plinth foot at 1.5 m. The camera comes from the OSM plan of the two residential towers behind (ways 1457790014 and 1457790015, the plan fits within 0.7 m) | «Площадь Республики в Алматы. Июль, 2015 года.JPG», https://commons.wikimedia.org/wiki/File:Площадь_Республики_в_Алматы._Июль,_2015_года.JPG |
| Position, rotation 4.7°, round square of about 22 m radius | OSM way 334078355 and ways 1457552927 to 1457552931 (the plinth is drawn there as 3.45 × 3.8 m, on the photo it is 2.8 m wide) | OpenStreetMap |
| Stele in the shape of a kulpytas; the Sage (sky), the Mother (earth), two children on foals; ten relief panels | as described | https://en.wikipedia.org/wiki/Golden_Warrior_Monument, https://welcome.kz/en/info-cities/almaty/independence-monument |
| Places of the four statues, rings of steps, walls on a 19.4 m radius with pillars every 12.4° | measured on a drone photo and on the frontal photo | https://depositphotos.com/ru/photos/монумент-независимости-алматы.html |
| Warrior and winged leopard from the side | drone photo | https://experience.tripster.ru/articles/almaty/ |
| Warrior from the front, from below | photos | https://almaty.zagranitsa.com/place/18549/monument-nezavisimosti, «20141012 Kazakhstan 1376 Almaty.jpg», «Kazakhstan P9190563 423» (Wikimedia Commons) |
| Relief walls, rider | «Kazakhstan P9190566 096», «Монумент Независимости, проспект Республики, Алма-Ата.jpg» | Wikimedia Commons |
| Night light: warm orange floodlight | photo | https://kaganmedia.org/kz/Nomad/tauelsizdik-monumenti-qazaqstannyn-egemendigi-men-birliginin-simvoly-3450 |
| Scenes in the panels, ornament of the shaft, medallions | estimated: free silhouettes in the spirit of the real ones, not copies | |
| Heights of the steps | not found, estimated from the photos, about ±0.1 m each | |
| Colours | estimated from the photos | |

## old_government_house: Old Government House, now the city akimat (Republic Square)

State after the fire of January 2022 and the restoration of 2023.

| What | Value | Source |
|---|---|---|
| Plan, position, rotation (front 5.5° off north) | OSM relations 3244397 and 1456890229, building parts 1456890232 to 1456890248, 1456968001, 1456968002 | OpenStreetMap |
| Published height | not found. OSM tags say 24 to 29 m, which does not fit the photos | |
| Heights used, above the granite plinth: parapet 29.15 m, attic 31.05 m, wings 27.85 m, tip of the flagpole about 44 m; storey 3.45 m; plinth 1.3 m | measured: five photos solved together with the OSM plan (121 measurements, parapet the same within 0.1 m in three of them; the scale comes from the 104.7 m front) | «Soviet scale (resting on the stairs) (9511696455).jpg», «Акимат Алматы на Площади Республики. Июль, 2015 года.JPG», «Almaty City Hall (18875295755).jpg», «Kazakhstan P9190563 214 (39226377095).jpg» (Wikimedia Commons), drone photo https://kz.kursiv.media/2023-10-03/zmzh-akimat/ |
| Front: 9 fins on each side of the portal every 4.54 m, 9 double bays and a narrow one, portal with a 3 × 4 grid of windows | counted and measured on the same photos | same |
| Fins, cornice, shanyrak plates, emblem | photo after the restoration | https://4traveler.me/travel/almaty/almaty-marshrut-po-arkhitekture-sovetskogo-modernizma |
| Wings: 16 bays, six of them with deep piers and white plates, side entrance under a marble canopy, niche in the rear end | counted on photos of the restoration; bay 4.05 m fitted to the length in OSM (two photos gave 3.8 and 4.1 m) | https://eurohouse.kz/projects/akimat-goroda-almaty/, https://dknews.kz/ru/v-strane/315344-rekonstrukciya-zdaniya-akimata-almaty-novye |
| Folded end of the wing with the slot of windows | photo | https://www.nur.kz/society/2039137-sgorel-vo-vremya-qantara-kak-vyglyadit-otremontirovannoe-zdanie-akimata-almaty-foto/ |
| Main steps | measured on the drone photo; number of steps counted | https://ru.sputnik.kz/20231003/v-almaty-pokazali-vosstanovlennoe-posle-yanvarskikh-sobytiy-zdanie-akimata-38996961.html |
| Night light: warm white floodlight on the fins, brighter under the cornice | photo of 2025 | https://kapital.kz/gosudarstvo/150229/kak-izmenilas-ploshad-respubliki-v-almaty.html |
| Courtyard fronts, hall between the wings, stair towers | plan from OSM, heights as tagged there (16 and 21 m), windows not found, estimated | |
| East side entrance | not found, taken as a mirror of the west one | |
| Colours | estimated from the photos | |

## medeu: Medeu ice rink

State of 2022 to 2025. The rink has been closed for a reconstruction since the end of 2025 (https://www.zakon.kz/stati/6502171-tishina-na-vysote-1691-metra-kak-idet-rekonstruktsiya-vysokogornogo-katka-medeu--fotoreportazh.html).

| What | Value | Source |
|---|---|---|
| Altitude 1691 m, 10,500 m² of ice, artificial ice since 1972, 8,500 seats | as published | https://en.wikipedia.org/wiki/Medeu |
| Plan, position, rotation, outline of the ice | OSM ways 171504550 (stadium) and 1453886186 (ice). The ice of the model is 10,650 m² | OpenStreetMap |
| Published heights of the pylon, slab, stands | not found | |
| Heights used, above the ice: pylon 44.4 m (54 m from its foot), slab with the skaters 4.4 to 14.6 m, upper stand to 17.3 m, curved building 7.2 m, gallery of the left stand 13.4 m, back wall 9.5 m, street -13.5 m | measured: seven photos solved together with the OSM plan (358 measurements, most within 4 px); an error of about 0.5 m, up to 1 m on the river side | «Медеу, Алматы, 2023 жылғы қаңтар (1).jpg» and «(2).jpg», «Каток "Медеу". 2017-07.jpg» (Wikimedia Commons), http://www.iapn.kz/articles/architecture/pomenyaetsya_li_oblik_katka_medeu_posle_restavratsii_/, https://sxodim.com/almaty/place/vysokogornyj-katok-medeu, https://www.kt.kz/rus/state/v_2025_godu_v_almaty_planiruyut_nachat_rekonstruktsiyu_katka_1377973707.html, https://orda.kz/kak-izmenitsja-katok-medeu-posle-rekonstrukcii-397472/ |
| Slab: 26 panels, two skaters, three tracks and a snowflake | outline traced on the photo of January 2023, turned to the plane of the slab | same |
| Pylon: three-sided, panels 1.57 m high, «Мұз айдыны / Ледовый стадион / Медеу» | counted and measured on the photo of July 2017 and on drone photos | same |
| Bowl with wedge relief, 19 flagpoles, stairs of 3 flights on both sides | counted on the same photos and on «Барельеф на входе катка Медео.jpg» (Wikimedia Commons) | same |
| Seven lattice masts with 40 lamps each | positions and heights from 3 or 4 photos each; the lamps counted on the photo of 2017 | same |
| River side: 22 bays of 5.5 m, shelf with folded underside, openings in a leaning wall | photo of July 2017 | same |
| Terrace building over the street, kiosk | OSM and the drone photos | same |
| Night light: cold white floodlights, white light on the slab and on the bowl | photos | «Высокогорный спортивный комплекс Медеу. Вид с парковки.jpg», «... Вид с подножья плотины.jpg» (Wikimedia Commons), https://depositphotos.com/ru/photo/medeo-medeu-rink-in-almaty-58190783.html |
| Rows of seats (10 + 10 on the right, 11 on the left, 12 in the bend) | counted where visible, the rest estimated | |
| Rear of the right stand, ground floor on the river side, windows of the curved building | estimated | |
| Colours | estimated from the photos | |
| The dam above the rink | not modelled: it is a rock-fill slope and already part of the elevation grid | |

## central_museum: Central State Museum of Kazakhstan

| What | Value | Source |
|---|---|---|
| Built 1978 to 1985; three storeys on a base formed by the slope; eight outer pylons carry the frame | as described | https://en.wikipedia.org/wiki/Central_State_Museum_of_Kazakhstan |
| Plan, position, rotation, places of the eight towers and of the dome | OSM way 444574821 and building parts 1368115110 to 1368115118 | OpenStreetMap |
| Published height of the walls or of the dome | not found | |
| Heights used, above the terrace in front of the doors: attic 14.2 to 18.0 m, towers 22.9 m, big dome 18.8 to 28.9 m, its ring 29.9 m, glass lantern 33.1 m, flagpole 38.8 m; terrace 1.98 m above the square | measured: three photos solved together with the OSM plan (344 measurements, mostly within 3 px on the drone photos and 10 px on the 4240 px front photo), an error of about 0.3 m on the walls and 0.5 m on the dome | drone photos https://www.nur.kz/society/2142313-akimat-almaty-fontan-u-gosudarstvennogo-muzeya-budet-vosstanovlen-do-konca-goda/ and https://tour-dagestan.ru/gallery/natsionalnyj-muzej-almaty, front https://tengrinews.kz/guide-map_object/18/ |
| Axes of the towers: 35.8 m and 36.4 m apart along the front, 36.6 m in depth | the photos give 35.7, 36.8 and 36.8 m, OSM draws 35.5, 36.5 and 38.2 m | same photos, OpenStreetMap |
| Bays of 6 m; wedge-shaped piers, stepped arches, slots of windows with their transoms | counted and measured on the front photo | same |
| Entrance: portal, pattern of its glazing, golden doors, two flights of steps | measured on the same photos | same |
| North side and the corner tower | two photos from the corner; the far half of the side is hidden by trees, five piers taken from the distance between the towers | https://eurasia.travel/kazakhstan/almaty/central-state-museum-of-kazakhstan/, https://www.alamy.com/ (picture 2A4JPTN) |
| Night light: warm walls, blue domes, a bright line on the roof edge, dark window slots | photo. Another one shows cold white walls: the light changes | https://kazahstan.net/excursions/muzey-respubliki-kazahstan/, https://topgid.net/9795-centralnyj-gosudarstvennyj-muzej-rk.html |
| Back (east) and south side | no photo found: they repeat the front wing and the north side | |
| Height of the terrace above the terrain of the map (1.3 m), grass bank round the building | estimated: the terrace and the square are fitted to the elevation grid, the bank follows the corner photos | |
| Colours | estimated from the photos | |

## opera_house: Abay Opera House

State of 2019 to 2024.

| What | Value | Source |
|---|---|---|
| Built 1936 to 1941, architects N. Kruglov, N. Prostakov and T. Basenov, opened on 7 November 1941, last renovation finished in 2000 | as published | https://en.wikipedia.org/wiki/Abay_Opera_House, the same dates in https://eurasia.travel/ru/kazakhstan/almaty/opera/ |
| Plan, position, rotation (front 5.3° off north) | OSM relation 6609239 and its parts, ways 1459045482 to 1459045491, made symmetric. In OSM the long walls and the front edge differ by about half a degree | OpenStreetMap |
| Published height | not found. OSM tags say 33 m for the stage tower, 26 m for the front part, 20 m for the hall | https://en.wikipedia.org/wiki/Abay_Opera_House and the travel pages give none |
| Heights used, above the paving of the terrace: plinth 1.1 m, belt under the loggia 5.8 m, frieze 16.4 to 18.1 m, edge of the main cornice 19.4 m, tips of the crest 21.7 m, cornice of the long walls 16.5 m, stage tower 26.1 m at the eaves and 30.1 m at the ridge, the small roof on it 32.6 m, rear building 11.7 m at the eaves | measured: five photos solved together with the OSM plan (183 observations, median 1.6 px, rms 3.3 px; the levels repeat within 0.15 m from photo to photo). The scale comes from the width of the portico and may be off by 1.5 %; the top of the stage tower is seen on the drone photos only, about ±0.5 m | front: https://littleadventurertravels.com/destinations/asia/kazakhstan-how-to-spend-72-hours-in-almaty/, from the north-east: «Almaty Opera & Ballet Theatre.jpg» (2019), https://commons.wikimedia.org/wiki/Category:Almaty_Opera_%26_Ballet_Theatre, west side: http://timc.kz/2019/06/18/theatr/, drone: https://www.youtube.com/watch?v=Kj8J7Cx9bdU and https://pikabu.ru/story/almatyi_vid_sverkhu_4306170 |
| Portico: width of the cornice | 35.75 m measured, 35.05 m in the OSM outline | same |
| Loggia: four free piers and two half piers, five bays 4.4 m apart, five doors, lancet windows with carved frames, balustrades | counted and measured on the front photo | same, details: «Almaty Opera & Ballet Theatre 2022.jpg», «Abai Theatre.jpg» (Wikimedia Commons) |
| Crest of ram's horns: 36 horns in the front row, 0.93 m apart | counted and measured on the front photo | same |
| Frieze: groups of figures between ornaments, relief by N. Tsivchinsky | photo; the groups are free silhouettes in the spirit of the real ones | https://silkadv.com/en/content/freski-teatra-opery-i-baleta-imeni-abaya |
| Long sides: corner bay with a tall stained window, then 18 window axes 3.34 m apart, eight with tall windows and white frames, ten with three rows of small ones | counted on the west side, the east side is its mirror | http://timc.kz/2019/06/18/theatr/, https://wildticketasia.com/ru/1015-abai-kazakh-national-opera-ballet-theater.html |
| Terrace: 72 m wide, seven steps of 0.155 m, two clock lamps about 7 m high, poster stands | measured on the front photo; six treads in OSM too (way 1459522453) | same, OpenStreetMap |
| Playbills on the walls beside the portico: 4.7 by 8.9 m, from 0.2 m over the belt up to the cornice | measured on the front photo, there on every pavement photo used for this model, bare walls only on two drone photos; the left one is drawn after the April 2022 bill, the right one after the bill of the front photo, both without words | «Almaty Opera & Ballet Theatre 2022.jpg» (Wikimedia Commons), https://littleadventurertravels.com/destinations/asia/kazakhstan-how-to-spend-72-hours-in-almaty/ |
| Roofs, stage tower, dormer, plant on the roof | drone photos | https://www.youtube.com/watch?v=Kj8J7Cx9bdU, https://pikabu.ru/story/almatyi_vid_sverkhu_4306170, https://www.youtube.com/watch?v=RoZj3nDnJZc |
| Rear building: 11.7 m, six window axes on each side of the middle | north side on the drone photos | same |
| Rear building: south front; back wall of the stage house | not found, estimated: they repeat the north side | |
| Night light: cream-yellow walls, white light at the foot of every pier, orange crest; stage tower and rear building dark | photos, the dark parts from a drone video | https://www.alamy.com/ (pictures 2HK9JEF and 2HK9JGC), https://wanderon.in/blogs/things-to-do-in-almaty-kazakhstan, https://www.youtube.com/watch?v=-Jf3Ay2HReg |
| Night light, tones: walls about (160, 142, 94), white parts neutral, the walls inside the loggia warmer and 1.1 to 2.2 times brighter than those outside | measured on three night photos (the loggia on the first two); the model takes 1.5 times for the loggia | https://wanderon.in/blogs/things-to-do-in-almaty-kazakhstan, https://www.dreamstime.com/almaty-state-academic-opera-ballet-theater-kazakhstan-july-named-abai-night-view-image127825144, https://melontravel.kz/teatr-opery-i-baleta-imeni-abaya-v-almaty |
| Colours | sampled from the front photo, taken under an overcast sky | https://littleadventurertravels.com/destinations/asia/kazakhstan-how-to-spend-72-hours-in-almaty/ |

One more front photo that turns up in searches (treeple.kz) looks generated: other windows, other columns. It was not used.

## kbtu: Kazakh-British Technical University, former House of Government

State of 2024. The drone photos were taken just after the fire of January 2025; the burnt part of the roof is not shown.

| What | Value | Source |
|---|---|---|
| Begun in 1938, resumed in 1951, finished in 1957, workshop of B. Rubanenko | as published | https://en.wikipedia.org/wiki/KBTU_Building |
| Second architect Simonov, 1947 to 1957 | state list of monuments (it prints the initials «Т.А.») | https://www.gov.kz/uploads/2020/8/7/8360bdc08ec259bac86170fb598b8560_original.18749.docx |
| Five storeys on a high podium, 33 thousand m², granite of the steps from Kastek, colonnade and stairs restored in 2019 | as published | https://informburo.kz/stati/v-almaty-otkryli-kruglyy-zal-gde-prinimali-zakon-o-nezavisimosti-kazahstana-reportazh.html |
| Portico of eight columns with Soviet stars in the capitals | as published | https://www.zakon.kz/redaktsiia-zakonkz/4927669-byvshiy-dom-pravitelstva-v-almaty-zhdet.html |
| Plan, position, rotation (front 5.8° off south) | OSM relation 3206854 and its parts, ways 1458055607, 1458055608, 1458055747, made symmetric | OpenStreetMap |
| Published height | not found. OSM tags say 25, 23 and 20 m for the parts | zakon.kz, informburo.kz, 24.kz and Wikipedia give none |
| Heights used, above the paving of the portico (the square lies 1.95 m lower): main cornice 26.7 m, belt under the attic 22.0 m, top of the capitals 20.7 m, wings 20.7 m, roof railing 29.5 m, cone over the round hall 25.2 m, flagpole about 41 m | measured: eight photos solved together with the OSM plan (253 observations, median 1.4 px, rms 2.9 px). The scale may be off by 1.5 %: the portico cornice is 61.8 m wide, the length over the wings 106 m | «Soviet order (as a reference to the columns) (9489895437).jpg», «Kazakh-British Technical University, Almaty (P1180218).jpg» and «(P1180219).jpg», https://commons.wikimedia.org/wiki/Category:KBTU_(former_Government_building),_Almaty; front: https://www.zakon.kz/obshestvo/6463211-pozhar-v-kbtu-mozhet-li-chastnyy-vuz-nakhoditsya-v-istoricheskom-zdanii.html; drone: https://tengrinews.kz/kazakhstan_news/kak-vyiglyadit-kryisha-kbtu-posle-pojara-559543/ (two pictures), from the south-east: https://tengrinews.kz/kazakhstan_news/v-kbtu-i-esche-v-pyati-zdaniyah-almatyi-ischut-vzryivchatku-492031/, rear corner: https://www.youtube.com/watch?v=B3uK4EFseH4 |
| Columns: octagonal, 1.85 m across, 5.71 m apart, a half column on each pylon | measured on the same photos | same |
| Capitals: star between two scrolls; nine pointed panels and the emblem on the attic; modillions 1.16 m apart | counted and measured on the front photos | same |
| Wings: 25 window axes 4.06 m apart on each long side, four on the front, three on the rear end, four rows of windows and a basement | counted on the same photos, the pitch fitted to the length in OSM | same |
| Marble porch 7.3 m high, pointed gateways 11.0 m in front and 7.8 m behind, iron gates with copper bosses | measured on the front photos | same |
| Behind each front gateway: recess 6.1 m deep, rosette 3.0 m across with its centre 9.0 m up, passage 3.7 by 6.4 m to the courtyard | measured from the shift of the rosette against the arch on two photos; the depth is good to about 1.5 m, the heights to 0.3 m | «Soviet order (as a reference to the columns) (9489895437).jpg» and «Kazakh-British Technical University, Almaty (P1180219).jpg» (Wikimedia Commons) |
| Front stairs of 4, 7 and 4 steps, three staggered rows of dark benches, ramps to both sides, planters | counted and measured on the front and the drone photos | same |
| Side entrances: red granite portal, three tiers of steps, three-globe lamps | measured on the east side; the west one is its mirror, its portal and steps are partly seen on «(P1180218).jpg» | https://tengrinews.kz/kazakhstan_news/v-kbtu-i-esche-v-pyati-zdaniyah-almatyi-ischut-vzryivchatku-492031/ |
| Rear: portico of four octagonal columns, forecourt, wide stairs, garden wall of rough red stone with an iron gate | measured on the rear corner photo and on a drone photo; behind the columns the windows are estimated | https://www.youtube.com/watch?v=B3uK4EFseH4, https://cmn.kz/bolshe-nikakih-nazarbaevyh-i-kulibaevyh-kbtu-peredali-gosudarstvu/, https://smapse.com/kazakh-british-technical-university-kbtu-kazakh-british-technical-university/ |
| Courtyards, round hall with its lantern, roofs that fall from the street to the yards | drone photos | https://tengrinews.kz/kazakhstan_news/kak-vyiglyadit-kryisha-kbtu-posle-pojara-559543/ |
| Beams of the portico ceiling, depth of the piers on the back wall | not found, estimated | |
| Night light: white on the attic and the cornices, yellow on the back wall, spots at the foot of the columns; only the front and the courtyards are lit | photos: one from the square, one from the air. The walls are between the two, which differ in tone | https://yvision.kz/post/vse-chto-nuzhno-znat-o-kbtu-995947, https://www.pac.ru/guide/kazakhstan/almaty/landmarks/astana-square/ |
| Corner poles of the roof: stubs of 2.7 m without flags; on older photos they are about 5 m high and carry small light flags | photos of both states | «Kazakh-British Technical University, Almaty (P1180218).jpg» and «(P1180219).jpg» against «Kazakhstan P9190556 02 (28344738729).jpg» (Wikimedia Commons) |
| Colours | stone sampled against the white columns on seven photos, in the sun and under an overcast sky, because the white balance of single photos differs | the Commons photos of this table, https://tengrinews.kz/kazakhstan_news/v-kbtu-i-esche-v-pyati-zdaniyah-almatyi-ischut-vzryivchatku-492031/ |

## academy_of_sciences: National Academy of Sciences of Kazakhstan

State shown: after the restoration of 2023 to 2026. Heights count from the terrace before the door, which lies 1.20 m below the ground at the origin of the model.

| What | Value | Source |
|---|---|---|
| Plan, position, rotation (front to the north, 5.7° off) | relation 19894300 and its parts (ids in `landmarks.json`); the outline follows the eaves, not the walls | OpenStreetMap |
| Published height | not found | |
| Front block: half width 15.0 m, belt 16.65 to 17.84 m, cornice 22.26 to 24.81 m, eaves of the attic 28.1 m, parapet 29.28 m, top of the flagpole 38.1 m | measured: five photos solved together with the plan, residual 1 to 3 px, about ±0.3 m | A: https://ru.sputnik.kz/20240124/kak-budet-razvivatsya-akademiya-nauk-kazakhstana-rasskazal-tokaevu-novyy-glava-41798514.html, B: https://tengrinews.kz/guide-map_object/29/, C and D: https://www.nur.kz/society/2326898-nacionalnaya-akademiya-nauk-rk-pri-prezidente-podvodit-itogi-2025-goda/, E: https://stan.kz/ulttyq-gylym-akademiiasyna-kvazimemlekettik-sektor-subieektisi-martebesi-berilmek-433126/ |
| `height_m` 31.8 m | the parapet above the asphalt of the drive (2.5 m below the terrace); without the flagpole | same |
| Wings: cornice 16.8 m, eaves 18.15 m, ridge 20.7 m; end pavilions: cornice 16.64 m, eaves 19.8 m, parapet 21.26 m | measured on the same photos, ridge ±0.5 m | same |
| Order of the front: arch, towers, eight columns of the loggia, inscription, attic with the flared cornice | the photos and the architect's elevation of 1948 | https://qazaqstroy.kz/ru/novosti-i-akcii/kak-prohodit-remont-nacionalnoj-akademii-nauk-v-almaty |
| Forecourt: curved granite walls, 7 + 7 flags (poles 7.1 m above the terrace), red letters «ҒЫЛЫМ ОРДАСЫ» 1.12 m high, lawns | measured on one drone photo, its camera solved from 15 corners of the front (median 1.5 px); left and right side agree within 1 m; the wood in ways 1454393285 and 1454393286 fits | https://informburo.kz/novosti/qazaq-stroy-vernul-almaty-cast-ego-istorii-akademiia-nauk-preobrazilas-posle-restavracii |
| Colours, blue plates beside the arch, side wings after the restoration | photos of March 2026 | https://www.zakon.kz/sobytiia/6540896-akademiya-nauk-kak-restavrirovali-arkhitekturnuyu-zhemchuzhinu-almaty.html, https://bes.media/news/19-mlrd-tenge-na-sohranenie-istorii-kak-biznes-pomog-vosstanovit-akademiyu-nauk-v-almaty/ |
| Roofs, middle wing, rooflights of the south block | one aerial photo straight from above | https://wikimapia.org/1896126/ |
| South front on Kurmangazy street, passage to the court | one view each, sizes estimated from it | street panorama of Yandex Maps |
| Courtyards | not found, estimated: plain walls with the windows of the street sides | |
| Emblem, carving of cornices, capitals and leaves | simplified by eye | |
| Night light | not found, estimated. Published is only that architectural lighting was installed | https://24.kz/ru/news/social/809924-istoricheskoe-zdanie-akademii-nauk-polnostyu-obnovili |

## auezov_theatre: Auezov Kazakh National Drama Theatre

State shown: before the reconstruction that began in 2024. Heights count from the landing under the fins, which lies 1.70 m above the square in front and 2.70 m above the ground of the map at the origin of the model.

| What | Value | Source |
|---|---|---|
| Plan, position, rotation (front to the south, 5° off), width of the front (scale of the measurements) | ways 42650899 and 1311709585 | OpenStreetMap |
| Published height | not found | |
| Eight fins 7.86 m apart, half width 31.70 m, parapet 18.97 to 19.37 m (21 m above the square), fold of the panels 15.54 m, their foot 7.37 m; fins of the sides | measured: nine photos solved together with the plan, median residual 0.9 to 1.8 px, none above 2.7 px | https://astanatimes.com/2026/01/century-on-stage-auezov-theater-marks-100-years-of-kazakh-drama/, https://www.dreamstime.com/auezov-theater-almaty-kazakhstan-auezov-theater-image126224763, https://bizmedia.kz/2026-01-08-rekonstrukcziya-teatra-auezova-priostanovlena-iz-za-deficzita-sredstv/, https://almaty.zagranitsa.com/place/18691/akademicheskii-teatr-dramy-imeni-moauezova, https://www.dreamstime.com/stock-photo-kazakh-state-academic-drama-theatre-named-m-o-auezov-almaty-kazakhstan-city-image79360153, https://www.dreamstime.com/almaty-auezov-theater-kazakh-state-academic-drama-named-breathtaking-view-sunny-blue-sky-day-image161178956, https://www.alamy.com/auezov-kazakh-national-drama-theatre-in-almaty-soviet-modernism-architecture-under-blue-sky-image717298583.html, https://theonearmedcrab.com/21-almaty/, https://informburo.kz/stati/kak-zvali-pervuyu-kazaxskuyu-dezdemonu-10-interesnyx-faktov-o-teatrax-kazaxstana |
| Stage tower: 27.2 × 28.3 m, top 34.6 m, 36.3 m above the square (`height_m`) | measured on the same photos | same |
| Steps, terraces, lamps, balconies, bronze groups, tiles (1.81 m high) | measured and counted on the same photos | same |
| Boards with the plays | read on the photo of January 2026 | https://astanatimes.com/2026/01/century-on-stage-auezov-theater-marks-100-years-of-kazakh-drama/ |
| Monument to Auezov | place and height from the photos, figure simplified by eye | https://www.alamy.com/facade-kazakh-national-drama-theatre-m-auezov-with-a-sculpture-of-auezov-in-front-of-him-in-the-city-of-almaty-image552978879.html, https://dknews.kz/ru/v-strane/379814-rekonstrukciya-teatra-imeni-auezova-ne-priostanovlena |
| Red flat roof, rooflights, roof of the stage tower | one aerial photo, positions about ±2 m | https://www.shutterstock.com/search/auezov-theatre |
| Rear volume and the back | not measured, estimated from drawings of the reconstruction | https://bes.media/news/kak-budet-viglyadet-teatr-auezova-posle-rekonstruktsii-vlasti-almati-pokazali-eskiznie-izobrazheniya/, https://krisha.kz/content/news/2019/v-almaty-predstavili-novyy-proekt-rekonstrukcii-teatra-im-auezova |
| Yards on both sides behind the terraces | not found, estimated from the slope of the map | |
| Night light: cold white on the relief, amber entrance floor | photos of the lighting before the reconstruction | https://www.nur.kz/society/2329596-sluhi-o-konservacii-teatra-im-auezova-v-almaty-v-minkultury-sdelali-zayavlenie/, https://greenxtour.com/en/articles/best-things-to-do-in-almaty-kazakhstan |
| Year 1981, architects O. Baimurzayev, A. Kainarbayev, M. Zhaksylykov | as printed | https://kz.kursiv.media/2025-05-16/lfst-devy-auezov-theater/ |
| Reopening planned for the first half of 2027, the look to be kept | as printed | https://bes.media/news/teatr-auezova-v-almaty-otkroyut-dlya-zriteley-tolko-v-2027-godu-pochemu-zatyanulas-rekonstruktsiya/ |

## nurly_tau: Nurly Tau business centre

State shown: 2025 and 2026, with the fourth (north-west) tower. Heights count from the ground at the origin of the model.

| What | Value | Source |
|---|---|---|
| Plan of 52 building parts, position, rotation | ways 1455765194 to 1455765244 without 1455765231, ways 1455812381 and 1455812382; centres, angles and sizes of the three-armed blocks fitted to them | OpenStreetMap |
| Tips of the towers: south-west 122.5 m, south-east 120.7 m, north-east 126.1 m, north-west 126.8 m (`height_m`); above their own feet about 122, 118, 128 and 130 m | measured: seven photos solved together with the plan, median residual 1.7 to 3.4 px, zero level ±1 m | https://informburo.kz/fotoreportazh/kak-vyglyadit-prospekt-al-farabi-posle-remonta-i-cto-dumayut-ob-obnovlyonnoi-doroge-almatincy, https://novostroyki-almaty.kz/zhk-nurly-tau, https://bes.media/news/v-nurli-tau-v-almati-nachali-vvodit-platnie-parkovki/, https://homsters.kz/bazis/nurly-tau, https://abm-group.kz/projects/nashi-proekty/bts-nurly-tau/, https://pikabu.ru/story/g_almatyi_15052023_10244072, https://www.alamy.com/251007-almaty-oct-7-2025-xinhua-an-aerial-drone-photo-taken-on-oct-6-2025-shows-the-city-view-of-almaty-kazakhstan-xinhuali-renzi-image703554885.html |
| Published height | 109 m, 28 floors | https://en.wikipedia.org/wiki/Nurly_Tau_Business_Center |
| Heights in the tags | 110, 110, 119 and 125 m | OpenStreetMap |
| Floors in other sources | 32, and "7 to 32" | https://krisha.kz/content/articles/2015/obzor-samyh-vysokih-zhilyh-domov-almaty, https://www.kn.kz/zhilye-kompleksy/almaty/nurly-tau |
| Slopes of the glass gables, steps of the chains, lower blocks, folded roofs | measured on the same seven photos | same |
| North-west tower | one photo of October 2025, otherwise a copy of the others at its own height | the Alamy photo above |
| Turret behind the south-east block | not in OpenStreetMap; placed from three of the photos within about 2 px, its foot is not visible | same |
| Ground floor: granite piers, portals, shop windows | photos from the pavement of the two southern corners, sizes estimated | https://www.dreamstime.com/editorial-stock-photo-almaty-business-center-nurly-tau-panorama-kazakhstan-may-panoramic-view-kazakhstan-made-style-hi-tech-repeating-image92401208, https://depositphotos.com/153647620/stock-photo-almaty-business-center-nurly-tau.html, https://tengrinews.kz/kazakhstan_news/vozgoranie-proizoshlo-v-nurlyi-tau-v-almatyi-540569/ |
| Feet of the two northern towers, sides that look into the yards | not found, estimated: a copy of the southern ones | |
| Golden lines on the ridges of the south-east tower, scattered windows | night photos | https://www.zakon.kz/stati/6516869-almaty-posle-zakata-ot-temnykh-ulits-k-svetovomu-megapolisu--fotoreportazh.html, https://el.kz/ru/magicheskiy-mir-nochnogo-almaty-megapolis-s-vysoty-ptichego-poleta-pokazali-na-video_104359/ |
| Colours | estimated from the photos | |

The printed 109 m does not fit the photos: with it the storeys, counted on the windows of the staircases, would be 2.65 to 2.75 m high, the measured height gives 2.94 to 3.08 m. The page in Wikipedia carries a notice that its text may come from a language model.

## central_mosque: Central Mosque of Almaty

State of 2024 and 2025: gilded domes, glazed arcades.

| What | Value | Source |
|---|---|---|
| Main dome: diameter 20 m, height 36 m; tall minaret 47 m, joined to the south-east corner by a two-storey passage; two-tier drum; five-sided mihrab on the west side; built 1993 to 1999 | as published | https://ru.wikipedia.org/wiki/Центральная_мечеть_(Алма-Ата) |
| Domes: blue at first, ceramic tiles in 2006, gilded plates since 2010 to 2011 | as published | same |
| Heights used | the published 36 m and 47 m, both above the terrace floor. Checked: main dome 35.5 ± 0.3 m, ball of the tall minaret 46.7 ± 0.3 m | measured: seven pictures solved together (231 readings, residual 0.95 of the expected reading error of 1 to 3 px): the drone panorama «Алматы, центральная мечеть, сферопанорама.jpg» looked at straight down, «Central Mosque of Almaty panoramic view - panoramio.jpg» (Wikimedia Commons), three photos of https://wildticketasia.com/170-central-mosque-almaty.html, https://eurasia.travel/kazakhstan/almaty/central-mosque/, https://www.turkestantravel.com/en/sights/almaty-central-mosque/ |
| Portal 17.35 m high and 14.5 m wide; parapet 10.25 to 13.1 m; domes of the corner minarets to 25.9 m, of the mihrab to 22.7 m; vaults of the nave 16.5 m; gallery to the tall minaret 7.1 m | measured above the terrace floor | same pictures |
| Plan: parapet 38.4 × 52.3 m, axes of the corner minarets 35.7 × 49.0 m | measured. OSM draws 38.4 × 52.4 m between the axes, 6 to 7 % more, so only its centre, rotation (front 4.7° off east) and the outline of the terrace are used | same pictures; OSM way 1458254422 and its parts (ids in `landmarks.json`), OpenStreetMap |
| Terrace floor 1.45 m above the paving (10 risers of 0.145 m), coping 0.36 m higher | counted and measured | same pictures |
| Portal: marble frame with carved lozenges, mosaic border, mosaic over the keel arch, two half-columns, round niche, brown doors | read off the front photos | same; «Almaty Central Mosque 03.jpg» (Wikimedia Commons) |
| Arcades: eight keel windows on each long side, the outer two narrower, with a white lattice and stepped surrounds | counted | same |
| Dome: rhombic gilded plates, green ring, gilded drum with a line of script, tier of small windows | read off the same photos; «Керамический купол Центральной мечети Алматы, 2008-03.jpg» for the shape | same; Wikimedia Commons |
| Roof from above: blue sheets, four dark cross vaults, places of the small domes | read off the drone panorama | Wikimedia Commons |
| Gallery to the tall minaret: open arches in two storeys, three on each side, a blank wall beside the hall | read off five photos and the drone panorama | https://wildticketasia.com/170-central-mosque-almaty.html, https://eurasia.travel/kazakhstan/almaty/central-mosque/, Wikimedia Commons |
| Tall minaret, its balconies and lantern | «E8553-Almaty-minaret.jpg», «Алматы - panoramio (9).jpg» | Wikimedia Commons |
| West side with the mihrab | two more photos | https://wildticketasia.com/170-central-mosque-almaty.html |
| Night light: cold white on the parapet, the cornice and the balconies, orange in the niche and on the drum | three night photos | same |
| Inscriptions on the portal and the drum | replaced by an abstract ornament on purpose | |
| Roof side of the parapets, lower part of the back windows (thujas in front of them), north ends of the side stairs | not seen, estimated | |
| Colours | estimated from the photos | |

## almaty2_station: Almaty-2 railway station with the monument to Abylai Khan

State of November 2022 and March 2024: the sign in two lines on the attic.

| What | Value | Source |
|---|---|---|
| Built 1936 to 1939, architects A. Galkin and M. Kudryavtsev, sculptor I. Vahek; rebuilt in 1977 | as published | https://ru.wikipedia.org/wiki/Алматы_II |
| Published height | not found | |
| Heights used, above the paving at the doors: attic 16.5 m, letters to 18.8 m, main cornice 12.25 m, columns of the portal 1.02 to 9.93 m, parapet of the wings 13.06 m, round bays 10.3 m, end strips 6.5 m | measured: five photos and an aerial tile solved together (455 readings, residual 1.2 of the expected reading error of 3 to 4 px; the cameras start from their GPS tags and focal lengths) | «Алматы-2, вокзал сверху.jpg», «Almaty-2 station, Almaty (P1180158).jpg» and «(P1180159).jpg», «Almaty-2 station.jpg» (2018), «ALAvokzal-2.JPG» (2009) (Wikimedia Commons, category Almaty-2 station building), Esri World Imagery |
| Ridge of the hall 17.1 m, rear attic 17.0 to 17.4 m, pavilion on the right 5.6 m, its ridge about 8 m | measured on the drone pictures, ±0.3 to 0.5 m | «Алматы-2, вокзал сверху.jpg», «Алматы-2, сферопанорама.jpg», «Алматы-2 сверху (1).jpg» and «(2).jpg» (Wikimedia Commons) |
| Plan, position, rotation (front 4.6° off south) | OSM way 142743485 and its parts 1383257686 to 1383257690, checked on the aerial tile. The socle of the portal is 26.5 m wide on the photos and 24.1 m in OSM, the high block 100.4 m and 97.6 m: the photos are followed. Total length 161.5 m, the same in both | OpenStreetMap, Esri World Imagery |
| Portal: four pairs of columns, four figures, arched window with eight rays, relief, two doors with a display between them | counted on the same photos and on «Almaty-2 station, Almaty (P1180161).jpg» and «(P1180168).jpg» | Wikimedia Commons |
| Wings: nine tall windows between eight columns and two pilasters, small windows above; round bays with five tall windows | counted on the same photos | same |
| Sign «АЛМАТЫ 2 ТЕМІРЖОЛ ВОКЗАЛЫ / ЖЕЛЕЗНОДОРОЖНЫЙ ВОКЗАЛ АЛМАТЫ 2» | read off «Алматы-2, вокзал сверху.jpg» (2022) and «Almaty-2 station, Almaty (P1180158).jpg» (2024). The photo of 2018 shows an older one | same |
| Track side | one oblique photo and the drone photos; windows and doors are schematic | same |
| Statue of Abylai Khan: bronze, unveiled on 16 December 2000, K. Satybaldin, S. Baimagambetov | as published | https://tengrinews.kz/my-country/abyilay-hana-viktora-tsoya-otpravitsya-priklyuchenie-416855/ |
| Published height of the statue | not found | |
| Heights used: 14.5 ± 0.25 m over the foot of the steps, pedestal 8.48 m, figure 6.0 m, steps 10.4 m across; stands 89.5 m from the middle of the station and 74 m from its portal | measured: three photos from the ground and a vertical drone photo of 2022 solved together (364 readings, residual 0.9 of the expected reading error) | «Abylai Khan Sq, Almaty (P1180153).jpg», «Abylai Khan Square, Almaty (P1180152).jpg», «Железнодорожная станция Алматы-2 - panoramio.jpg», «Алматы-2, привокзальная площадь сверху.jpg»; details: «Abylai Khan monument, Almaty (P1180153).jpg» (Wikimedia Commons) |
| Night light | no night photo found: only the windows, the arch, the doors and the display are lit, the letters of the sign glow weakly by assumption | |
| Older state, for comparison | https://wildticketasia.com/1011-almaty-railway-station-2.html | |
| Colours | estimated from the photos | |

## abay_monument: monument to Abay in front of the Palace of the Republic

| What | Value | Source |
|---|---|---|
| Unveiled in 1960, sculptor Kh. Nauryzbaev, architect I. Belotserkovsky; bronze, pink Kurday granite; 13 m | as published | https://ru.wikipedia.org/wiki/Памятник_Абаю_Кунанбаеву_(Алма-Ата) |
| Height, second source | 13.7 m | https://tengrinews.kz/my-country/abyilay-hana-viktora-tsoya-otpravitsya-priklyuchenie-416855/ |
| Height used | 13.7 m from the pavement to the crown. Checked: the platform and the slab on four aerial pictures (2018, 2019, 2022, 2025) give 13.7 ± 0.3 m | Esri World Imagery Wayback |
| Proportions: platform 0.46 m with four risers of 0.115 m, slab to 0.65 m, plinth to 7.06 m, bronze plate to 7.27 m, figure 6.43 m; plinth 5.9 m wide at the foot and 3.0 m at the top, front upright, back leaning by 4 m | measured: six photos solved together (417 readings, residual 0.98 of the expected reading error) | «Pamyatnik Abayu Almaty.JPG» (2008), «Abay Qunanbayuli monument at Almaty, Kazakhstan - panoramio.jpg» (2010), «Statue of Abay Kunanbayev.jpg» (2017), «Kazakhstan P9190560 013 (28344741619).jpg» (2018), «Hammond Slides Almaty 03.jpg» (1964) (Wikimedia Commons, category Statue of Abay Kunanbayev in Almaty), and the night photo below |
| Eight courses of blocks, their joints on the front and on both sides | read off the same photos, one by one | same |
| Figure: folds, lapel, book in the left arm, right hand at the skirt of the chapan | points and lines measured in space on the same photos; the outline agrees with them within about 5 cm at most heights, 8 to 15 cm at the right upper arm | same |
| Plaque 1.08 × 1.30 m, «АБАЙ (ИБРАҺИМ) ҚҰНАНБАЕВ 1845-1904» | measured and read on the photos of 2010 and 2017 | same |
| Position | node 2420909713; rotation: front 5.1° off west, from the edges of way 1263428387, whose outline (8.24 × 8.58 m) is 25 to 30 % larger than the plinth on the photos | OpenStreetMap |
| Night light: warm floodlights at the foot since August 2024 | photo of the city press office | https://newtimes.kz/obshchestvo/193247-bolee-50-pamiatnikov-osnashcheny-nochnoi-podsvetkoi-v-almaty, https://informburo.kz/special/v-almaty-provedena-podsvetka-pamyatnikov-istorii-i-kultury-respublikanskogo-i-mestnogo-znaceniya |
| State today | photo of August 2026: no vases beside the plinth (they are there in 2008 and 2010, gone by 2017) | https://24.kz/ru/news/culture/784853-tsvety-k-pamyatniku-abayu-vozlozhili-v-almaty |
| Back of the figure, back of the plinth | no photo found, estimated | |
| Colours | estimated from the photos | |

Not used: the picture of this monument on kupibilet.ru is generated and shows another statue.
