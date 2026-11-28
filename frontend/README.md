# DusaFilms frontend

React 19 + TypeScript + Vite SPA for the DusaFilms JSON API. It consumes the
Django backend at `VITE_API_URL` (default `http://127.0.0.1:8000/api/v1`).

## Scripts

```bash
npm install
npm run dev      # http://localhost:5173 (strict port)
npm run lint     # Oxlint
npm run build    # tsc -b && vite build -> dist/
npm run preview  # serve the production build locally
```

On Windows use `npm.cmd` in PowerShell.

## Environment

Copy `.env.example` to `.env.local`. Production deploys set `VITE_API_URL` to
the backend service URL, for example `https://dusafilms-api.onrender.com/api/v1`.
Cloudinary variables are only needed for constructing public asset URLs on the
client; the backend owns uploads and signing.

## Structure

- `src/api/` — axios client, JWT refresh, auth/movie/notification calls
- `src/components/ui/` — shared buttons, cards, rows, toasts, error states
- `src/hooks/` — TanStack Query hooks
- `src/layouts/` — public shell, sidebar, mobile navigation
- `src/pages/` — routed screens (catalog, detail, watch, auth, settings, about, premium)
- `src/store/` — Zustand auth/UI state
- `src/lib/` — API error formatting, Cloudinary helpers, toast store

The player chunk is lazy-loaded at `/watch/:slug`; heavy vendor libraries are
split into their own long-lived chunks in `vite.config.ts`.
