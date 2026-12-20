from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.urls import re_path
from django.views.static import serve

from users.views import health_check

admin.site.site_header = 'SynthScope admin'
admin.site.site_title = 'SynthScope admin'
admin.site.index_title = 'Moderation & data'

urlpatterns = [
    path('admin/', admin.site.urls),
    # DB check (JSON). Use either /api/health/ or /health/ on Railway.
    path('api/health/', health_check),
    path('health/', health_check),
    path('api/auth/', include('users.urls')),
    path('api/analysis/', include('analysis.urls')),
    path('api/forum/', include('forum.urls')),
    path('api/archive/', include('archive.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
elif settings.SERVE_MEDIA:
    # Production: Django's static() helper is a no-op without DEBUG, so serve media/static
    # explicitly. Heatmaps and archive previews need this.
    urlpatterns += [
        re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
        re_path(r'^static/(?P<path>.*)$', serve, {'document_root': settings.STATIC_ROOT}),
    ]