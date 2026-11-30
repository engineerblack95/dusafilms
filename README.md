# Dusafilms — Monorepo

Cinema-grade movie streaming platform, decoupled architecture:

- **Backend** — Django 5.2 + PostgreSQL + Django REST Framework, JSON API under `/api/v1/`
  (JWT auth via SimpleJWT). Legacy templates are retained but the HTML routes are not mounted.
- **Frontend** — React 19 + TypeScript 7 + Vite + Tailwind CSS 3 + TanStack Query +
  Zustand + React Hook Form/Zod + framer-motion. Premium cinema-style dark UI.

## Structure

```
dusafilms/
├── backend/                 # Django project (production-proven)
│   ├── dusa/                # settings.py, root urls.py, wsgi
│   ├── api/                 # DRF layer (Phase 2): views, serializers, urls
│   ├── accounts/ movies/ contact/ announcements/ analytics/
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env                 # local secrets (never commit)
│   └── .env.example         # template with every variable documented
├── frontend/                # React SPA (Phases 3–7)
│   ├── src/
│   │   ├── api/             # axios client + auth/movie functions
│   │   ├── components/      # ProtectedRoute, Logo, ui/ design system
│   │   ├── layouts/         # Sidebar, Mobile drawer/tabbar, PublicLayout
│   │   ├── pages/           # Home, MovieDetail, Watch, Search, Genres,
│   │   │                    # Watchlist, ContinueWatching, Profile, Login, Register
│   │   ├── store/           # authStore (JWT session), uiStore (sidebar)
│   │   └── styles/
│   ├── .env.example         # VITE_API_URL
│   └── tailwind.config.js   # design tokens (brand red, ink palette, glows)
├── render.yaml              # Render blueprint (backend + frontend + database)
└── README.md
```

## Local development

**Backend** (first time: create venv, `pip install -r requirements.txt`, copy
`.env.example` → `.env`, run all migrations):

```bash
cd backend
venv\Scripts\activate                                # Windows (or source venv/bin/activate)
python manage.py migrate
python manage.py runserver                           # → http://127.0.0.1:8000
```

**Frontend:**

```bash
cd frontend
npm install
copy .env.example .env.local                         # Windows (cp on unix)
npm run dev                                          # → http://localhost:5173
```

The Vite dev server proxies nothing — the SPA calls Django directly at
`VITE_API_URL` (default `http://127.0.0.1:8000/api/v1`). CORS for
`localhost:5173` is pre-configured when `DEBUG=True` and `CORS_ALLOWED_ORIGINS`
is unset.

The SPA uses one shared API error formatter: HTTP 429 responses become a plain
“Too many requests. Please wait … and try again.” message, and failed queries
render an accessible inline error state with a retry button instead of an empty
grid or toast-only failure.

**Health check:** `GET /health` (or `/health/`) returns JSON with DB status —
used by Render uptime monitoring.

## API overview (`/api/v1/`)

| Endpoint | Methods | Auth |
|---|---|---|
| `movies/`, `movies/{slug}/`, `movies/trending|new_releases|top_rated/` | GET | public |
| `movies/search/?q=` · `movies/search/?q=&category__slug=&ordering=` | GET | public |
| `categories/` | GET | public |
| `people/` · `people/{slug}/` | GET | public |
| `comments/?movie={slug}` · `comments/` | GET · POST | public · guest or user |
| `auth/register/` · `auth/token/` · `auth/token/refresh/` · `auth/me/` | POST/GET | public · JWT |
| `auth/token/cookie/` · `auth/token/cookie/refresh/` · `auth/token/cookie/logout/` | POST | public · cookie |
| `watch-later/` | GET/POST toggle | JWT |
| `ratings/` | GET/POST upsert | JWT |
| `progress/` | GET/POST/PATCH upsert | JWT |
| `notifications/` · `notifications/preferences/` | GET · GET/PATCH | JWT |
| `movies/{slug}/stream/` · `movies/{slug}/download/` | GET | JWT |
| `auth/settings/` | PATCH | JWT |
| `auth/password/` | POST | JWT |
| `auth/password/reset/request/` · `auth/password/reset/confirm/` | POST | public |
| `catalog/facets/` | GET | public |
| `announcements/`, `team/`, `contact/` | GET · POST | public |

`GET /auth/me/` stays read-only; `/settings` uses `PATCH /auth/settings/`
and `POST /auth/password/`, both JWT-protected and scoped to the current user.

Password reset links are signed with Django's token generator, emailed to the
address on file, and point at `FRONTEND_URL/reset-password`. They stop working
once the password changes. The request endpoint always returns the same
message, so accounts cannot be enumerated via the API.

Movie list/detail payloads include an additive `hero_url` alias: the dedicated
`backdrop` when present, otherwise the `thumbnail`. The existing `backdrop_url`
and `thumbnail_url` fields are unchanged.

`GET /api/v1/movies/search/?q=` remains Postgres full-text and relevance-ranked.
It now also accepts optional `category__slug` (alias `category`) and a
whitelisted `ordering` value; existing `q`-only callers see the same shape.

`GET /api/v1/movies/{slug}/` includes a `cast` array of real person credits
(`person_id`, `id`, `slug`, `name`, `role`, `character`, `order`, `photo_url`).
List payloads stay lightweight and omit it. Cast/crew are managed in Django
Admin through `Person` records and inline credits on each movie.

`GET /api/v1/people/` lists people with published credits; `GET /api/v1/people/{slug}/`
adds `bio` and a `credits` array (`movie_id`, `slug`, `title`, `thumbnail_url`,
`role`, `job`, `character`, `order`). Credits on unpublished movies are hidden.
Movie cast cards link to these profiles, which are also listed in the sidebar.

`GET /api/v1/notifications/` lists only the signed-in user's email delivery log
(`notification_type`, `status`, `sent_at`, movie/category labels). Raw delivery
error text is intentionally omitted. `GET /api/v1/notifications/preferences/`
lists followed genres with `receive_emails`; `PATCH` accepts `{category_slug,
receive_emails}`. Existing category subscribe/unsubscribe endpoints are unchanged.

New-movie emails are queued after the database transaction commits. They fire
when a published movie is added or first becomes published, honor each follow's
`receive_emails` flag, skip blank addresses, and suppress duplicates using the
existing delivery log. Watch/manage links use `FRONTEND_URL`; no deployed host
is hard-coded.

`movies/` supports `search`, `category__slug`, `genres__slug`, `release_year`,
`language`, `maturity_rating`, `ordering`, and `page` for the catalog grid.

Rate limits: anonymous 30 req/min, authenticated 120 req/min
(`THROTTLE_ANON_RATE` / `THROTTLE_USER_RATE` env-tunable).

## Production deployment (Render)

`render.yaml` at the repo root defines three things:
1. **PostgreSQL** database
2. **Web service** — Python, root dir `backend/`:
   - build: `pip install -r requirements.txt && python manage.py migrate --noinput && python manage.py createsu && python manage.py seed_starter_catalog && python manage.py collectstatic --noinput`
   - start: `gunicorn dusa.wsgi:application`
   - health check path: `/health`
   - required env vars: `DATABASE_URL` (from DB), `DJANGO_SECRET_KEY` (generated),
     `DEBUG=False`, `BREVO_API_KEY`, `DEFAULT_FROM_EMAIL`, `FRONTEND_URL`,
     `CLOUDINARY_URL`, `ADMIN_USERNAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD`,
     `CORS_ALLOWED_ORIGINS=https://<your-frontend-url>.<domain>`
   - `createsu` is idempotent: it creates the admin once from the env vars above
     and skips on later deploys, so no Render Shell is required.
   - `seed_starter_catalog` is idempotent and additive: it creates missing
     categories, movies, cast, team, and announcements, and only fills blank
     media fields. Content edited in the admin is never overwritten.
3. **Static site** — root dir `frontend/`:
   - build: `npm ci && npm run build`, publish path `dist`
   - env var: `VITE_API_URL=https://<your-backend-url>.onrender.com/api/v1`

> Use the root `render.yaml` blueprint. `backend/Procfile` and `backend/build.sh`
> are legacy helpers kept for existing dashboard services.

**Live deployment (Hobby workspace):**
- Frontend: `https://dusafilms.vercel.app`
- Alternative Render static site: `https://dusafilms-frontend.onrender.com`
- API: `https://dusafilms-api.onrender.com/api/v1`
- Health: `https://dusafilms-api.onrender.com/health`
- Database: free PostgreSQL in Oregon (expires after 30 days unless upgraded).

`vercel.json` proxies `/api/(.*)` to the live API, and the frontend uses the
same-origin `/api/v1` base on `*.vercel.app`. This keeps the refresh cookie
first-party and does not depend on the Vercel dashboard `VITE_API_URL` value.
Django must allow the Vercel host because the proxy forwards its `Host` header;
`ALLOWED_HOSTS` on Render includes `dusafilms.vercel.app` and `.vercel.app`.
Render/static builds still use `VITE_API_URL` as before.

**Deploy checklist:**
- [x] Set `CORS_ALLOWED_ORIGINS` on the backend to the deployed frontend URL
- [x] Set `FRONTEND_URL` on the backend to the deployed frontend origin (emails use it)
- [x] Set `VITE_API_URL` on the frontend to the deployed backend URL
- [x] Verify `/health` returns `{"status": "ok", "database": true}`
- [x] Create the admin with the idempotent `createsu` bootstrap (no Render Shell)
- [x] Add `CLOUDINARY_URL` for uploads/playback
- [x] Add `BREVO_API_KEY` and `DEFAULT_FROM_EMAIL` for real email delivery
- [x] Seed the additive starter catalogue (`python manage.py seed_starter_catalog`)

## Security notes / tradeoffs

- Access tokens remain in `localStorage` for fast hydration; the 30-day refresh
  token now lives in an httpOnly cookie via `/auth/token/cookie/`. Legacy token
  routes remain unchanged. Logout clears the cookie, but server-side blacklisting
  is not enabled, so a copied cookie stays valid until it expires.
- Strict MIME sniffing and clickjacking headers are enabled; media is served
  from object storage, so they do not interfere with playback.
- Movie detail payloads keep the legacy `hls_url`/`download_link` field names but
  always return `null`; watermarked playback comes only from the authenticated
  `/movies/<slug>/stream/` endpoint and signed files from `/download/`.

## Known limitations (honest list)

- **Playback** — HLS and signed downloads are served from Cloudinary with a
  baked watermark. DRM and per-title encryption are still absent.
- Premium billing and entitlements are not implemented; `/premium` is an informational page that separates features available today from planned perks.
- Cast/crew are admin-managed; the seeded catalogue includes starter profiles,
  and new titles depend on admin-entered credits.
- Dedicated backdrop art is supported via `hero_url`. Seeded titles include
  backdrops; titles added later may fall back to their thumbnail.
- Search uses Postgres full-text ranking with optional category/order filters;
  typo tolerance and per-option facet counts are not implemented yet.
