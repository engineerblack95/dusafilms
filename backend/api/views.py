from django.contrib.auth import get_user_model
from django.db.models import Avg, Count
from rest_framework import viewsets, generics, status, filters
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from django_filters.rest_framework import DjangoFilterBackend

from movies.models import (
    Category, Movie, Comment, WatchLater, MovieRating,
    WatchProgress, WatchedMovie, TeamMember,
)
from announcements.models import Announcement
from contact.models import ContactMessage

from .serializers import (
    CategorySerializer, MovieListSerializer, MovieDetailSerializer,
    CommentSerializer, WatchLaterSerializer, MovieRatingSerializer,
    WatchProgressSerializer, WatchedMovieSerializer, AnnouncementSerializer,
    TeamMemberSerializer, ContactMessageSerializer,
    UserSerializer, RegisterSerializer,
)

User = get_user_model()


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


class MovieViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Movies: GET /api/v1/movies/
    Filters: ?search= &category=<slug> &ordering=<upload_time|-title|...>
    """
    serializer_class = MovieListSerializer
    lookup_field = 'slug'
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category__slug']
    search_fields = ['title', 'description', 'category__name']
    ordering_fields = ['upload_time', 'title', 'comments_count']
    ordering = ['-upload_time']

    def get_queryset(self):
        return Movie.objects.select_related('category').all()

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return MovieDetailSerializer
        return MovieListSerializer

    @action(detail=False, methods=['get'])
    def trending(self, request):
        """Most commented movies - GET /api/v1/movies/trending/"""
        qs = self.get_queryset().annotate(num_comments=Count('movie_comments')) \
            .order_by('-num_comments', '-upload_time')
        page = self.paginate_queryset(qs)
        serializer = MovieListSerializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    @action(detail=False, methods=['get'])
    def new_releases(self, request):
        """Newest movies - GET /api/v1/movies/new_releases/"""
        qs = self.get_queryset().order_by('-upload_time')
        page = self.paginate_queryset(qs)
        serializer = MovieListSerializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    @action(detail=False, methods=['get'])
    def top_rated(self, request):
        """Highest average rating - GET /api/v1/movies/top_rated/"""
        qs = self.get_queryset().annotate(avg_rating=Avg('ratings__rating')) \
            .filter(avg_rating__isnull=False).order_by('-avg_rating', '-upload_time')
        page = self.paginate_queryset(qs)
        serializer = MovieListSerializer(page, many=True)
        return self.get_paginated_response(serializer.data)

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
    """POST /api/v1/progress/ with {movie_slug, progress_percent} - upsert, enables Continue Watching."""
    serializer_class = WatchProgressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WatchProgress.objects.filter(user=self.request.user) \
            .select_related('movie__category').order_by('-last_watched')

    def create(self, request, *args, **kwargs):
        movie_slug = request.data.get('movie_slug')
        percent = request.data.get('progress_percent')
        if not movie_slug or percent is None:
            return Response({'detail': 'movie_slug and progress_percent are required.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            movie = Movie.objects.get(slug=movie_slug)
        except Movie.DoesNotExist:
            return Response({'detail': 'Movie not found.'}, status=status.HTTP_404_NOT_FOUND)
        WatchProgress.objects.update_or_create(
            user=request.user, movie=movie,
            defaults={'progress_percent': float(percent)},
        )
        # Also record as watched (used by history)
        WatchedMovie.objects.get_or_create(user=request.user, movie=movie)
        return Response({'detail': 'Progress saved.'}, status=status.HTTP_201_CREATED)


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
