# Mersin: an open-world driving game

A small open-world version of Mersin, Turkey, that runs in the browser. Built
with Three.js and TypeScript on OpenStreetMap data.

**[Play the game](https://dbarisakkurt.github.io/mersin-game/)** (computer with a
keyboard only)

![The city and its coast](public/preview.png)

This is a hobby project, developed with the help of AI coding tools.

## Run

```sh
npm install
npm run dev        # http://127.0.0.1:5173
```

### Run from VS Code

After installing dependencies with `npm install`, open the **Run and Debug**
view and select **Launch Mersin Game** (or press **F5**). VS Code starts the
Vite development server and opens the game in Chrome.

## Build & test

```sh
npm run build      # tsc --noEmit && vite build
npm test           # unit tests (a few seconds)
npm run test:e2e   # UI and visual tests in a real browser (about 30 s)
npm run test:all   # both
```

- **`tests/unit/`**: pure logic and city data; no browser.
- **`tests/e2e/`**: starts its own dev server and plays the game in Chrome.
  - `views.test.mjs`: every camera in `views.json` against its approved image, plus render budgets
  - `hud.test.mjs`: title screen, HUD, city map, landmark cards
  - `mobile.test.mjs`: the notice that phones and tablets get instead of the game
  - `gameplay.test.mjs`: walking, running, jumping, driving, drowning
  - `crash.test.mjs`, `theft.test.mjs`: acceleration, handbrake turns, dents and crash
    sounds; stealing parked cars, traffic and service vehicles
  - `underpass.test.mjs`: Tulumba Kavşağı, also that nothing flickers on the ramps
  - `world.test.mjs`: the finished scene (river, free lanes, required objects)

The approved images are in `tests/e2e/baselines/`. When a view changes, the test
fails and writes the new image and a diff (changes in red) to `test-results/`.
If the change is intended, run `npm run test:e2e:update` and review the images
in git before committing. The game clock is frozen during these tests, so runs
are repeatable, but the images depend on the machine's GPU and fonts: recreate
them when moving to another computer.

`npm run screenshots` saves larger pictures under `screenshots/` and needs a
running dev server. Chrome or Chromium is detected; set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE` to override the path.

## Missions

The game is complete when all four missions are done, in any order: hit the
five boxes, open the "i" of all twelve landmarks, and win two races against time
(Forum Mersin → İçel Anadolu Lisesi, Mersin Garı → Mersin Marina). A race
starts when the car stops in the orange ring, marked by a star on the map. The
boxes are on no map; finding them is part of the game. Progress lasts until the
page is closed.

## The city map

The streets, coast, river and landmark positions come from OpenStreetMap:

- Distances are a third of the real ones; buildings, road widths and vehicles
  keep their real size. North is true north, so the coast runs diagonally.
- The narrow old centre around Uray and İstiklal is stretched a little, so that
  full-size landmarks fit between the streets (`src/world/geo.ts`).
- Ordinary houses are not copies of real ones: OpenStreetMap has few building
  outlines here, so `src/world/cityBlocks.ts` lines the real streets with them.
- Moved from their real places: Çukurova Havalimanı (41 km east in reality, here
  about 1 km after GMK and İnönü meet), Şehir Hastanesi and the otogar (north
  of the cemetery beside Akbelen Bulvarı; really still further north).
- Muğdat Camii, the archaeology and the naval museum stand a little further west than in
  reality, so that 16. Cadde and 1314. Sokak cross GMK Bulvarı in a straight
  line. Mersin Adalet Sarayı is about 30 m from its real spot, and Mersin Meyve
  Hali and Tırmıl Sanayi Sitesi have fewer rows of buildings than the real ones.

`npm run import:osm` downloads the map again and rewrites
`src/data/city/network.json`. The game itself never goes online.
`npm run import:osm -- --added` only renews the streets and places listed by hand in
`scripts/osm-guides.mjs`, without a download.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the Open Database License.

## City data

Everything in `src/data/city/` can be edited by hand, except `network.json`.
Run `npm test` afterwards: it checks that nothing overlaps or stands on a road.

| File | Contents |
| --- | --- |
| `network.json` | Roads, coast, river and real landmark positions (generated) |
| `junctions.json` | Roundabouts, underpasses, pedestrian overpasses, bicycle lanes, and crossings with or without traffic lights |
| `landmarks.json` | Landmarks: position, ground plan, map pin, info card |
| `sites.json` | Schools, hospitals, petrol stations, parks, the children's park, kiosks (şalgam, bus cards, bubble tea, the Mersin İdman Yurdu fan shop), sports fields, the factory, Tuval Evleri, the gymnastics hall, the courthouse, the wholesale market… |
| `missions.json` | The boxes to find, and start, finish and time limit of the races |
| `farmland.json` | Fields, orchards, greenhouses, dirt tracks and tractors along the airport road |
| `props.json` | Bus stops, carts, food stands, courts, signs (of the traffic signs only those for parking), parked service vehicles, tree rows |
| `buildings.json` | Branded shops (`near` puts one on a street of its own, `corner` continues it around the house) and the look of the apartment houses |
| `population.json` | Traffic, walking groups, cyclists and `hangouts` (anglers, photo spots, chats) |
| `phrases.json` | What people say in their speech bubbles, by topic, in Turkish (`tr`) and English (`en`) |
| `models.json` | Ready-made 3D models and rows of parked cars |
| `terrain.json` | Mountains, how cloudy the sky is, sailboats |
| `streetNames.json` | English street names for the map and the navigation; the signs in the city stay Turkish |
| `zones.json` | Place names shown in the corner of the screen |
| `views.json` | Starting points of the title screen (`spawn` is the usual one) and the cameras of the image tests |

Positions are metres from Muğdat Camii: +X is east, +Z is south. `rotDeg` turns
a front from south towards east. Props can be attached to a street: with
`"on": "gmk"` the item moves to the nearest point of that road (or of the
`coast`), `offset` metres to its right.

## Driving and stealing cars

**E** next to any car, taxi, van, bus or service vehicle takes it: parked ones
may set off an alarm, and in traffic the driver is pulled out and runs away.
Traffic has to be standing or slow. Each kind drives differently. The car left
behind can be used again until it is towed: when it blocks a road far from the
player, or when there are too many. **R** brings back the first one.
The handbrake (**Space**) starts a slide.

## Code

- `src/world/roadNetwork.ts`, `path.ts`, `plots.ts`: streets as measured lines,
  and what is free ground
- `src/world/layout.ts`: positions derived from the JSON files
- `src/world/crosswalks.ts`, `trafficSigns.ts`: where people cross, and the signs that
  follow from the crossings, side streets and schools
- `src/world/shopInteriors.ts`: which shops one can look into
- `src/world/riverMouth.ts`, `openWater.ts`: where Müftü Deresi meets the shore,
  and where a car would be in the water
- `src/systems/driving.ts`: tyres, engine, brakes and weight of a car;
  `src/entities/vehicleSpecs.ts` has the figures for every kind of vehicle
- `src/systems/carPhysics.ts`: what a crash does to the car and to the vehicle it hits;
  `src/entities/damage.ts` dents the bodywork, `crashEffects.ts` and `skidMarks.ts` draw
  sparks, smoke and rubber, `src/systems/crashSound.ts` makes the sounds
- `src/entities/streetCars.ts`: stealing cars, and those the player left behind;
  `src/world/removeParked.ts` takes a parked car out of the merged scenery
- `src/systems/navigation.ts`: finds the route to a destination and the next turn;
  `src/entities/routeGuide.ts` paints it on the road
- `src/systems/missions.ts`: the rules of the missions; `src/world/missionObjects.ts`
  draws the boxes and rings, `src/ui/missionPanel.ts` the list, clock and last screen
- `src/world/build/`: builds roads, coast, houses, public buildings, trees and
  street furniture
- `src/world/landmarks/` and `src/world/items/`: one builder per landmark or
  object. Each faces south at its own origin; `placeTurned` puts it on its street

## Copyright and credits

© 2026 Barış Akkurt. All rights reserved; see [LICENSE](LICENSE). This does not
cover the work of others:

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- 3D models by [Kenney](https://kenney.nl) and [3DAssets.dev](https://3dassets.dev),
  CC0 1.0; files in [public/models/LICENSES.md](public/models/LICENSES.md)
- [three.js](https://threejs.org), MIT License

The game links to the full notices in [public/credits.txt](public/credits.txt).
Update that file when adding a library, model, font, sound or picture.
