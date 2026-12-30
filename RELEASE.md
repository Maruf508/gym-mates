# Gym Mates 5.2 · Repair report

## Run the corrected site

Use the Node application. Opening docs/index.html as a file or hosting only docs on GitHub Pages uses the existing offline mode. That mode cannot securely access either provider.

1. Extract the project. In the folder containing package.json, copy .env.example to .env if you have no existing .env.
2. Set GYMFIT_API_KEY and GEOAPIFY_API_KEY in the private environment. No credentials are included. Keep .env outside docs and version control.
3. With Node.js 24.15 or later, run `npm ci`, `npm test` and `npm start`. Open [Gym Mates](http://127.0.0.1:8080) and create an account or sign in to use Train.
4. For an existing installation, retain its private .env and data directory. Back up data before updating. No schema migration or deletion is required for this release.

## Audit and fixes

**Nutrition** previously displayed food logging and a fixed split only if the person had separately saved a calculation. Submitting an unsaved estimate in Calculators did not populate Nutrition. The previous active multiplier was 1.55, which produced 2,759 instead of 2,919 for the supplied case. Both tabs now share the form, current values and results. A live GymFit submission requests BMI, BMR, TDEE and IBW. The local preview and error fallback identify their source. Saving remains optional.

**Library** previously showed 13 local guides in file mode. Server mode opened without a query, fetched ten rows on submission, omitted include=all and replaced results on navigation. The corrected server path starts automatically, uses popularity and include=all by default and appends batches of 24. The displayed total comes from the response. Search metadata stays in memory. Detail views load instructions and official front/back heatmaps on demand instead of requesting an image for each visible row. See [GymFit documentation](https://api.gymfit-api.com/docs) and [the API specification](https://api.gymfit-api.com/openapi.json).

**Gyms** already had a working server submit handler. The previously delivered standalone page only searched five saved areas. The existing busy guard also discarded repeated actions without feedback. The repaired flow marks pending work, explains repeated clicks, clears stale listings and announces counts, ambiguous locations, empty results and errors. Both Enter and Search use the same handler. A private Geoapify key is required for live results.

**Provider audit** found no Chemistry integration or duplicate discovery services in this starting version. No additional provider was removed. Geoapify alone handles external gym discovery and details. Leaflet, OpenStreetMap tiles, source credits and legacy identifiers remain for display and compatibility. No direct legacy gym search requests appeared during browser verification.

**Design** retains the layout and navigation. Central tokens set the requested backgrounds, cards, main and secondary text, purple actions and focus indicators. Inputs, dropdowns, menus, selected buttons, notices, dialogs and map controls use theme-aware colours. Purple and amber distinguish primary and secondary muscles.

## Calculation notes

BMI uses kg divided by metres squared. Mifflin–St Jeor BMR uses 10 × kg + 6.25 × cm − 5 × age, then +5 for male or −161 for female. Local TDEE uses the documented GymFit activity factors of 1.375, 1.56, 1.64 and 1.82 in increasing activity order. The local Devine reference uses 50 or 45.5 kg plus 2.3 kg per inch relative to 60 inches. GymFit takes height only for IBW. Results can differ. One pound converts to 0.45359237 kg and one inch to 2.54 cm. Provider calls use rounded cm and kg.

Goal adjustments are transparent app assumptions for illustration. They are not GymFit prescriptions. The app rounds daily calories and converts shares to grams at 4 kcal/g for protein and carbohydrate and 9 kcal/g for fat.

| Goal | Maintenance multiplier | Protein | Carbohydrate | Fat |
| --- | ---: | ---: | ---: | ---: |
| Maintain | 1.00 | 20% | 50% | 30% |
| Build muscle | 1.05 | 25% | 50% | 25% |
| Endurance | 1.00 | 20% | 55% | 25% |
| Gradual loss | 0.95 | 25% | 45% | 30% |

## Verification

- 22 Node tests passed, including unit conversion, the reference calculation, provider errors, authentication, historical gym references and permissions.
- Live Chromium tests against a temporary SQLite database returned BMI 24.7, BMR 1,780 kcal/day, TDEE 2,919 kcal/day and IBW 75.1 kg for age 30, 180 cm, 80 kg, male and active. The imperial conversion retained those results. Build muscle returned 3,065 kcal and 192 g protein, 383 g carbohydrate and 85 g fat. A local 70 kg retest changed BMR to 1,680.
- Unfiltered GymFit returned 5,796 matches at test time. Offsets 0, 24 and 48 produced 24, 48 and 72 visible results. Chest returned 685. Chest with Dumbbell returned 115. Bench Press (Dumbbell) opened with a decoded SVG, and custom map submission loaded a replacement.
- Live Geoapify searches returned 20 listings for Manchester by button, 20 for Reading by Enter, 20 for M1 1AE by button and eight for PureGym in Manchester by Enter. Opening a PureGym profile returned a successful detail response. Separate checks verified empty input and missing-key errors.
- Browser checks used 390 × 844 and 1366 × 930. Automated axe colour checks flagged no contrast failures in the inspected feed, menu, directory, nutrition, library, detail, progress, friends and post-dialog states. This is not a full WCAG certification.
- No supplied provider key appeared in checked internal API responses or distributable files. The client did not call either provider directly.

## Limits and changed files

GymFit restricts search offset to 1,000. Narrow the results with search and filters after the last supported page. Counts can change. Heatmaps depend on quota and network access. The test blocked third-party map tiles, so street tile rendering was not verified. Live discovery results and directions depend on the data available. The tests did not cover every filter, exercise variation, equipment substitution, business, opening rule or device. No existing customer database was supplied or modified and no site was published.

The changes are in docs/styles.css, docs/train.js, docs/directory.js, fitness.js, test/training.test.js, package.json, package-lock.json, README.md, SETUP.md and RELEASE.md. The existing Geoapify service, database and unrelated social features were retained.
