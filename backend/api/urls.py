from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register('categories', views.CategoryViewSet, basename='category')
router.register('movies', views.MovieViewSet, basename='movie')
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
    path('me/', views.MeView.as_view(), name='auth-me'),
]

urlpatterns = [
    path('auth/', include(auth_urls)),
    path('contact/', views.ContactMessageCreateView.as_view(), name='contact'),
    path('', include(router.urls)),
]
