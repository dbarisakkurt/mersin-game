# CLAUDE.md

## Project

Mersin Game: a GTA-like open-world prototype set in Mersin, Turkey, built with
Three.js and TypeScript.

## Conventions

- TypeScript `strict` mode is on. Avoid `any`; add types to new exports.
- Follow TypeScript best practices and conventions 
- Performance matters
- Keep the Turkish place names and labels (e.g. GMK Bulvarı, Sahil Yolu, durak) as they are; they are part of the setting.
- Text inside the game is Turkish, but all menu text should be English by default. Menu, HUD and message texts live in both languages in `src/systems/texts.ts`; add new ones to both tables.
- Mersin Landmarks: Mugdat Mosque, Mersin Archaeology Museum, Ulu Mosque, Mersin Town Hall, Forum Mersin, Mersin Marina, Soli-Pompeiopolis, Mersin Ataturk House Museum, Yumuktepe, Mersin Naval Museum, Mersin Cultural Center, Metropol
- Mersin Important Places: Mersin Gari, Mersin Harbour, Cukurova Airport, Icel Anatolian High School, Mersin Tevfik Sirri Gur Stadium, Mersin University, Cemetery, Tevfik Sirri Gur High School, Muftu River, Yenisehir Fuar Merkezi, Mersin Otogar, Tuval Homes, Mersin Gymnastic Hall, Mersin Justice Palace (Mersin Adalet Sarayı), Mersin Fruit Market (Mersin Meyve Hali), Tırmıl Industrial Estate (Tırmıl Sanayi Sitesi), Kızkalesi (castle in the sea and beach), Çamlıyayla (mountain village)


## City data

- The city layout is JSON in `src/data/city/` (file overview in `README.md`). To move, add, rename or remove something, edit the JSON first; do not hardcode coordinates or place names in `src/`.
- `network.json` (roads, coast, river) is generated from OpenStreetMap by `npm run import:osm`; do not edit it by hand. Distances are 1:3, object sizes are real.
- `src/world/layout.ts` derives positions from the JSON, `src/world/roadNetwork.ts` answers what is near a point, and `src/world/build/` builds the city; `src/world/mersinStreet.ts` ties it together.
- `villages.json` describes Kızkalesi and Çamlıyayla; `src/world/hills.ts` is the only place that knows the height of the hills.
- Run `npm test` after every data edit.
- Mediterranean sea is in the south, taurus mountains are in the north. mersin marina is west direction from muftu river. mersin harbour is east direction from muftu river.

## Tests

- `npm test` runs the unit tests in `tests/unit/`; `npm run test:e2e` runs the browser tests in `tests/e2e/`. Run the e2e tests after changing visuals, UI or controls.
- When an image test fails, look at the diff in `test-results/`. Run `npm run test:e2e:update` only if the visual change is intended, and say which images changed.

## Working rules

- Make small, focused changes; do not reformat unrelated files.
- Do not edit `dist/`, `node_modules/` or `package-lock.json` by hand.
- Do not commit or push unless asked.
- Ask before adding new dependencies.

## Token efficiency

- Never read `src/data/city/network.json` in full; query it with a small script.
- Search first, then read only the relevant line range of files over 400 lines.
- While iterating, run only the relevant unit tests; run e2e once at the end.
- Only open screenshots or image diffs needed for the current change.
- Put new features in their own file instead of growing large ones.

## Controls

- **WASD / arrows** — walk / drive
- **Shift** — sprint, **Space** — jump / handbrake
- **E** — enter / exit car, **H** — horn
- **1–3** — buy food in front of a shop, kiosk or stand
- **Mouse drag** — look, **wheel** — camera distance
- **J** — list of missions, **Tab** — city map (click it to navigate), **N** — stop navigation, **M** — mute, **R** — reset


## City's objects:
- **Buildings:** Gas station, hospital, hotel, elementary school, high school, stadium, university campus, car dealer, castle, village house

- **Objects:** traffic light, distance road signs for km, playground, candy cotton seller cart, different types of trees, bicycle rack, basketball court, tennis court, soccer field

- **Vehicles:** Car, taxi, ambulance, fire truck, garbage collector truck, bus, minivan