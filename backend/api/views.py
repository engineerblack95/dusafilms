from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from datetime import timedelta
import logging
import posixpath
import re
from urllib.parse import urlparse

import cloudinary
import cloudinary.uploader
import cloudinary.utils
from django.conf import settings
from django.contrib.postgres.search import SearchVector, SearchQuery, SearchRank
from django.db.models import Avg, Count, F, Prefetch, Q
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import viewsets, generics, status, filters, mixins
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.permissions import (
    AllowAny, BasePermission, IsAuthenticated, IsAuthenticatedOrReadOnly,
    SAFE_METHODS,
)
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from django_filters.rest_framework import DjangoFilterBackend

from movies.models import (
    Category, Movie, Comment, WatchLater, MovieRating,
    WatchProgress, WatchedMovie, TeamMember, UserCategoryFollow,
    Person, CastCredit, NotificationLog,
)
from announcements.models import Announcement
from contact.models import ContactMessage

from .serializers import (
    CategorySerializer, MovieListSerializer, MovieDetailSerializer,
    PersonListSerializer, PersonDetailSerializer,
    NotificationLogSerializer, NotificationPreferenceSerializer,
    NotificationPreferenceUpdateSerializer,
    CommentSerializer, WatchLaterSerializer, MovieRatingSerializer,
    WatchProgressSerializer, ContinueWatchingSerializer,
    WatchedMovieSerializer, AnnouncementSerializer,
    TeamMemberSerializer, ContactMessageSerializer,
    UserSerializer, UserSettingsSerializer, PasswordChangeSerializer,
    PasswordResetRequestSerializer, PasswordResetConfirmSerializer,
    RegisterSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)


class CanCommentPermission(BasePermission):
    """Public reads; writes require a signed-in user or an explicit guest name."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        if request.user and request.user.is_authenticated:
            return True
        guest_name = request.data.get('guest_name')
        return bool(guest_name and str(guest_name).strip())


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


def _cloudinary_public_id(movie: Movie) -> str | None:
    """Resolve a Cloudinary public id without ever trusting a stored URL.

    Uploaded masters carry a public id. Older rows may only have a generated
    HLS derivative, so recover the id from its versioned Cloudinary path.
    """
    public_id = getattr(movie.cloudinary_video, 'public_id', None)
    if public_id:
        return str(public_id)

    hls_url = movie.hls_url or ''
    if 'cloudinary.com/' not in hls_url:
        return None
    match = re.search(r'/v\d+/(.+)$', urlparse(hls_url).path)
    if not match:
        return None
    return posixpath.splitext(match.group(1))[0]


def _download_filename(movie: Movie) -> str:
    base = slugify(movie.title) or slugify(movie.slug) or 'dusafilms-download'
    return f'{base}.mp4'


def _cloudinary_setting(name: str):
    """Prefer explicit Django settings, then Cloudinary's own config."""
    storage = getattr(settings, 'CLOUDINARY_STORAGE', {}) or {}
    return storage.get(name.upper()) or getattr(cloudinary.config(), name, None)


def _auth_token_key(api_secret):
    """Cloudinary auth tokens require a hex key; other secrets still get signed URLs."""
    if not api_secret:
        return None
    try:
        bytes.fromhex(api_secret)
    except (TypeError, ValueError):
        return None
    return api_secret


def _download_ttl_seconds() -> int:
    return int(getattr(settings, 'DOWNLOAD_URL_TTL_SECONDS', 300) or 0)


def _signed_download_url(public_id: str, filename: str) -> str:
    """Build a signed, watermarked Cloudinary download URL.

    The master URL is never returned: the signature covers the watermark and
    attachment transformation. A Cloudinary auth token is added when the API
    secret can be used as a token key; otherwise the signed URL still works.
    """
    api_secret = _cloudinary_setting('api_secret')
    cloud_name = _cloudinary_setting('cloud_name')

    parts = [
        getattr(settings, 'WATERMARK_TRANSFORM', ''),
        f'fl_attachment:{filename}',
    ]
    options = {
        'resource_type': 'video',
        'type': 'upload',
        'secure': True,
        'sign_url': True,
        'format': 'mp4',
        'raw_transformation': '/'.join(p for p in parts if p),
    }
    if cloud_name:
        options['cloud_name'] = cloud_name
    if api_secret:
        options['api_secret'] = api_secret

    ttl = _download_ttl_seconds()
    token_key = _auth_token_key(api_secret)
    if token_key and ttl > 0:
        options['auth_token'] = {
            'expiration': int(timezone.now().timestamp()) + ttl,
            'key': token_key,
        }

    url, _ = cloudinary.utils.cloudinary_url(public_id, **options)
    return url


# -----------------------------
# CATALOG FACETS
# -----------------------------

class CatalogFacetsView(APIView):
    """GET /api/v1/catalog/facets/ — public filter values from published titles."""

    permission_classes = [AllowAny]

    def get(self, request):
        published = Movie.objects.filter(is_published=True)
        languages = list(
            published.exclude(language__isnull=True).exclude(language='')
            .order_by('language').values_list('language', flat=True).distinct()
        )
        maturity_ratings = list(
            published.exclude(maturity_rating__isnull=True).exclude(maturity_rating='')
            .order_by('maturity_rating').values_list('maturity_rating', flat=True).distinct()
        )
        years = list(
            published.exclude(release_year__isnull=True)
            .order_by('-release_year').values_list('release_year', flat=True).distinct()
        )
        return Response({
            'languages': languages,
            'maturity_ratings': maturity_ratings,
            'years': years,
        })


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
        movies = category.movies.filter(is_published=True)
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


class PersonViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/v1/people/ and GET /api/v1/people/{slug}/ (public)."""

    serializer_class = PersonListSerializer
    lookup_field = 'slug'
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    ordering_fields = ['name', 'created_at']
    ordering = ['name']

    def get_queryset(self):
        # Only people credited in the public catalogue get a profile, and only
        # credits on published movies are returned. Unpublished titles stay
        # hidden exactly as they do in MovieViewSet.
        published_credits = CastCredit.objects.filter(
            movie__is_published=True,
        ).select_related('movie').order_by('order', 'id')
        return (
            Person.objects.filter(credits__movie__is_published=True)
            .distinct()
            .prefetch_related(Prefetch('credits', queryset=published_credits))
        )

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return PersonDetailSerializer
        return PersonListSerializer


class NotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Phase 9: the signed-in user's notification history and preferences."""

    serializer_class = NotificationLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return NotificationLog.objects.filter(
            user=self.request.user,
        ).select_related('movie', 'category')

    @action(detail=False, methods=['get', 'patch'], url_path='preferences')
    def preferences(self, request):
        """GET/PATCH /api/v1/notifications/preferences/."""
        if request.method == 'PATCH':
            serializer = NotificationPreferenceUpdateSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            follow = UserCategoryFollow.objects.filter(
                user=request.user,
                category__slug=serializer.validated_data['category_slug'],
            ).first()
            if follow is None:
                return Response(
                    {'detail': 'You do not follow that category.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            follow.receive_emails = serializer.validated_data['receive_emails']
            follow.save(update_fields=['receive_emails'])
            return Response(NotificationPreferenceSerializer(follow).data)

        follows = UserCategoryFollow.objects.filter(
            user=request.user,
        ).select_related('category')
        return Response(NotificationPreferenceSerializer(follows, many=True).data)


class MovieViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Movies: GET /api/v1/movies/
    Filters: ?search= &category__slug=&genres__slug=&release_year=&language=
             &maturity_rating= &ordering=<upload_time|-title|-view_count|...>
    """
    serializer_class = MovieListSerializer
    lookup_field = 'slug'
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    # Phase 4: additive exact filters used by the catalog grid. The original
    # category__slug filter is unchanged.
    filterset_fields = [
        'category__slug', 'genres__slug', 'release_year',
        'language', 'maturity_rating',
    ]
    search_fields = ['title', 'description', 'category__name']
    ordering_fields = [
        'upload_time', 'title', 'comments_count', 'view_count', 'release_year',
    ]
    ordering = ['-upload_time']

    def get_queryset(self):
        # Public catalogue: unpublished titles must never leak through any
        # action (list, retrieve, trending, search, similar, ...).
        return (
            Movie.objects.filter(is_published=True)
            .select_related('category')
            .prefetch_related('genres', 'cast_credits__person')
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
        Phase 12 additive filters: `category__slug` (or `category`) and
        `ordering`. Default order stays relevance-first.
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
        )

        category_slug = (
            request.query_params.get('category__slug')
            or request.query_params.get('category')
            or ''
        ).strip()
        if category_slug:
            qs = qs.filter(category__slug=category_slug)

        allowed_ordering = {
            'upload_time', '-upload_time', 'title', '-title',
            'view_count', '-view_count', 'release_year', '-release_year',
            'comments_count', '-comments_count',
        }
        ordering = (request.query_params.get('ordering') or '').strip()
        if ordering in allowed_ordering:
            qs = qs.order_by(ordering, '-upload_time')
        else:
            qs = qs.order_by('-rank', '-upload_time')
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

    # -------------------------
    # Phase 3: signed downloads
    # -------------------------

    @action(detail=True, methods=['get'], permission_classes=[IsAuthenticated])
    def download(self, request, slug=None):
        """GET /api/v1/movies/<slug>/download/ — signed watermarked download.

        Never falls back to the legacy `download_link`: that field may point at
        an unwatermarked master and is kept only for API compatibility.
        """
        movie = self.get_object()
        public_id = _cloudinary_public_id(movie)
        if not public_id:
            return Response(
                {'detail': 'No watermarked download is available for this movie.'},
                status=status.HTTP_409_CONFLICT,
            )

        filename = _download_filename(movie)
        try:
            download_url = _signed_download_url(public_id, filename)
        except Exception:
            logger.exception('Cloudinary signed download failed for %s', movie.slug)
            return Response(
                {'detail': 'Download is temporarily unavailable.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        ttl = _download_ttl_seconds()
        expires_in = ttl if ttl > 0 and _auth_token_key(_cloudinary_setting('api_secret')) else 0
        return Response({
            'download_url': download_url,
            'filename': filename,
            'expires_in': expires_in,
            'watermark_transform': getattr(settings, 'WATERMARK_TRANSFORM', ''),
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
    permission_classes = [CanCommentPermission]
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
            movie = Movie.objects.get(slug=movie_slug, is_published=True)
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
            rating_value = int(rating)
        except (TypeError, ValueError):
            return Response(
                {'rating': 'Must be a whole number from 1 to 5.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not 1 <= rating_value <= 5:
            return Response(
                {'rating': 'Must be between 1 and 5.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            movie = Movie.objects.get(slug=movie_slug, is_published=True)
        except Movie.DoesNotExist:
            return Response({'detail': 'Movie not found.'}, status=status.HTTP_404_NOT_FOUND)
        obj, created = MovieRating.objects.update_or_create(
            user=request.user, movie=movie,
            defaults={'rating': rating_value},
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
            movie = Movie.objects.get(slug=movie_slug, is_published=True)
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

# Phase 11: additive httpOnly refresh-cookie flow. Legacy /auth/token/ and
# /auth/token/refresh/ remain unchanged for existing clients.
COOKIE_REFRESH_NAME = 'dusa_refresh_token'
COOKIE_REFRESH_PATH = '/api/v1/auth/'
COOKIE_AUTH_HEADER = 'X-Cookie-Auth'


def _cookie_auth_allowed(request) -> bool:
    """Reject simple cross-site POSTs; a custom header forces a CORS preflight."""
    return request.headers.get(COOKIE_AUTH_HEADER, '').lower() == 'true'


def _set_refresh_cookie(response, token: str):
    lifetime = settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME']
    response.set_cookie(
        COOKIE_REFRESH_NAME,
        token,
        max_age=int(lifetime.total_seconds()),
        path=COOKIE_REFRESH_PATH,
        httponly=True,
        # SameSite=None requires Secure. Loopback origins are treated as secure
        # by modern browsers, so local Vite dev still receives the cookie.
        secure=True,
        samesite='None',
    )
    return response


def _delete_refresh_cookie(response):
    response.delete_cookie(
        COOKIE_REFRESH_NAME,
        path=COOKIE_REFRESH_PATH,
        samesite='None',
    )
    return response


class CookieTokenObtainPairView(TokenObtainPairView):
    """POST /api/v1/auth/token/cookie/ — same login, refresh token in an httpOnly cookie."""

    def post(self, request, *args, **kwargs):
        if not _cookie_auth_allowed(request):
            return Response(
                {'detail': 'Cookie auth header required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        response = super().post(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            refresh = response.data.pop('refresh', None)
            if refresh:
                _set_refresh_cookie(response, refresh)
        return response


class CookieTokenRefreshView(APIView):
    """POST /api/v1/auth/token/cookie/refresh/ — exchange the cookie for a new access token."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        if not _cookie_auth_allowed(request):
            return Response(
                {'detail': 'Cookie auth header required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token = request.COOKIES.get(COOKIE_REFRESH_NAME)
        if not token:
            return Response(
                {'detail': 'Refresh cookie not found.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            refresh = RefreshToken(token)
            access = str(refresh.access_token)
        except TokenError:
            response = Response(
                {'detail': 'Invalid or expired refresh token.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            return _delete_refresh_cookie(response)

        return Response({'access': access})


class CookieLogoutView(APIView):
    """POST /api/v1/auth/token/cookie/logout/ — clear the refresh cookie."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        if not _cookie_auth_allowed(request):
            return Response(
                {'detail': 'Cookie auth header required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return _delete_refresh_cookie(Response({'detail': 'Signed out.'}))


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


class MeSettingsView(generics.UpdateAPIView):
    """PATCH /api/v1/auth/settings/ - update your own profile fields.

    Separate from GET /auth/me/ so the existing response shape (including
    is_staff) stays untouched for every current client.
    """
    serializer_class = UserSettingsSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['patch', 'options']

    def get_object(self):
        return self.request.user


class ChangePasswordView(generics.GenericAPIView):
    """POST /api/v1/auth/password/ - change your own password."""
    serializer_class = PasswordChangeSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['post', 'options']

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'detail': 'Password changed.'})


class PasswordResetRequestView(generics.GenericAPIView):
    """POST /api/v1/auth/password/reset/request/ - email a signed reset link.

    Always returns the same generic message so callers cannot enumerate which
    email addresses have accounts.
    """
    serializer_class = PasswordResetRequestSerializer
    permission_classes = [AllowAny]
    http_method_names = ['post', 'options']

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = User.objects.filter(
            email__iexact=serializer.validated_data['email'],
        ).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = (
                f"{settings.FRONTEND_URL.rstrip('/')}/reset-password"
                f"?uid={uid}&token={token}"
            )
            try:
                send_mail(
                    'Reset your Dusafilms password',
                    (
                        f"Hi {user.first_name or user.username},\n\n"
                        f"Use this link to choose a new password:\n{link}\n\n"
                        "If you did not request this, you can ignore this email.\n"
                        "The link stops working once your password changes.\n"
                    ),
                    settings.DEFAULT_FROM_EMAIL or 'webmaster@localhost',
                    [user.email],
                    fail_silently=False,
                )
            except Exception:
                # Never disclose delivery failure to an anonymous caller.
                logger.exception('Password reset email failed for user %s', user.pk)

        return Response({
            'detail': 'If an account exists for that email, a reset link has been sent.',
        })


class PasswordResetConfirmView(generics.GenericAPIView):
    """POST /api/v1/auth/password/reset/confirm/ - set a new password."""
    serializer_class = PasswordResetConfirmSerializer
    permission_classes = [AllowAny]
    http_method_names = ['post', 'options']

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'detail': 'Password reset. You can now sign in.'})
