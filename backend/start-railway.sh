#!/bin/sh
# Railway / Docker entrypoint: migrate, collect static files, fetch model weights, start Gunicorn.
set -e
echo "[start] Running database migrations..."
python manage.py migrate --noinput
echo "[start] Collecting static files..."
python manage.py collectstatic --noinput >/dev/null
echo "[start] Checking model weights..."
python scripts/fetch_weights.py
echo "[start] Starting Gunicorn on port ${PORT:-8000}..."
exec gunicorn dmi_project.wsgi:application -c gunicorn.conf.py
