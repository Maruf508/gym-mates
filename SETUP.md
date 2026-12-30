# Gym Mates · Setup and release notes

## Which version to open

| Mode | What to expect |
| --- | --- |
| Standalone HTML or GitHub Pages from docs | No registration or requests to a quote service. Sample social activity, private browser journal, starter exercises, local planning, local calculators and rotating daily prompts. The central London sketch and five UK sample searches work offline. Other areas, live searches and linked sites need internet access. |
| Node server with no keys | Shared accounts, SQLite, friends, chat and the same starter tools. |
| Node with API_NINJAS_KEY | Live daily and random quotes. The server falls back to local prompts on interruptions. |
| Node with GYMFIT_API_KEY | Authenticated exercise search, filters, substitutions, maps, muscle search, detail views and the four supported calculators. |
| Node with OPENAI_API_KEY and GYMFIT_API_KEY | Optional server-side OpenAI Responses integration with an exercise search tool. Enable personalisation in Train → Settings. |
| Node with GEOAPIFY_API_KEY | Live location suggestions, gym discovery, pagination and details |

## Run locally

1. Install Node.js 24.15 or newer. Extract the ZIP and open a terminal in the folder containing package.json.
2. Copy .env.example to .env. In PowerShell use `Copy-Item .env.example .env`. On macOS or Linux use `cp .env.example .env`. Paste just the keys you want to use after the equals signs, with no trailing backslashes. Do not commit .env.
3. Run `npm ci`, then `npm test`, then `npm start`. Open [Gym Mates](http://127.0.0.1:8080). Sign in → Create account. The SQLite file and tables are created automatically. Restart after editing the environment.
4. For an administrator, register your account on a private installation first, stop the server and set ADMIN_HANDLE to that account’s lowercase handle. Restart and go to Train → Admin. An unregistered handle reserved in the environment cannot sign up. Leave blank to disable administration.

The standard local URL must be HTTP on the loopback interface unless you configure TLS. If a network requires an HTTP proxy, configure the appropriate proxy variables and NODE_USE_ENV_PROXY=1. On a restricted network allow outbound HTTPS to the services you enable. Do not disable TLS verification.

## Deployment

For GitHub Pages choose the main branch and /docs folder. Everything under docs is public. No shared credentials ship in the demo. Only enter a personal Coach key on a trusted copy. To host the complete application, use a Node host with HTTPS and persistent storage mounted at data. Set HOST=0.0.0.0, NODE_ENV=production, service keys as private host secrets, and the host-assigned PORT. Run npm ci and npm start. Use one instance and back up SQLite before upgrades. Existing SQLite accounts and posts are retained. The automatic additive migration creates fitness, meter and flags tables when absent. No MongoDB import is performed.

## What to try

- Home → share a post. Gym association is optional and limited to posting from a specific gym. More → Gyms → browse the central London snapshot, or select country, enter a postcode and choose Search.
- Train → Settings → choose an activity goal, experience, duration, split, equipment and days. Use comma-separated equipment names such as Dumbbell, Bench. Bodyweight is always available. Confirm the adult safety and storage choices if applicable.
- Workout → Build my plan → open an exercise to read its guide → Replace or Log set. Finish session records the session separately. Settings changes reset the routine. Selecting a split uses a repeating weekly rotation.
- Library → search or load provider filters. The star saves a movement. Select a movement for steps, alternatives and the live map. Select a muscle for related exercises.
- Calculators → select units and enter adult sample values. Local estimates use BMI, Mifflin–St Jeor, activity multipliers of 1.375, 1.56, 1.64 and 1.82 and the Devine reference. GymFit accepts different inputs, particularly height alone for IBW. Estimates may differ. Do not treat these numbers as a prescribed target.
- Nutrition → enter meal values manually. Totals and example macro split are application calculations. Progress → record check-ins. Private images require consent, are resized and are stored with the journal. Export periodically. A full journal is limited to 3 MB on the server and subject to browser quota in demo mode.
- Training data export and erasure are under Train → Settings. Social and account data are separate. The demo is local to a browser and unsuitable for private data on shared devices. Server journal data and friend messages are not encrypted at rest by the application.

## Directory and Coach setup

Set GEOAPIFY_API_KEY in the private .env file. GEOAPIFY_BASE_URL defaults to https://api.geoapify.com and GEOAPIFY_DAILY_LIMIT defaults to 3000. Set a smaller budget for shared keys. Restart the server. Select More → Gyms. Enter a location and optionally a brand. The radius applies to coordinates and postcodes. City searches try the boundary first. Browser location needs permission and HTTPS or localhost. Use the server for worldwide discovery. The static demonstration includes only a dated UK sample.

Details and searches use the same rate-limited POST /api/gyms/search route. JSON input can contain place and cc, coordinates and radius, or a detail ID. Proxied results are held in memory for 15 minutes. Daily consumption estimates survive restarts. For alternative map tiles edit tileUrl in docs/directory.js and the image policy in server.js. See RELEASE.md for tests and limitations.

Train → Coach accepts a personal OpenAI key when no server coach is enabled. For a trusted local copy only. The key stays in tab memory and is sent directly to OpenAI. Disconnect or reload to clear it. Your chat is saved with the journal. Model verification uses a model read request and each question uses a Responses request capped at 700 output tokens. Billing varies with usage. For a hosted app prefer the server configuration. The connection, reply and disconnect flow was tested with a simulated provider.

## Providers and cost

- [GymFit docs](https://api.gymfit-api.com/docs) and [terms](https://www.gymfit-api.com/terms). Exercise data by [GymFit (gymfit-api.com)](https://www.gymfit-api.com). Free plan at review included 1,000 monthly requests, 30 per minute. A plan build can require several lookups. The app uses the official REST origin and server-side tool calling. Exercise records stay transient. Workout references use IDs and names. Cache lifetime is 50 minutes or 24 hours for heatmaps. Search suggestions are debounced. Provider errors and retry windows are handled without bypassing limits.
- [API Ninjas](https://api-ninjas.com/api/quotes) uses your account quota. [OpenAI API](https://openai.com/api/pricing/) requires separate usage billing. The app sets store=false for model requests. With consent it sends the question, recent conversation and selected training preferences. Do not include health details in chat. The preview runs locally. With GymFit configured, Calculate sends age, formula sex, activity, rounded height and weight through the server for four calculator requests. Saving is optional. Goals and macro calculations remain local unless you save them. Hosting and storage may cost extra. No audio or streaming subscriptions are bundled.
- See [NIDDK](https://www.niddk.nih.gov/bwp) and [NHS exercise safety](https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/). These tools are general fitness aids for healthy adults. Stop if exercise causes pain. Seek qualified advice about medical limitations.

## Verification and limits

Node tests cover social permissions, image handling, credentials, training privacy, unit conversion, quota errors and simulated model tool calls. Browser checks covered mobile and desktop, starter and live server paths, journal reload, home and gym plans, exercise replacement, quotes, a heatmap, search and calculators. The full provider catalogue and every device or filter combination were not tested.

This is a portfolio release, not a production clearance. The AI conversation path was tested with a simulated model only. The saved programme uses rule-based selection and conservative templates. AI can discuss plans and return cards but cannot silently alter your routine. Free-text exclusions are simple matches. The planner blocks disclosed limitations instead of attempting clinical adaptations. The app does not verify space, fitness or medical suitability.

Remaining work includes richer adjustment of training intensity, interactive inline chat charts, proactive notifications, personalised dietary prescriptions, food lookup, body fat and maximum lift estimates, full account deletion and recovery, moderated abuse reporting, encrypted storage, robust backup restoration, individual retention policies, AI cost reconciliation and deployment-specific privacy and load testing. The admin view reports counts, provider usage and switches rather than a billing ledger. No public deployment is included.
