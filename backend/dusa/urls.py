from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
from django.views.generic.base import RedirectView

def api_health(request):
    """GET /health — cheap readiness probe (touches the DB)."""
    import logging

    from django.db import connection

    logger = logging.getLogger(__name__)
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        db_ok = True
    except Exception:
        logger.exception('Health probe database check failed')
        db_ok = False

    status_code = 200 if db_ok else 503
    return JsonResponse(
        {'status': 'ok' if db_ok else 'degraded', 'database': db_ok},
        status=status_code,
    )

def api_models_stub(request):
    """
    GET /v1/models — OpenAI-compatible probe stub.
    """
    return JsonResponse({'object': 'list', 'data': []})

def api_root(request):
    """
    GET / — Confirms the backend is running and points to the API.
    Replaces the old HTML homepage.
    """
    return JsonResponse({
        'status': 'success',
        'message': 'DusaFilms API is running.',
        'api_endpoint': '/api/v1/'
    })

urlpatterns = [
    # Handle admin with and without trailing slash
    path('admin', RedirectView.as_view(url='/admin/', permanent=True)),
    path('admin/', admin.site.urls),

    # Health check (Render uptime monitoring / load balancers)
    path('health', api_health, name='health-noslash'),
    path('health/', api_health, name='health'),

    # OpenAI-style probe stub
    path('v1/models', api_models_stub, name='models-stub-noslash'),
    path('v1/models/', api_models_stub, name='models-stub'),

    # Root URL now returns JSON instead of the old HTML homepage
    path('', api_root, name='api-root'),

    # REST API v1 (JSON endpoints for the React frontend)
    path('api/v1/', include('api.urls')),
    
    # ---------------------------------------------------------
    # NOTE: The old HTML routes have been removed/commented out.
    # If you have API routes inside these apps, you can uncomment 
    # and change them to point to their specific API urls (like accounts.api_urls)
    # ---------------------------------------------------------
    # path('accounts/', include('accounts.urls')),
    # path('contact/', include('contact.urls')),
    # path('announcements/', include('announcements.urls')),
    # path('analytics/', include('analytics.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)