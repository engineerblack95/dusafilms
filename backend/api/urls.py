from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register('categories', views.CategoryViewSet, basename='category')
router.register('movies', views.MovieViewSet, basename='movie')
router.register('people', views.PersonViewSet, basename='person')
router.register('notifications', views.NotificationViewSet, basename='notification')
router.register('comments', views.CommentViewSet, basename='comment')
router.register('watch-later', views.WatchLaterViewSet, basename='watch-later')
router.register('ratings', views.RatingViewSet, basename='rating')
router.register('progress', views.WatchProgressViewSet, basename='progress')
router.register('announcements', views.AnnouncementViewSet, basename='announcement')
router.register('team', views.TeamMemberViewSet, basename='team')

auth_urls = [
    path('register/', views.RegisterView.as_view(), name='auth-register'),
    path('token/', TokenObtainPairView.as_view(), name='auth-token'),
    path('token/refresh/', TokenRefreshView.as_view(), name='auth-token-refresh'),
    # Phase 11: additive httpOnly refresh-cookie flow. Legacy token routes above
    # keep their exact request/response contract for existing clients.
    path('token/cookie/', views.CookieTokenObtainPairView.as_view(), name='auth-token-cookie'),
    path(
        'token/cookie/refresh/',
        views.CookieTokenRefreshView.as_view(),
        name='auth-token-cookie-refresh',
    ),
    path(
        'token/cookie/logout/',
        views.CookieLogoutView.as_view(),
        name='auth-token-cookie-logout',
    ),
    path('me/', views.MeView.as_view(), name='auth-me'),
    # Phase 5: additive self-service settings routes. Separate paths keep the
    # existing GET /me/ response and method set unchanged.
    path('settings/', views.MeSettingsView.as_view(), name='auth-settings'),
    path('password/', views.ChangePasswordView.as_view(), name='auth-password'),
    # Phase 7: public reset flow. Separate paths keep the authenticated
    # POST /password/ endpoint and its response unchanged.
    path(
        'password/reset/request/',
        views.PasswordResetRequestView.as_view(),
        name='auth-password-reset-request',
    ),
    path(
        'password/reset/confirm/',
        views.PasswordResetConfirmView.as_view(),
        name='auth-password-reset-confirm',
    ),
]

urlpatterns = [
    path('auth/', include(auth_urls)),
    path('catalog/facets/', views.CatalogFacetsView.as_view(), name='catalog-facets'),
    path('contact/', views.ContactMessageCreateView.as_view(), name='contact'),
    # Phase 2: the player PATCHes the collection; the router only maps PATCH
    # to detail routes, so expose the collection verb explicitly here.
    path(
        'progress/',
        views.WatchProgressViewSet.as_view({
            'get': 'list',
            'post': 'create',
            'patch': 'upsert_progress',
        }),
        name='progress-upsert',
    ),
    path('', include(router.urls)),
]
