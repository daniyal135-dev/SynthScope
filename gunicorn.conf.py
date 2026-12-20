"""
Gunicorn settings for production (used by start-railway.sh).

- Long timeout: video analysis on CPU can take 1-2 minutes.
- Models are loaded once per worker right after it starts (PRELOAD_MODELS=true, the default),
  so the first user request doesn't pay the model-loading cost.
"""
import os

bind = f"0.0.0.0:{os.environ.get('PORT', '8000')}"
workers = int(os.environ.get('WEB_CONCURRENCY', '1'))  # each worker holds its own copy of the models
threads = int(os.environ.get('GUNICORN_THREADS', '2'))
timeout = int(os.environ.get('GUNICORN_TIMEOUT', '300'))
graceful_timeout = 30
accesslog = '-'
errorlog = '-'


def post_worker_init(worker):
    if os.environ.get('PRELOAD_MODELS', 'true').lower() not in ('1', 'true', 'yes'):
        return
    from analysis.views import get_model_service, get_text_detection_service

    for name, loader in (('image', get_model_service), ('text', get_text_detection_service)):
        try:
            loader()
            worker.log.info('Preloaded %s model', name)
        except Exception as e:  # missing weights -> that endpoint answers 503, the server stays up
            worker.log.warning('Could not preload %s model: %s', name, e)
