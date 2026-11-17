from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from django.views.generic.base import RedirectView


def api_health(request):
    """GET /health — cheap liveness probe (touches the DB)."""
    from django.db import connection
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        db_ok = True
    except Exception:
        db_ok = False
    return JsonResponse({'status': 'ok' if db_ok else 'degraded', 'database': db_ok})

urlpatterns = [
    # Handle admin with and without trailing slash
    path('admin', RedirectView.as_view(url='/admin/', permanent=True)),
    path('admin/', admin.site.urls),

    # Health check (Render uptime monitoring / load balancers) — both
    # spellings so checkers that don't follow redirects get a 200.
    path('health', api_health, name='health-noslash'),
    path('health/', api_health, name='health'),

    # Apps
    path('accounts/', include('accounts.urls')),
    path('contact/', include('contact.urls')),
    path('announcements/', include('announcements.urls')),
    path('analytics/', include('analytics.urls')),
    
    # Movies - this will handle all movie-related URLs including home
    path('', include('movies.urls')),

    # REST API v1 (Phase 2) - JSON endpoints for the React frontend
    path('api/v1/', include('api.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)