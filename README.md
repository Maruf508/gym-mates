# Gym Mates

A social workout journal for sharing training updates, following other athletes and finding ideas for the next session.

I built the first version for university coursework using JavaScript, Express and MongoDB. This portfolio edition keeps the original idea and adds two ways to try it, a redesigned feed, photo processing, private bookmarks and automated tests.

## Run the full application

Start with the server for live search. Copy `.env.example` to `.env`, set `GYMFIT_API_KEY` and `GEOAPIFY_API_KEY`, then run `npm ci` and `npm start` with Node.js 24.15 or later. Open [Gym Mates](http://127.0.0.1:8080) and create an account for Train. To test the live site use this address, as directly opening the HTML enters the old offline mode. See [release checks](RELEASE.md).

## Other ways to try it

**Browser demo** — Open [docs/index.html](docs/index.html) locally in a modern browser after downloading the repository. No installation or account is required. Start as Alex Morgan, follow another member, post a workout and open More for Following and Saved. Reset in More restores the examples. Changes are stored in this browser only. Use sample photos and avoid personal information.

**Full application** — Install Node.js 24.15 or newer. From the project root run the following commands.

```sh
npm ci
npm test
npm start
```

Visit [localhost on port 8080](http://127.0.0.1:8080). Choose **Create account** to publish a post. The example members have no login credentials. Try a second account in a private window to test following and commenting. Reload to see changes from another browser.

## Training and integration guide

See [SETUP.md](SETUP.md) for live services, account setup, deployment, tests and known limits. Start in Train → Settings, confirm your preferences and open Workout. Exercise data by [GymFit (gymfit-api.com)](https://www.gymfit-api.com). The offline library contains separate, original starter guides.

## Features

- Browse the community feed or filter it by activity, author, tag, search term or date order.
- Write and edit workout updates, attach photos and delete your own posts.
- Follow people, like posts, save favourites and join conversations.
- Personalise a display name and bio. Find your posts and follower count on your profile.
- Switch between light and dark themes with the moon icon. Manrope is bundled locally.
- Search gyms by country and postcode prefix, submit a recommendation, rate it and post from the gym page. Try the built-in central London directory or search for a city or postcode. Community ratings come from members.
- For live discovery, enter a full postcode and choose **Search**. This optional action sends the search to Geoapify through the Node server. Results depend on coverage and availability. Check the address before recommending a result. The Google Maps link is a separate search.
- Send friend requests and chat after mutual acceptance. The demo includes a conversation with Nina and an incoming request from Sam. In server mode open chats check for updates every four seconds. Refresh Friends for new requests. Messages are restricted to participants via the app and are stored unencrypted in SQLite. Removing a friend stops new messages and retains the history.
- Share public Spotify, Apple Music or YouTube playlist URLs and like recommendations. Starter cards link to Spotify searches. Audio stays on the provider’s site.

## Daily motivation

The static demo rotates original prompts by UTC day and works offline. Quotes require no browser key. Live quotes are available in the Node application. For API Ninjas in the Node version, create a private file called `.env` beside `server.js` before running `npm start`. Set `API_NINJAS_KEY=your_new_key_here` or use the host’s secret settings. Keep this value out of docs, commits and screenshots.

The server caches the daily quote until midnight UTC. Refresh requests a random quote with a 15-second cache. If the daily endpoint fails, the server can supply a quote from the general endpoint. Missing credentials or outages leave the local collection available. The server sends only quote text and author to the client. See [API Ninjas Quotes](https://api-ninjas.com/api/quotes).


All example accounts, comments and workouts are fictional. The six workout photos in [docs/images](docs/images) are AI-generated illustrations.

## Architecture

The frontend uses HTML, CSS and vanilla JavaScript. [community.js](docs/community.js) shares the feed rules between the demo and server. In full mode Express identifies the account from a session cookie and checks ownership on the server. SQLite keeps accounts, session digests, image bytes and a community JSON snapshot in separate tables. Changes to posts and their images commit together.

| Route | Purpose |
| --- | --- |
| GET /api/state | Public community content and the current account’s own saves, friendships and messages |
| POST /api/auth | Register or sign in |
| POST /api/logout | Invalidate the current session |
| POST /api/change | Update profiles, posts, comments, likes, follows or saves |
| GET /api/photos/:id | Read a processed public photo |

Passwords use salted scrypt. Session cookies are HTTP-only, expire after seven days and use Secure in production. Writes require a custom header and same-site cookies. The server checks JPEG, PNG and WebP content, limits files to 5 MiB and 16 megapixels, and converts still images to WebP without retaining the original file or its metadata.

## Hosting options

For a static GitHub Pages demo, publish the **/docs** directory of the main branch. Keep the relative asset paths intact. Only the sandbox runs there. The demo never asks for passwords.

For shared accounts, run the Node app separately with persistent storage. Defaults are HOST=127.0.0.1 and PORT=8080. Set HOST=0.0.0.0 only when the hosting environment requires it. Use HTTPS with NODE_ENV=production. Set SEED=0 before first start to omit the example community. Data lives in data/gym.sqlite relative to the working directory. Keep the whole data directory private and backed up. No key is required for local prompts. Review [map tile usage](https://operations.osmfoundation.org/policies/tiles/) and your Geoapify limits before wider deployment.

This is a small, single-process portfolio application. The full feed is loaded at once. Before opening registration at scale, add pagination, moderation and reporting, storage quotas, account recovery and operational monitoring. Review rate limits for your proxy setup. Posts, photos, comments, follows and likes are public.

## Tests

Run `npm test` for the Node test suite against a temporary in-memory database. It checks account handling, author permissions, private saves, follow and like toggles, input validation, image processing and session revocation. GitHub Actions runs the same command on pushes and pull requests.

## Credits

Gym discovery is [powered by Geoapify](https://www.geoapify.com/). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). See docs/osm.txt for credits. Manrope and i18n-iso-countries licence notices are in docs.

## Author

[Maruf](https://github.com/Maruf508) · Developer of Gym Mates.
