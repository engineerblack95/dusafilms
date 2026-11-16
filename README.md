# Dusafilms — Monorepo

Cinema-grade movie streaming platform. **Backend:** Django 5.2 + PostgreSQL (REST API via DRF).
**Frontend:** React 18 + TypeScript + Vite (new, replaces the HTML template UI).

## Structure

```
dusafilms/
├── backend/    # Django project (existing, production-proven)
│   ├── dusa/           # project settings & root urls
│   ├── accounts/ movies/ contact/ announcements/ analytics/   # apps
│   ├── manage.py
│   ├── requirements.txt
│   └── .env            # local secrets (never commit)
├── frontend/   # React SPA (Phase 3+)
└── README.md
```

## Backend — local development

```bash
cd backend
venv\Scripts\activate          # Windows  (Linux/macOS: source venv/bin/activate)
python manage.py runserver     # → http://127.0.0.1:8000
```

- Local DB: PostgreSQL `dusafilms_db` (credentials in `backend/.env`)
- Local admin: `Admin` / (password in `backend/.env`) → http://127.0.0.1:8000/admin/
- Email (local): Gmail SMTP app password; production uses Brevo — configured in `.env`
- Media (local & prod): Cloudinary — configured in `.env`

## Deployment (current production)

- Render Web Service, root `backend/`, start: `gunicorn dusa.wsgi:application`
- ⚠️ Deploy scripts (`render.yaml`, `build.sh`, `Procfile`) moved into `backend/` in Phase 1 —
  paths must be re-checked on the Render dashboard before the next production deploy.

## Frontend — local development (after Phase 3)

```bash
cd frontend
npm install
npm run dev    # → http://localhost:5173 (talks to backend API at :8000)
```
