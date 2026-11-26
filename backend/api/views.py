from django.contrib.auth import get_user_model
from datetime import timedelta
import logging

import cloudinary
import cloudinary.uploader
from django.conf import settings
from django.contrib.postgres.search import SearchVector, SearchQuery, SearchRank
from django.db.models import Avg, Count, F, Q
from django.utils import timezone
from rest_framework import viewsets, generics, status, filters
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from django_filters.rest_framework import DjangoFilterBackend

from movies.models import (
    Category, Movie, Comment, WatchLater, MovieRating,
    WatchProgress, WatchedMovie, TeamMember, UserCategoryFollow,
)
from announcements.models import Announcement
from contact.models import ContactMessage

from .serializers import (
    CategorySerializer, MovieListSerializer, MovieDetailSerializer,
    CommentSerializer, WatchLaterSerializer, MovieRatingSerializer,
    WatchProgressSerializer, ContinueWatchingSerializer,
    WatchedMovieSerializer, AnnouncementSerializer,
    TeamMemberSerializer, ContactMessageSerializer,
    UserSerializer, RegisterSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)


def with_watermark(url: str | None) -> str | None:
    """Inject the configured watermark transform into a Cloudinary URL.

    The raw master URL is never returned to clients; this helper only decorates
    an existing derivative (HLS/MP4) with the DusaFilms overlay.
    """
    if not url:
        return None
    transform = getattr(settings, 'WATERMARK_TRANSFORM', '')
    if not transform or f'/{transform}/' in url:
        return url
    if '/upload/' in url:
        return url.replace('/upload/', f'/upload/{transform}/', 1)
    return url


# -----------------------------
# MOVIES & CATEGORIES
# -----------------------------

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    """Genre/category browsing: GET /api/v1/categories/"""
    queryset = Category.objects.all().order_by('name')
    serializer_class = CategorySerializer
    lookup_field = 'slug'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    ordering_fields = ['name']

    @action(detail=True, methods=['get'])
    def movies(self, request, slug=None):
        """GET /api/v1/categories/<slug>/movies/"""
        category = self.get_object()
        movies = category.movies.all()
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(movies, request)
        serializer = MovieListSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    # -------------------------
    # Phase 1: genre subscriptions
    # -------------------------

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def subscribe(self, request, slug=None):
        """POST /api/v1/categories/<slug>/subscribe/"""
        category = self.get_object()
        _, created = UserCategoryFollow.objects.get_or_create(
            user=request.user, category=category,
            defaults={'receive_emails': True},
        )
        return Response(
            {
                'detail': 'Subscribed.' if created else 'Already subscribed.',
                'subscribed': True,
                'followers_count': category.followers_count,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['delete'], permission_classes=[IsAuthenticated])
    def unsubscribe(self, request, slug=None):
        """DELETE /api/v1/categories/<slug>/unsubscribe/"""
        category = self.get_object()
        deleted, _ = UserCategoryFollow.objects.filter(
            user=request.user, category=category,
        ).delete()
        return Response({
            'detail': 'Unsubscribed.' if deleted else 'Not subscribed.',
            'subscribed': False,
            'followers_count': category.followers_count,
        })

    @action(detail=True, methods=['get'])
    def followers(self, request, slug=None):
        """GET /api/v1/categories/<slug>/followers/ — count (+ your state)."""
        category = self.get_object()
        following = (
            request.user.is_authenticated
            and UserCategoryFollow.objects.filter(
                user=request.user, category=category).exists()
        )
        return Response({'followers_count': category.followers_count,
                         'following': bool(following)})


class MovieViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Movies: GET /api/v1/movies/
    Filters: ?search= &category__slug=<slug> &ordering=<upload_time|-title|...>
    """
    serializer_class = MovieListSerializer
    lookup_field = 'slug'
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category__slug']
    search_fields = ['title', 'description', 'category__name']
    ordering_fields = ['upload_time', 'title', 'comments_count']
    ordering = ['-upload_time']

    def get_queryset(self):
        # Public catalogue: unpublished titles must never leak through any
        # action (list, retrieve, trending, search, similar, ...).
        return (
            Movie.objects.filter(is_published=True)
            .select_related('category')
            .prefetch_related('genres')
        )

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return MovieDetailSerializer
        return MovieListSerializer

    def _paginated(self, qs, serializer_class=MovieListSerializer):
        page = self.paginate_queryset(qs)
        serializer = serializer_class(page, many=True)
        return self.get_paginated_response(serializer.data)

    @action(detail=False, methods=['get'])
    def trending(self, request):
        """Top 20 by view_count in the last 30 days (all-time fallback).
        GET /api/v1/movies/trending/
        """
        since = timezone.now() - timedelta(days=30)
        qs = self.get_queryset().filter(
            is_published=True, upload_time__gte=since,
        ).order_by('-view_count', '-upload_time')
        if not qs.exists():
            # Fresh/small catalogs: never show an empty trending row.
            qs = self.get_queryset().filter(is_published=True) \
                .order_by('-view_count', '-upload_time')
        return self._paginated(qs)

    @action(detail=False, methods=['get'])
    def new_releases(self, request):
        """Newest movies - GET /api/v1/movies/new_releases/"""
        qs = self.get_queryset().filter(is_published=True) \
            .order_by('-upload_time')
        return self._paginated(qs)

    @action(detail=False, methods=['get'], url_path='new-releases')
    def new_releases_alias(self, request):
        """Spec-compatible alias - GET /api/v1/movies/new-releases/"""
        return self.new_releases(request)

    @action(detail=False, methods=['get'])
    def featured(self, request):
        """GET /api/v1/movies/featured/"""
        qs = self.get_queryset().filter(is_published=True, is_featured=True) \
            .order_by('-upload_time')
        return self._paginated(qs)

    @action(detail=False, methods=['get'])
    def top_rated(self, request):
        """Highest average rating - GET /api/v1/movies/top_rated/"""
        qs = self.get_queryset().annotate(avg_rating=Avg('ratings__rating')) \
            .filter(avg_rating__isnull=False).order_by('-avg_rating', '-upload_time')
        return self._paginated(qs)

    @action(detail=False, methods=['get'])
    def search(self, request):
        """Postgres full-text search - GET /api/v1/movies/search/?q=<term>

        Weights: title (A) > description (B) > category name (C).
        """
        term = (request.query_params.get('q') or '').strip()
        if not term:
            return Response({'count': 0, 'next': None, 'previous': None, 'results': []})

        vector = (
            SearchVector('title', weight='A')
            + SearchVector('description', weight='B')
            + SearchVector('category__name', weight='C')
        )
        qs = (
            self.get_queryset()
            .filter(is_published=True)
            .annotate(rank=SearchRank(vector, SearchQuery(term)))
            .filter(rank__gte=0.01)
            .order_by('-rank', '-upload_time')
        )
        return self._paginated(qs)

    @action(detail=False, methods=['get'],
            permission_classes=[IsAuthenticated],
            url_path='continue-watching')
    def continue_watching(self, request):
        """GET /api/v1/movies/continue-watching/ (JWT)"""
        qs = WatchProgress.objects.filter(
            user=request.user,
            progress_percent__gt=1,
            progress_percent__lte=95,
        ).select_related('movie__category').prefetch_related('movie__genres') \
         .order_by('-last_watched')
        page = self.paginate_queryset(qs)
        serializer = ContinueWatchingSerializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    @action(detail=True, methods=['get'])
    def similar(self, request, slug=None):
        """12 movies sharing any genre (or the category) — GET /movies/<slug>/similar/"""
        movie = self.get_object()
        genre_ids = list(movie.genres.values_list('id', flat=True))
        qs = self.get_queryset().filter(
            Q(genres__in=genre_ids) | Q(category=movie.category)
        ).exclude(pk=movie.pk).distinct().order_by('-view_count', '-upload_time')[:12]
        return Response(MovieListSerializer(qs, many=True).data)

    @action(detail=True, methods=['post'])
    def view(self, request, slug=None):
        """Atomic view counter — POST /api/v1/movies/<slug>/view/"""
        movie = self.get_object()
        Movie.objects.filter(pk=movie.pk).update(view_count=F('view_count') + 1)
        movie.refresh_from_db(fields=['view_count'])
        return Response({'view_count': movie.view_count})

    # -------------------------
    # Phase 2: HLS streaming
    # -------------------------

    def _generate_hls(self, movie: Movie) -> str | None:
        """Create an HLS derivative for an uploaded Cloudinary master.

        Called only when `hls_url` is empty. Failures are logged and never
        break playback: callers fall back to an external `video_url` if set.
        """
        public_id = getattr(movie.cloudinary_video, 'public_id', None)
        if not public_id:
            return None
        try:
            result = cloudinary.uploader.explicit(
                public_id,
                resource_type='video',
                type='upload',
                eager=[{'streaming_profile': 'hd', 'format': 'm3u8'}],
                eager_async=False,
            )
        except Exception:
            logger.exception('Cloudinary HLS generation failed for %s', movie.slug)
            return None

        eager = (result or {}).get('eager') or []
        url = eager[0].get('secure_url') if eager else None
        if url:
            movie.hls_url = url
            movie.save(update_fields=['hls_url'])
        return url

    @action(detail=True, methods=['get'], permission_classes=[IsAuthenticated])
    def stream(self, request, slug=None):
        """GET /api/v1/movies/<slug>/stream/ — watermarked playback info.

        Never returns the Cloudinary master URL. If the movie has an uploaded
        Cloudinary video but no HLS URL yet, an HLS derivative is generated
        synchronously (Render free tier has no workers).
        """
        movie = self.get_object()

        hls_url = movie.hls_url
        if not hls_url and movie.cloudinary_video:
            hls_url = self._generate_hls(movie)
        hls_url = with_watermark(hls_url)

        progress = WatchProgress.objects.filter(
            user=request.user, movie=movie,
        ).first()
        percent = float(progress.progress_percent) if progress else 0.0
        resume_position = 0.0
        if progress and movie.duration_seconds:
            resume_position = round(movie.duration_seconds * percent / 100.0, 2)

        return Response({
            'hls_url': hls_url,
            # External archive-style fallback; never a Cloudinary master.
            'video_url': movie.video_url or None,
            'watermark_transform': getattr(settings, 'WATERMARK_TRANSFORM', ''),
            'subtitles': [],
            'duration_seconds': movie.duration_seconds,
            'resume_position': resume_position,
            'progress_percent': percent,
        })

    @action(detail=True, methods=['get'])
    def related(self, request, slug=None):
        """More like this - GET /api/v1/movies/<slug>/related/"""
        movie = self.get_object()
        serializer = MovieListSerializer(movie.related_movies, many=True)
        return Response(serializer.data)


# -----------------------------
# COMMENTS
# -----------------------------

class CommentViewSet(viewsets.ModelViewSet):
    """
    GET  /api/v1/comments/?movie=<slug>   (public)
    POST /api/v1/comments/                (authenticated user OR guest with guest_name)
    """
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [filters.OrderingFilter]
    ordering = ['-created_at']

    def get_queryset(self):
        qs = Comment.objects.filter(is_approved=True) \
            .select_related('user__profile').prefetch_related('replies', 'likes')
        movie_slug = self.request.query_params.get('movie')
        if movie_slug:
            qs = qs.filter(movie__slug=movie_slug)
        return qs

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        serializer.save(user=user)


# -----------------------------
# WATCHLIST / RATINGS / PROGRESS  (JWT-protected)
# -----------------------------

class WatchLaterViewSet(viewsets.ModelViewSet):
    """Watchlist: GET/POST/DELETE /api/v1/watch-later/ (optionally ?movie=<slug> to toggle-check)"""
    serializer_class = WatchLaterSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WatchLater.objects.filter(user=self.request.user) \
            .select_related('movie__category').order_by('-added_at')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def create(self, request, *args, **kwargs):
        movie_slug = request.data.get('movie_slug')
        if not movie_slug:
            return Response({'detail': 'movie_slug is required.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            movie = Movie.objects.get(slug=movie_slug)
        except Movie.DoesNotExist:
            return Response({'detail': 'Movie not found.'}, status=status.HTTP_404_NOT_FOUND)
        obj, created = WatchLater.objects.get_or_create(user=request.user, movie=movie)
        if not created:
            obj.delete()  # toggle behavior
            return Response({'detail': 'Removed from watchlist.', 'in_watchlist': False})
        return Response({'detail': 'Added to watchlist.', 'in_watchlist': True},
                        status=status.HTTP_201_CREATED)


class RatingViewSet(viewsets.ModelViewSet):
    """POST /api/v1/ratings/ with {movie_slug, rating} - upsert per user/movie."""
    serializer_class = MovieRatingSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return MovieRating.objects.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        movie_slug = request.data.get('movie_slug')
        rating = request.data.get('rating')
        if not movie_slug or rating is None:
            return Response({'detail': 'movie_slug and rating are required.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            movie = Movie.objects.get(slug=movie_slug)
        except Movie.DoesNotExist:
            return Response({'detail': 'Movie not found.'}, status=status.HTTP_404_NOT_FOUND)
        obj, created = MovieRating.objects.update_or_create(
            user=request.user, movie=movie,
            defaults={'rating': int(rating)},
        )
        return Response(
            {'detail': 'Rating saved.', 'average_rating': movie.average_rating,
             'ratings_count': movie.ratings_count, 'your_rating': obj.rating},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class WatchProgressViewSet(viewsets.ModelViewSet):
    """Progress upserts for Continue Watching.

    Supported:
      POST   /api/v1/progress/            {movie_slug, progress_percent}
      PATCH  /api/v1/progress/            {movie_slug, progress_percent}
      PATCH  /api/v1/progress/{id}/       {movie_slug, progress_percent}
    All authenticated; one row per (user, movie).
    """
    serializer_class = WatchProgressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WatchProgress.objects.filter(user=self.request.user) \
            .select_related('movie__category').order_by('-last_watched')

    def _upsert_progress(self, request):
        movie_slug = request.data.get('movie_slug')
        percent = request.data.get('progress_percent')
        if not movie_slug or percent is None:
            return Response({'detail': 'movie_slug and progress_percent are required.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            movie = Movie.objects.get(slug=movie_slug)
        except Movie.DoesNotExist:
            return Response({'detail': 'Movie not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            percent_value = max(0.0, min(100.0, float(percent)))
        except (TypeError, ValueError):
            return Response({'detail': 'progress_percent must be a number.'},
                            status=status.HTTP_400_BAD_REQUEST)
        obj, created = WatchProgress.objects.update_or_create(
            user=request.user, movie=movie,
            defaults={'progress_percent': percent_value},
        )
        # Also record as watched (used by history)
        WatchedMovie.objects.get_or_create(user=request.user, movie=movie)
        return Response(
            {
                'detail': 'Progress saved.',
                'progress_percent': obj.progress_percent,
                'created': created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def create(self, request, *args, **kwargs):
        return self._upsert_progress(request)

    def upsert_progress(self, request, *args, **kwargs):
        """PATCH /api/v1/progress/ (mapped explicitly in api/urls.py)."""
        return self._upsert_progress(request)

    def partial_update(self, request, *args, **kwargs):
        """PATCH /api/v1/progress/{id}/ — same upsert semantics."""
        return self._upsert_progress(request)


# -----------------------------
# ANNOUNCEMENTS / TEAM / CONTACT
# -----------------------------

class AnnouncementViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/v1/announcements/ - active announcements only."""
    serializer_class = AnnouncementSerializer
    pagination_class = None

    def get_queryset(self):
        return Announcement.objects.filter(is_active=True)


class TeamMemberViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/v1/team/ - active team members for the About page."""
    queryset = TeamMember.objects.filter(is_active=True).order_by('display_order', 'name')
    serializer_class = TeamMemberSerializer
    pagination_class = None


class ContactMessageCreateView(generics.CreateAPIView):
    """POST /api/v1/contact/ - public contact form."""
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    permission_classes = [AllowAny]

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        serializer.save(user=user)


# -----------------------------
# AUTH (JWT)
# -----------------------------

class RegisterView(generics.CreateAPIView):
    """POST /api/v1/auth/register/ - creates user (Profile auto-created by signals)."""
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class MeView(generics.RetrieveAPIView):
    """GET /api/v1/auth/me/ - current user profile for the React app."""
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user
