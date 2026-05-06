# Group4 Events

A full-stack event-discovery and RSVP platform. Users can register, browse community events on an interactive map, RSVP to events, comment, and manage events they create. Built as a Fullstack Academy capstone project and refactored into a production-ready application deployed on Render.

> **Live demo:** _add your Render URL here once deployed_
>
> **Test account:** _create one via the Register page_

---

## What it does

Group4 Events helps people find what's happening near them. Open the home page and an interactive Leaflet map drops a pin for every published event. Click a pin to preview the event, jump into the detail page to RSVP, or post a comment. Logged-in users can publish their own events with a title, category, address (auto-geocoded), date, capacity cap, photo, and description; creators can edit or delete their events and the platform emails everyone who's RSVP'd when something changes. Forgotten passwords are recoverable through a 6-digit OTP emailed to the registered address.

## Screenshots

_Add screenshots after first deploy. Suggested shots:_

- `docs/screenshot-home.png` — home page map with event pins
- `docs/screenshot-event.png` — single event detail with RSVP and comments
- `docs/screenshot-create.png` — create-event form
- `docs/screenshot-profile.png` — user profile listing created events and RSVPs

## Tech stack

| Layer        | Stack                                                                 |
| ------------ | --------------------------------------------------------------------- |
| Frontend     | React 18, Vite, React Router 6, Redux Toolkit + redux-persist, axios  |
| Maps         | react-leaflet on free OpenStreetMap tiles (no API key required)       |
| Backend      | Node.js 18, Express 4, helmet, express-rate-limit, zod validation     |
| Auth         | JWT (jsonwebtoken) with bcryptjs password hashing                     |
| Database     | PostgreSQL via Prisma ORM                                             |
| Email        | Nodemailer over SMTP (Gmail-compatible; optional)                     |
| Image upload | Cloudinary (optional; falls back to default banner if not configured) |
| Geocoding    | OpenStreetMap Nominatim                                               |
| Deployment   | Render (Web Service + Static Site + managed Postgres)                 |

## Architecture

```
                                ┌──────────────────────────┐
                                │  Browser (React + Vite)  │
                                │  Static site on Render   │
                                └──────────────┬───────────┘
                                               │  HTTPS / JWT
                                               ▼
┌──────────────┐   Prisma   ┌──────────────────────────────────────┐
│  Postgres    │◄──────────►│  Express API (Render Web Service)    │
│  (Render)    │            │  helmet · rate limit · zod · CORS    │
└──────────────┘            └──┬────────────┬────────────┬─────────┘
                               │            │            │
                               ▼            ▼            ▼
                          Cloudinary    SMTP / Gmail   Nominatim
                          (image CDN)   (transactional) (geocoding)
```

The API and web client are deployed as **separate Render services** so the frontend can be cached on Render's CDN while the backend scales independently. Both are described declaratively in [`render.yaml`](./render.yaml).

### Why these choices

- **Prisma + Postgres** because schema changes are versioned via migrations, and Postgres is well supported on Render's free tier.
- **react-leaflet over Google Maps** to avoid requiring a billable API key — anyone can clone the repo and have a working demo.
- **Redux Toolkit + redux-persist** so the JWT survives page reloads without rolling our own storage layer.
- **zod** for request validation: a single schema declaration produces both runtime checks and helpful error messages.
- **Two services + managed DB** so the deploy is a one-click Blueprint and infra config is in version control.

## Project layout

```
.
├── Client/                 React + Vite frontend
│   ├── src/
│   │   ├── components/     UI components (UserComponent/* are pages)
│   │   ├── features/auth/  Redux auth slice
│   │   ├── lib/api.js      Central axios client (auto-attaches JWT)
│   │   ├── store.js        Redux store with redux-persist
│   │   └── main.jsx
│   ├── public/_redirects   SPA fallback for static hosting
│   ├── .env.example
│   └── package.json
├── Server/                 Express API
│   ├── api/
│   │   ├── index.js        Mounts /users /events /rsvp /geocode
│   │   ├── users.js        Register, login, OTP password reset
│   │   ├── events.js       CRUD + comments
│   │   ├── rsvp.js         Join, list, cancel
│   │   ├── geocode.js      Nominatim wrapper with rate limiting
│   │   ├── authMiddleware.js
│   │   ├── validate.js     zod request validation helper
│   │   ├── prisma.js       Shared PrismaClient singleton
│   │   ├── cloudinary.js   Optional image upload
│   │   ├── email.js        Optional transactional email
│   │   └── config.js       Env validation
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── .env.example
│   ├── server.js
│   └── package.json
├── render.yaml             One-click Render Blueprint
├── .gitignore
└── README.md
```

## Local setup

### Prerequisites

- Node.js 18+
- A Postgres database (local install, Docker, or a free Render Postgres)

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/group4events.git
cd group4events

# install API + client deps
(cd Server && npm install)
(cd Client && npm install)
```

### 2. Configure environment

```bash
cp Server/.env.example Server/.env
cp Client/.env.example Client/.env
```

Edit `Server/.env` and set at minimum:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/group4events"
JWT_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")"
CLIENT_ORIGIN="http://localhost:5173"
```

`Client/.env` ships with a sensible default pointing at `http://localhost:3000/api`.

### 3. Migrate the database

```bash
cd Server
npx prisma migrate deploy
```

### 4. Run

```bash
# terminal 1 - API on :3000
cd Server && npm run dev

# terminal 2 - client on :5173
cd Client && npm run dev
```

Open <http://localhost:5173>.

## Deploying to Render

The entire stack is described in [`render.yaml`](./render.yaml). To deploy:

1. Push this repo to GitHub.
2. In the Render dashboard click **New → Blueprint**, pick this repo, and approve the resources Render proposes.
3. Render will provision the Postgres database first, then build and deploy the API service and the static site in parallel.
4. After the first deploy, fill in the values that the blueprint left blank in each service's **Environment** tab:
    - **API service:** `JWT_SECRET`, `CLIENT_ORIGIN` (the static-site URL), `APP_URL` (also the static-site URL), and any optional SMTP / Cloudinary keys.
    - **Static site:** `VITE_API_URL` set to `https://<your-api>.onrender.com/api`.
5. Trigger a manual redeploy on the static site so the new `VITE_API_URL` is baked into the bundle.

The `/healthz` endpoint is wired into Render's health-check path so the API only goes live once it's accepting requests.

## Security notes

This refactor focused on hardening the original capstone for production hosting. Highlights:

- Helmet sets sensible default security headers; CORS is restricted to a configured allowlist.
- All inputs are validated with zod before they hit Prisma.
- Login, register, and OTP endpoints are rate-limited via `express-rate-limit`.
- Passwords are hashed with bcryptjs at cost 12; OTPs are 6-digit codes hashed before persistence and burned after a successful verification.
- `/api/users/otpgen` always returns the same response whether or not the email exists, to prevent account enumeration.
- Login uses a constant-time bcrypt compare against a dummy hash on missing users, to flatten timing differences.
- Event update / delete and user update / delete now check that `req.user.id === resource.CreatorId` (the original code allowed any authenticated user to mutate any record).
- Secrets are never hardcoded — all SMTP, Cloudinary, JWT, and DB values come from environment variables.
- The body-parser limit was reduced from 50 MB to 5 MB to close a trivial DoS vector.
- The Nominatim integration sends a descriptive User-Agent and is rate-limited so we stay within the upstream's policy.

## API summary

| Method | Path                       | Auth      | What it does                       |
| ------ | -------------------------- | --------- | ---------------------------------- |
| POST   | `/api/users/register`      | public    | Create an account                  |
| POST   | `/api/users/login`         | public    | Exchange credentials for a JWT     |
| POST   | `/api/users/otpgen`        | public    | Email a reset code                 |
| POST   | `/api/users/otpverify`     | public    | Verify code, get a reset JWT       |
| PUT    | `/api/users/reset/password`| bearer    | Change password                    |
| GET    | `/api/users/:id`           | bearer    | Read user (limited unless self)    |
| PUT    | `/api/users/:id`           | self only | Update user                        |
| DELETE | `/api/users/:id`           | self only | Delete user                        |
| GET    | `/api/events`              | public    | List events                        |
| GET    | `/api/events/:id`          | public    | Read event with RSVPs + comments   |
| POST   | `/api/events`              | bearer    | Create event                       |
| PUT    | `/api/events/:id`          | creator   | Update event                       |
| DELETE | `/api/events/:id`          | creator   | Delete event                       |
| POST   | `/api/events/:id/comment`  | bearer    | Comment on an event                |
| POST   | `/api/rsvp/:eventId`       | bearer    | Join an event                      |
| GET    | `/api/rsvp`                | bearer    | List my RSVPs                      |
| DELETE | `/api/rsvp/:eventId`       | bearer    | Cancel my RSVP                     |
| GET    | `/api/geocode?address=`    | public    | Geocode an address (rate limited)  |
| GET    | `/healthz`                 | public    | Liveness check for Render          |

## License

ISC. Originally built as a Fullstack Academy capstone by Group 4.
