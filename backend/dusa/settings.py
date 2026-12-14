import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv
import dj_database_url
from corsheaders.defaults import default_headers

# ==================================================
# BASE DIRECTORY
# ==================================================
BASE_DIR = Path(__file__).resolve().parent.parent

# ==================================================
# LOAD ENVIRONMENT VARIABLES
# ==================================================
load_dotenv(BASE_DIR / ".env")


def _env_list(name, default=()):
    """Parse a comma-separated env var into a clean list of strings."""
    raw = os.getenv(name)
    if raw is None:
        return list(default)
    return [part.strip() for part in raw.split(',') if part.strip()]


# Absolute URL of the SPA (emails, deep links, CSRF and production CORS).
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173').rstrip('/')


# ==================================================
# SECURITY
# ==================================================
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "unsafe-dev-key")

DEBUG = os.getenv("DEBUG", "False") == "True"

# ==================================================
# HOST & PROXY (THIS FIXES 400 ERROR)
# ==================================================
ALLOWED_HOSTS = _env_list(
    'ALLOWED_HOSTS',
    ['.onrender.com', 'localhost', '127.0.0.1'],
)

USE_X_FORWARDED_HOST = True

CSRF_TRUSTED_ORIGINS = _env_list('CSRF_TRUSTED_ORIGINS')
if FRONTEND_URL and FRONTEND_URL not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS.append(FRONTEND_URL)

# Local development: allow form POSTs over plain http (no effect in production)
if DEBUG:
    CSRF_TRUSTED_ORIGINS += [
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ]

# ==================================================
# APPLICATIONS
# ==================================================
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    'django.contrib.postgres',

    'django_bootstrap5',
    'cloudinary',
    'cloudinary_storage',

    # REST API (Phase 2)
    'rest_framework',
    'django_filters',
    'corsheaders',
    'api',

    'anymail',
    'accounts',
    'movies',
    'contact',
    'announcements',
    'analytics',
]

# ==================================================
# MIDDLEWARE
# ==================================================
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',   # REST API (must precede CommonMiddleware)
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
      'analytics.middleware.WatchSessionMiddleware',
    
]

ROOT_URLCONF = 'dusa.urls'
WSGI_APPLICATION = 'dusa.wsgi.application'

# ==================================================
# TEMPLATES
# ==================================================
TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / "templates"],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.template.context_processors.media',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
                'announcements.context_processors.unread_announcements',
            ],
        },
    },
]

# ===============================
# DATABASE CONFIG (LOCAL + RENDER)
# ===============================
DATABASE_URL = os.getenv("DATABASE_URL")

if DATABASE_URL:
    # Render injects DATABASE_URL; honour it in every environment so a stray
    # DEBUG=True never silently points a deployed service at local Postgres.
    DATABASES = {
        "default": dj_database_url.config(
            default=DATABASE_URL,
            conn_max_age=600,
            ssl_require=not DEBUG,
        )
    }
else:
    # Local development (PostgreSQL)
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.getenv('POSTGRES_DB', 'dusafilms'),
            'USER': os.getenv('POSTGRES_USER', 'Admin'),
            'PASSWORD': os.getenv('POSTGRES_PASSWORD', 'admin123'),
            'HOST': os.getenv('POSTGRES_HOST', 'localhost'),
            'PORT': os.getenv('POSTGRES_PORT', '5432'),
        }
    }

# ==================================================
# PASSWORD VALIDATION
# ==================================================
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# ==================================================
# INTERNATIONALIZATION
# ==================================================
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Africa/Kigali'
USE_I18N = True
USE_TZ = True

# ==================================================
# STATIC FILES
# ==================================================
STATIC_URL = '/static/'
STATICFILES_DIRS = [BASE_DIR / "static"]
STATIC_ROOT = BASE_DIR / "staticfiles"

# Django 6.1 uses STORAGES as the authoritative storage config.
# manifest_strict=False prevents a 500 when a hashed static entry is missing
# from the manifest (e.g. admin add/change pages on Render after deploy).
STORAGES = {
    "default": {
        "BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}
WHITENOISE_MANIFEST_STRICT = False

# ==================================================
# MEDIA (local dev serving; production uses Cloudinary)
# Required by dusa/urls.py static(...) when DEBUG=True
# ==================================================
MEDIA_URL = os.getenv("MEDIA_URL", "/media/")
MEDIA_ROOT = BASE_DIR / "media"

# ==================================================
# CLOUDINARY (MEDIA STORAGE) — FIXED
# ==================================================
DEFAULT_FILE_STORAGE = 'cloudinary_storage.storage.MediaCloudinaryStorage'

# ==================================================
# EMAIL (Brevo by default; Gmail SMTP when configured)
# ==================================================
# If EMAIL_HOST_PASSWORD is set (e.g. a Gmail app password), the SMTP
# backend is used automatically; otherwise Brevo (anymail) is used.
# Production (Render) has no EMAIL_HOST_PASSWORD -> stays on Brevo.
if os.getenv("EMAIL_HOST_PASSWORD"):
    EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend")
    EMAIL_HOST = os.getenv("EMAIL_HOST", "smtp.gmail.com")
    EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
    EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "True") == "True"
    EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", os.getenv("DEFAULT_FROM_EMAIL"))
    EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD")
else:
    EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "anymail.backends.brevo.EmailBackend")

ANYMAIL = {
    "BREVO_API_KEY": os.getenv("BREVO_API_KEY"),
}

DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL")

# Local dev fallback: with no Brevo key and no SMTP password, print
# emails to the console instead of crashing (signals call send_mail).
if DEBUG and not os.getenv("BREVO_API_KEY") and not os.getenv("EMAIL_HOST_PASSWORD"):
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# ==================================================
# PRODUCTION SECURITY
# ==================================================
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Render's probe and cheap status stubs must answer without an HTTPS redirect.
    SECURE_REDIRECT_EXEMPT = [r'^health/?$', r'^v1/models/?$']
    SECURE_HSTS_SECONDS = 31_536_000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

# ==================================================
# DEFAULT AUTO FIELD
# ==================================================
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ==================================================
# LOGGING (Render logs)
# ==================================================
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'ERROR',
    },
}
ADMIN_DEBUG_TOKEN = os.getenv("ADMIN_DEBUG_TOKEN")

# Media lives on Cloudinary, so strict MIME checking does not block playback.
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'

# NOTE: video files are served from Cloudinary/archive.org, not this origin,
# so blanket CORS is no longer needed — CORS is env-driven below (Phase 8).

# Ensure proper MIME types for video
import mimetypes
mimetypes.add_type("video/mp4", ".mp4", True)
mimetypes.add_type("video/webm", ".webm", True)

# ==================================================
# CLOUDINARY (Phase 1) — env-driven, additive
# ==================================================
# Preferred: explicit triple (CLOUD_NAME / API_KEY / API_SECRET).
# Fallback: legacy single CLOUDINARY_URL so existing uploads keep working.
_cld_cloud = os.getenv('CLOUDINARY_CLOUD_NAME')
_cld_key = os.getenv('CLOUDINARY_API_KEY')
_cld_secret = os.getenv('CLOUDINARY_API_SECRET')

if _cld_cloud and _cld_key and _cld_secret:
    CLOUDINARY_STORAGE = {
        'CLOUD_NAME': _cld_cloud,
        'API_KEY': _cld_key,
        'API_SECRET': _cld_secret,
    }
elif os.getenv('CLOUDINARY_URL'):
    CLOUDINARY_STORAGE = {
        'CLOUDINARY_URL': os.getenv('CLOUDINARY_URL')
    }

# Watermark baked into streamed/downloaded derivatives.
# public_id of the logo asset on Cloudinary: dusafilms/watermark
_DEFAULT_WATERMARK_TRANSFORM = 'l_dusafilms:watermark,g_south_east,x_40,y_40,o_40,w_180'
WATERMARK_TRANSFORM = os.getenv('WATERMARK_TRANSFORM', _DEFAULT_WATERMARK_TRANSFORM) \
    or _DEFAULT_WATERMARK_TRANSFORM

# Phase 3: life of the signed download URL's Cloudinary auth token (seconds).
# When the API secret cannot be used as a token key, signed URLs have no token.
try:
    DOWNLOAD_URL_TTL_SECONDS = int(os.getenv('DOWNLOAD_URL_TTL_SECONDS', '300'))
except ValueError:
    DOWNLOAD_URL_TTL_SECONDS = 300

# FRONTEND_URL is defined near the top so host/CORS/CSRF can share it.

# ==================================================
# REST API (Phase 2)
# ==================================================
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
        # keep session auth so the browsable API & admin stay usable in dev
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.AllowAny',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    # Phase 8: basic abuse protection. Anonymous callers get 30 req/min,
    # authenticated users 120 req/min (login/register included).
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': os.getenv('THROTTLE_ANON_RATE', '30/min'),
        'user': os.getenv('THROTTLE_USER_RATE', '120/min'),
    },
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
    'ROTATE_REFRESH_TOKENS': False,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# ==================================================
# CORS (env-driven; defaults cover local Vite dev)
# ==================================================
_CORS_ENV = os.getenv('CORS_ALLOWED_ORIGINS')
if _CORS_ENV:
    CORS_ALLOWED_ORIGINS = [o.strip() for o in _CORS_ENV.split(',') if o.strip()]
elif DEBUG:
    # Vite's default port is 5173, but if an old dev server lingers Vite
    # silently shifts to 5174/5175 — allow the neighborhood in DEBUG so
    # auth/CORS never break from a port race.
    CORS_ALLOWED_ORIGINS = [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:5174',
        'http://127.0.0.1:5174',
        'http://localhost:5175',
        'http://127.0.0.1:5175',
    ]
elif FRONTEND_URL and not FRONTEND_URL.startswith('http://localhost'):
    # Production fallback: one configured SPA origin is enough for the API.
    CORS_ALLOWED_ORIGINS = [FRONTEND_URL]
# With no override in production, CORS stays disabled (same-origin).
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = (*default_headers, 'x-cookie-auth')

