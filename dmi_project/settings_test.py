"""
Settings for running the test suite locally/CI without Postgres or Redis:

    python manage.py test --settings=dmi_project.settings_test
"""
import os

os.environ.setdefault('SECRET_KEY', 'test-only-secret-key-not-for-production-0123456789')

from .settings import *  # noqa: F401,F403,E402

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': ':memory:',
    }
}
PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']
CELERY_TASK_ALWAYS_EAGER = True

# Throttling would make repeated test requests flaky; exercise it explicitly where needed.
REST_FRAMEWORK = {**REST_FRAMEWORK, 'DEFAULT_THROTTLE_CLASSES': []}  # noqa: F405
