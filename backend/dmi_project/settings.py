import os
from pathlib import Path
from datetime import timedelta
from decouple import config
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

# Safe by default: DEBUG must be switched on explicitly (DEBUG=True in .env for local dev).
DEBUG = config('DEBUG', default=False, cast=bool)

_INSECURE_KEY = 'django-insecure-dev-only'
SECRET_KEY = config('SECRET_KEY', default=_INSECURE_KEY if DEBUG else '')
if not DEBUG and (not SECRET_KEY or SECRET_KEY.startswith('django-insecure')):
    raise ImproperlyConfigured(
        'SECRET_KEY must be set to a strong random value when DEBUG is False. '
        'Generate one with: python -c "import secrets; print(secrets.token_urlsafe(50))"'
    )

ALLOWED_HOSTS = [
    h.strip()
    for h in config('ALLOWED_HOSTS', default='localhost,127.0.0.1').split(',')
    if h.strip()
]

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'corsheaders',
    'analysis',
    'forum',
    'archive',
    'users',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'dmi_project.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'dmi_project.wsgi.application'

# Railway / managed Postgres often requires TLS; without sslmode=require, DB calls can 500.
_db_host = config('DB_HOST', default='localhost')
_ssl_flag = config('DATABASE_SSL_REQUIRE', default='').strip().lower()
if _ssl_flag in ('true', '1', 'yes'):
    _pg_ssl = True
elif _ssl_flag in ('false', '0', 'no'):
    _pg_ssl = False
else:
    _h = _db_host.lower()
    # Railway private Postgres (*.railway.internal): TLS usually breaks here — do not force SSL.
    # Public Railway DB hostnames use *.proxy.rlwy.net — those need sslmode=require.
    if 'railway.internal' in _h:
        _pg_ssl = False
    elif 'rlwy.net' in _h:
        _pg_ssl = True
    elif any(m in _h for m in ('neon.tech', 'amazonaws.com', 'supabase.co')):
        _pg_ssl = True
    else:
        _pg_ssl = False

_db = {
    'ENGINE': 'django.db.backends.postgresql',
    'NAME': config('DB_NAME', default='dmi_db'),
    'USER': config('DB_USER', default='user'),
    'PASSWORD': config('DB_PASSWORD', default='password'),
    'HOST': _db_host,
    'PORT': config('DB_PORT', default='5432'),
}
if _pg_ssl:
    _db['OPTIONS'] = {'sslmode': 'require'}

DATABASES = {'default': _db}

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'staticfiles')

MEDIA_URL = '/media/'
MEDIA_ROOT = os.path.join(BASE_DIR, 'media')

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

AUTH_USER_MODEL = 'users.User'

# JWT: access token valid 7 days so user stays logged in (no quick logout)
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(days=7),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
}

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    # Rate limits for views that declare a `throttle_scope` (login/register, model inference).
    'DEFAULT_THROTTLE_CLASSES': ['rest_framework.throttling.ScopedRateThrottle'],
    'DEFAULT_THROTTLE_RATES': {
        'auth': config('THROTTLE_AUTH', default='10/min'),
        'analysis': config('THROTTLE_ANALYSIS', default='30/hour'),
    },
}

def _csv(name, default=''):
    return [v.strip() for v in config(name, default=default).split(',') if v.strip()]


# --- CORS: explicit origins only. Add your own with CORS_EXTRA_ORIGINS (comma-separated).
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://dmi-frontend.vercel.app",
] + _csv("CORS_EXTRA_ORIGINS")
# Optional regexes, e.g. this project's Vercel previews only:
#   CORS_ORIGIN_REGEXES=^https://dmi-frontend-[a-z0-9-]+-YOURTEAM\.vercel\.app$
# (A blanket *.vercel.app pattern would trust every Vercel site on the internet.)
CORS_ALLOWED_ORIGIN_REGEXES = _csv("CORS_ORIGIN_REGEXES")
CORS_ALLOW_CREDENTIALS = True
# Allow-all only for local development, and only when explicitly running with DEBUG=True.
CORS_ALLOW_ALL_ORIGINS = DEBUG and config("CORS_ALLOW_ALL", default=True, cast=bool)

from corsheaders.defaults import default_headers  # noqa: E402

CORS_ALLOW_HEADERS = (*default_headers, "ngrok-skip-browser-warning")

CSRF_TRUSTED_ORIGINS = _csv(
    "CSRF_TRUSTED_ORIGINS",
    default="https://dmi-frontend.vercel.app,https://dmi-backend-production.up.railway.app",
) + _csv("CSRF_TRUSTED_ORIGINS_EXTRA")

# --- HTTPS hardening when running in production behind a TLS proxy (Railway, etc.)
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = "same-origin"
    X_FRAME_OPTIONS = "DENY"
    SECURE_HSTS_SECONDS = config("SECURE_HSTS_SECONDS", default=0, cast=int)

# Serve /media/ (uploads + heatmaps) from Django even when DEBUG is False.
# Fine for a demo / single instance; put media on object storage for real scale.
SERVE_MEDIA = config("SERVE_MEDIA", default=True, cast=bool)

# Upload limits (Django rejects larger request bodies before our views run).
DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024  # non-file form fields / JSON
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024  # larger files stream to a temp file

CELERY_BROKER_URL = config('REDIS_URL', default='redis://localhost:6379/0')
CELERY_RESULT_BACKEND = config('REDIS_URL', default='redis://localhost:6379/0')
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = TIME_ZONE

# Log tracebacks for 500s to stdout (Railway "Deploy Logs" / gunicorn).
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "{levelname} {asctime} {name} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
    },
    "loggers": {
        "django.request": {
            "handlers": ["console"],
            "level": "ERROR",
            "propagate": False,
        },
    },
}

# ==============================================================================
# MODEL SELECTION
# ==============================================================================
# Image detection: ViT phase4_replay_best (only). File must be in ml_models/weights/
MODEL_NAME = config('MODEL_NAME', default='phase4_replay_best.pth')
TEXT_MODEL_NAME = config('TEXT_MODEL_NAME', default='deberta-v3-bestmodel.pth')
# Text inference: when DEBUG=True, default cpu so runserver does not die from CUDA OOM on first
# text analyze (laptop). Use TEXT_INFERENCE_DEVICE=cuda in .env when GPU + VRAM are enough.
_text_infer_default = "cpu" if DEBUG else ""
TEXT_INFERENCE_DEVICE = config(
    "TEXT_INFERENCE_DEVICE", default=_text_infer_default
).strip().lower()