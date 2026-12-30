# Gym Mates

**Train. Connect. Share. Stay Motivated.**

Gym Mates is a social fitness and workout journal designed to help athletes and fitness enthusiasts share their training progress, connect with others, discover gyms and find inspiration for their next workout.

## 🌐 Live Application

**[🚀 Launch Gym Mates](https://gym-mates-ok2e.onrender.com/)**

The full application is deployed on Render and accessible directly through your browser. No installation is required.

- Create your own account.
- Share workouts and training progress.
- Connect with other fitness enthusiasts.
- Discover exercises and nearby gyms.
- Explore personalised training features.
- Receive daily motivational quotes.

**Live website:** https://gym-mates-ok2e.onrender.com/

**Source code:** [GitHub Repository](https://github.com/Maruf508/gym-mates)

> The hosted application may take a little longer to load after a period of inactivity. External API features depend on service availability and configured credentials.

## 📖 About the Project

Gym Mates originally began as a university coursework project built using JavaScript, Express and MongoDB.

This updated portfolio edition expands on the original concept with a redesigned interface, SQLite database integration, improved photo processing, private bookmarks, social networking features, external API integrations and automated testing.

The project demonstrates practical full-stack development, REST API integration, authentication, database management, responsive web design and cloud deployment.

## ✨ Key Features

### Community and Social Networking

- Browse a community fitness feed.
- Filter posts by activity, author, tag, search term or date.
- Create, edit and delete workout posts.
- Upload workout photos.
- Follow other athletes.
- Like, comment on and save favourite posts.
- Personalise your profile with a display name and biography.
- View your posts and follower count.

### Training and Fitness

- Explore exercises through the GymFit API integration.
- Configure personal training preferences.
- Discover workout ideas and training guides.
- Access fitness calculators and training tools.
- Explore AI-powered fitness coaching when configured.
- Access original offline starter exercise guides.

### Gym Discovery

- Search gyms by country, city or postcode.
- Discover nearby gyms using Geoapify.
- Explore the built-in central London gym directory.
- Recommend and rate gyms.
- Share workout posts from gym pages.
- Access Google Maps search links.

Live gym search results depend on external API coverage and availability. Users should verify addresses before visiting or recommending locations.

### Friends and Messaging

- Send and accept friend requests.
- Exchange messages after mutual friend acceptance.
- View conversation history.
- Receive conversation updates automatically in server mode.

Messages are restricted to participants through the application but are stored unencrypted in SQLite. Removing a friend prevents new messages while retaining conversation history.

### Music and Motivation

- Share public Spotify, Apple Music and YouTube playlist links.
- Discover community music recommendations.
- Receive daily motivational quotes through API Ninjas.
- Access offline motivational prompts when external services are unavailable.

Audio playback remains on the original music provider's website.

### User Experience

- Responsive interface.
- Light and dark themes.
- Locally bundled Manrope font.
- Private saved posts.
- Processed workout photo uploads.
- Browser-based offline demonstration.

## 🛠️ Technology Stack

| Technology | Purpose |
| --- | --- |
| HTML5 | Frontend structure |
| CSS3 | Styling and responsive design |
| Vanilla JavaScript | Client-side functionality |
| Node.js | Backend runtime |
| Express.js | Web server and REST API |
| SQLite | Database and persistent data storage |
| GymFit API | Exercise and fitness information |
| Geoapify API | Gym and location discovery |
| API Ninjas | Motivational quotes |
| OpenAI API | Optional AI fitness coaching |
| GitHub Actions | Automated testing |
| Render | Cloud hosting and deployment |

## 🚀 Ways to Use Gym Mates

### Option 1 — Live Website (Recommended)

Visit the deployed application:

**[https://gym-mates-ok2e.onrender.com/](https://gym-mates-ok2e.onrender.com/)**

Create an account to explore the full application, including community features and configured server-side integrations.

No local installation is required.

### Option 2 — Run Locally

#### Prerequisites

- Node.js 24.15 or later
- npm
- Git
- API keys for optional external integrations

#### Installation

Clone the repository:

```sh
git clone https://github.com/Maruf508/gym-mates.git
cd gym-mates
```

Install the dependencies:

```sh
npm ci
```

Copy `.env.example` to a new file named `.env`.

Configure the required environment variables and start the application:

```sh
npm start
```

Open the application in your browser:

[http://localhost:8080](http://localhost:8080)

Select **Create account** to register and publish your first workout post.

The example community members do not have login credentials. To test social interactions, create a second account using a private browser window.

### Option 3 — Offline Browser Demo

Download the repository and open [docs/index.html](docs/index.html) in a modern browser.

The offline demo:

- Requires no installation.
- Requires no account or password.
- Starts with the fictional Alex Morgan profile.
- Supports example posts, follows and saved content.
- Stores changes locally in your browser.
- Can be reset using the Reset option in the More menu.

The offline demo does not connect to the shared server database or live server-side API integrations.

## 🔑 Environment Variables

Gym Mates supports optional external services through server-side environment variables.

Create a private `.env` file beside `server.js` when running locally, or configure the variables through your hosting provider.

| Variable | Description |
| --- | --- |
| `GYMFIT_API_KEY` | Exercise and fitness data |
| `GEOAPIFY_API_KEY` | Live gym and location discovery |
| `API_NINJAS_KEY` | Daily motivational quotes |
| `OPENAI_API_KEY` | AI-powered fitness coaching |
| `NODE_ENV` | Application environment |
| `HOST` | Server binding address |
| `PORT` | Application port |
| `SEED` | Enable or disable example community content |

### API Providers

- [GymFit API](https://www.gymfit-api.com/)
- [Geoapify](https://www.geoapify.com/)
- [API Ninjas](https://api-ninjas.com/)
- [OpenAI API](https://platform.openai.com/)

Never commit API keys or your private `.env` file to GitHub. Keep all credentials in local environment files or secure hosting environment settings.

External integrations may require separate subscriptions or usage credits.

See [SETUP.md](SETUP.md) for detailed configuration instructions.

## 💬 Daily Motivation

Gym Mates provides motivational content through both online and offline modes.

The static demonstration rotates original motivational prompts by UTC day without requiring an API key.

The Node.js application supports live quotes through API Ninjas.

- Daily quotes are cached until midnight UTC.
- Refresh requests use a 15-second cache.
- Alternative quote endpoints can be used when the daily endpoint fails.
- Offline prompts remain available when credentials are missing or external services are unavailable.

Only the quote text and author are returned to the client.

See [API Ninjas Quotes](https://api-ninjas.com/api/quotes) for additional information.

## 🏗️ Application Architecture

Gym Mates uses a frontend built with HTML, CSS and vanilla JavaScript, supported by a Node.js and Express backend.

```text
User Browser
     |
     v
HTML / CSS / JavaScript
     |
     v
Node.js + Express Server
     |
     +-- SQLite Database
     |
     +-- GymFit API
     |
     +-- Geoapify API
     |
     +-- API Ninjas
     |
     +-- OpenAI API
```

The shared [community.js](docs/community.js) module provides common feed rules for both the offline demonstration and full application.

In server mode, Express identifies users through session cookies and validates ownership before allowing account-specific changes.

SQLite stores accounts, session digests, image data and community information in separate tables. Post and image changes are committed together.

### REST API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/state` | Retrieve community content and account-specific information |
| POST | `/api/auth` | Register or sign in |
| POST | `/api/logout` | Invalidate the current session |
| POST | `/api/change` | Update profiles, posts, comments, likes, follows or saves |
| GET | `/api/photos/:id` | Retrieve a processed public photo |

## 🔒 Security and Privacy

The application includes several security and privacy measures:

- Salted scrypt password hashing.
- HTTP-only session cookies.
- Seven-day session expiration.
- Secure cookies in production.
- Server-side ownership and permission checks.
- Custom header and same-site cookie requirements for write operations.
- Image content validation.
- JPEG, PNG and WebP image support.
- Maximum image upload size of 5 MiB.
- Maximum image resolution of 16 megapixels.
- Conversion of still images to WebP.
- Removal of original image metadata.
- Server-side storage of API credentials.

Posts, photos, comments, follows and likes are public. Saved posts are private.

This is a portfolio application rather than a production-scale social network. Users should avoid uploading sensitive personal information.

## ☁️ Cloud Deployment

### Render — Full Application

Gym Mates is hosted on Render:

**[Launch the live application](https://gym-mates-ok2e.onrender.com/)**

The Node.js web service provides the frontend, backend, database access and configured external API integrations.

Typical deployment configuration:

| Setting | Value |
| --- | --- |
| Runtime | Node.js |
| Branch | main |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Host | `0.0.0.0` |
| Environment | production |

API credentials are configured through Render's secure environment variable settings.

The application uses SQLite, with data stored in:

```text
data/gym.sqlite
```

Persistent storage is required to retain database records across service restarts and deployments. Without persistent storage, user accounts and community data may be lost.

### GitHub Pages — Static Demonstration

The project also supports static hosting through GitHub Pages.

Publish the `/docs` directory from the `main` branch and preserve all relative asset paths.

GitHub Pages supports the offline demonstration only. It does not provide the Node.js backend, shared accounts, SQLite database or server-side API integrations.

## 🧪 Automated Testing

Run the test suite locally:

```sh
npm test
```

The tests use a temporary in-memory database and cover:

- Account registration and authentication.
- Author permissions.
- Private saved posts.
- Follow and like toggles.
- Input validation.
- Image processing.
- Session revocation.

GitHub Actions runs the same test command on pushes and pull requests.

See [RELEASE.md](RELEASE.md) for release checks.

## 📈 Future Improvements

Potential improvements for future releases include:

- Feed pagination.
- Community moderation and reporting.
- Account recovery.
- Storage quotas.
- Improved operational monitoring.
- Additional privacy controls.
- Improved scalability.
- Production deployment and database enhancements.

Gym Mates is currently designed as a small, single-process portfolio application. Additional safeguards and infrastructure should be implemented before opening registration at scale.

## 📚 Documentation

- [Setup and Integration Guide](SETUP.md)
- [Release Checks](RELEASE.md)
- [Offline Browser Demo](docs/index.html)
- [Source Code](https://github.com/Maruf508/gym-mates)
- [Live Application](https://gym-mates-ok2e.onrender.com/)

## 🙏 Credits

- Exercise information provided by [GymFit](https://www.gymfit-api.com/).
- Gym discovery powered by [Geoapify](https://www.geoapify.com/).
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- Motivational quote integration provided by [API Ninjas](https://api-ninjas.com/).
- Optional AI integration powered by [OpenAI](https://openai.com/).
- Manrope font and i18n-iso-countries licence notices are included in the `docs` directory.

See [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) before wider deployment.

All example accounts, comments and workouts are fictional. The six workout photographs in [docs/images](docs/images) are AI-generated illustrations.

## 👨‍💻 Author

**Maruf**

Developer and creator of Gym Mates.

- GitHub: [Maruf508](https://github.com/Maruf508)
- Project: [Gym Mates Repository](https://github.com/Maruf508/gym-mates)
- Live Application: [Gym Mates on Render](https://gym-mates-ok2e.onrender.com/)

---

**Gym Mates — Bringing fitness, technology and community together.**

If you find this project interesting, consider giving the repository a ⭐ on GitHub.
