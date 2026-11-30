import re

from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from movies.models import (
    Category, Movie, Comment, Reply, WatchLater, MovieRating,
    WatchProgress, WatchedMovie, TeamMember, Person, CastCredit,
    NotificationLog, UserCategoryFollow,
)
from announcements.models import Announcement
from contact.models import ContactMessage


def _clean_time_ago(value):
    """Normalize Django's timesince() output (non-breaking spaces) for JSON."""
    return value.replace('\u00a0', ' ') if value else value


class CategorySerializer(serializers.ModelSerializer):
    movies_count = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'image_url', 'image', 'movies_count', 'followers_count']

    def get_movies_count(self, obj):
        # Counts shown in public catalogue responses exclude unpublished drafts.
        return obj.movies.filter(is_published=True).count()

    def get_image_url(self, obj):
        try:
            return obj.image.url if obj.image else None
        except Exception:
            return None

    def get_image(self, obj):
        # Spec-compatible alias of image_url (no client breakage).
        return self.get_image_url(obj)


class MovieListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for horizontal rows / grids."""
    category = CategorySerializer(read_only=True)
    thumbnail_url = serializers.SerializerMethodField()
    backdrop_url = serializers.SerializerMethodField()
    hero_url = serializers.SerializerMethodField()
    time_ago = serializers.SerializerMethodField()
    genres = serializers.SerializerMethodField()
    categories = serializers.SerializerMethodField()
    cloudinary_ready = serializers.SerializerMethodField()

    class Meta:
        model = Movie
        fields = [
            'id', 'title', 'slug', 'description', 'category',
            'thumbnail_url', 'video_url', 'upload_time', 'time_ago',
            'average_rating', 'ratings_count', 'comments_count',
            # Phase 1 additions
            'backdrop_url', 'duration_seconds', 'release_year',
            # Phase 12: single hero image alias (backdrop -> thumbnail fallback)
            'hero_url',
            'maturity_rating', 'language', 'country', 'view_count',
            'is_featured', 'is_published', 'genres', 'categories',
            'cloudinary_ready',
        ]

    def get_thumbnail_url(self, obj):
        try:
            return obj.thumbnail.url if obj.thumbnail else None
        except Exception:
            return None

    def get_backdrop_url(self, obj):
        try:
            return obj.backdrop.url if obj.backdrop else None
        except Exception:
            return None

    def get_hero_url(self, obj):
        """Phase 12: dedicated backdrop when present, thumbnail as fallback."""
        return self.get_backdrop_url(obj) or self.get_thumbnail_url(obj)

    def get_time_ago(self, obj):
        return _clean_time_ago(obj.time_ago)

    def get_genres(self, obj):
        # Names only in list payloads (cheap; prefetched by the viewset).
        return [g.name for g in obj.genres.all()]

    def get_categories(self, obj):
        names = [g.name for g in obj.genres.all()]
        if obj.category and obj.category.name not in names:
            names.insert(0, obj.category.name)
        return names

    def get_cloudinary_ready(self, obj):
        """Whether a Cloudinary master exists — never expose its URL."""
        return bool(obj.cloudinary_video)


class CastCreditSerializer(serializers.ModelSerializer):
    """Phase 6: stable cast shape (person id/name/role/photo + credit order)."""
    id = serializers.IntegerField(source='person.id', read_only=True)
    person_id = serializers.IntegerField(read_only=True)
    slug = serializers.CharField(source='person.slug', read_only=True)
    name = serializers.CharField(source='person.name', read_only=True)
    role = serializers.SerializerMethodField()
    character = serializers.CharField(read_only=True)
    order = serializers.IntegerField(read_only=True)
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = CastCredit
        fields = [
            'id', 'person_id', 'slug', 'name', 'role', 'character',
            'order', 'photo_url',
        ]

    def get_role(self, obj):
        return obj.character or obj.role

    def get_photo_url(self, obj):
        try:
            return obj.person.photo.url if obj.person.photo else None
        except Exception:
            return None


class PersonListSerializer(serializers.ModelSerializer):
    """Lightweight public person record for the people index."""
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = Person
        fields = ['id', 'slug', 'name', 'photo_url']

    def get_photo_url(self, obj):
        try:
            return obj.photo.url if obj.photo else None
        except Exception:
            return None


class PersonCreditSerializer(serializers.ModelSerializer):
    """A person's credit with the movie summary needed for profile pages."""
    movie_id = serializers.IntegerField(source='movie.id', read_only=True)
    slug = serializers.CharField(source='movie.slug', read_only=True)
    title = serializers.CharField(source='movie.title', read_only=True)
    thumbnail_url = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    job = serializers.CharField(source='role', read_only=True)

    class Meta:
        model = CastCredit
        fields = [
            'movie_id', 'slug', 'title', 'thumbnail_url',
            'role', 'job', 'character', 'order',
        ]

    def get_role(self, obj):
        return obj.character or obj.role

    def get_thumbnail_url(self, obj):
        try:
            return obj.movie.thumbnail.url if obj.movie.thumbnail else None
        except Exception:
            return None


class PersonDetailSerializer(PersonListSerializer):
    """Full person profile: bio plus published movie credits."""
    bio = serializers.CharField(read_only=True)
    credits = serializers.SerializerMethodField()

    class Meta(PersonListSerializer.Meta):
        fields = PersonListSerializer.Meta.fields + ['bio', 'credits']

    def get_credits(self, obj):
        return PersonCreditSerializer(obj.credits.all(), many=True).data


class NotificationLogSerializer(serializers.ModelSerializer):
    """Phase 9: a user's own email delivery log (no raw error details)."""
    movie_title = serializers.SerializerMethodField()
    movie_slug = serializers.SerializerMethodField()
    category_name = serializers.SerializerMethodField()
    category_slug = serializers.SerializerMethodField()

    class Meta:
        model = NotificationLog
        fields = [
            'id', 'notification_type', 'status', 'sent_at',
            'movie_title', 'movie_slug', 'category_name', 'category_slug',
        ]

    def get_movie_title(self, obj):
        return obj.movie.title if obj.movie_id else None

    def get_movie_slug(self, obj):
        return obj.movie.slug if obj.movie_id else None

    def get_category_name(self, obj):
        return obj.category.name if obj.category_id else None

    def get_category_slug(self, obj):
        return obj.category.slug if obj.category_id else None


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    """Phase 9: a followed category and its email toggle."""
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = UserCategoryFollow
        fields = [
            'id', 'category_slug', 'category_name',
            'receive_emails', 'followed_at',
        ]
        read_only_fields = ['id', 'category_slug', 'category_name', 'followed_at']


class NotificationPreferenceUpdateSerializer(serializers.Serializer):
    """Phase 9: PATCH body for one followed category's email toggle."""
    category_slug = serializers.SlugField()
    receive_emails = serializers.BooleanField()


class MovieDetailSerializer(MovieListSerializer):
    """Full serializer for the movie detail page."""
    # Legacy field names stay in the payload for API compatibility, but raw
    # playback/master URLs are never returned: /stream/ and /download/ are the
    # only authenticated sources for media.
    download_link = serializers.SerializerMethodField()
    hls_url = serializers.SerializerMethodField()
    download_endpoint = serializers.SerializerMethodField()
    download_available = serializers.SerializerMethodField()
    related = serializers.SerializerMethodField()
    related_movies = serializers.SerializerMethodField()
    genres = CategorySerializer(many=True, read_only=True)  # full nested in detail
    cast = serializers.SerializerMethodField()

    class Meta(MovieListSerializer.Meta):
        fields = MovieListSerializer.Meta.fields + [
            'download_link', 'download_endpoint', 'download_available',
            'related', 'related_movies',
            'hls_url', 'trailer_url', 'cast',
        ]

    def get_download_link(self, obj):
        # Never leak an unwatermarked master, even when a legacy value exists.
        return None

    def get_hls_url(self, obj):
        # Playback is watermarked and signed by /stream/ only.
        return None

    def get_download_endpoint(self, obj):
        return f'/api/v1/movies/{obj.slug}/download/'

    def get_download_available(self, obj):
        return bool(obj.cloudinary_video) or 'cloudinary.com/' in (obj.hls_url or '')

    def get_related(self, obj):
        return MovieListSerializer(obj.related_movies, many=True).data

    def get_related_movies(self, obj):
        # Spec-compatible alias of `related`.
        return self.get_related(obj)

    def get_cast(self, obj):
        # Use the prefetched `cast_credits__person` relation from the viewset.
        credits = obj.cast_credits.all()
        return CastCreditSerializer(credits, many=True).data


class ReplySerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True, default=None)
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = Reply
        fields = [
            'id', 'username', 'guest_name', 'text', 'created_at',
            'time_ago', 'likes_count', 'avatar_url',
        ]

    def get_time_ago(self, obj):
        return _clean_time_ago(obj.time_ago)

    def get_avatar_url(self, obj):
        if obj.user:
            try:
                return obj.user.profile.profile_photo.url
            except Exception:
                pass
        return None


class CommentSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True, default=None)
    avatar_url = serializers.SerializerMethodField()
    replies = ReplySerializer(many=True, read_only=True)

    class Meta:
        model = Comment
        fields = [
            'id', 'movie', 'username', 'guest_name', 'text', 'created_at', 'time_ago',
            'likes_count', 'replies_count', 'replies', 'avatar_url',
        ]

    def get_time_ago(self, obj):
        return _clean_time_ago(obj.time_ago)

    def get_avatar_url(self, obj):
        if obj.user:
            try:
                return obj.user.profile.profile_photo.url
            except Exception:
                pass
        return None


class WatchLaterSerializer(serializers.ModelSerializer):
    movie = MovieListSerializer(read_only=True)

    class Meta:
        model = WatchLater
        fields = ['id', 'movie', 'added_at']


class MovieRatingSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = MovieRating
        fields = ['id', 'username', 'movie', 'rating', 'created_at']
        read_only_fields = ['user', 'movie']

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class WatchProgressSerializer(serializers.ModelSerializer):
    movie_slug = serializers.CharField(source='movie.slug', read_only=True)

    class Meta:
        model = WatchProgress
        fields = ['id', 'movie', 'movie_slug', 'progress_percent', 'last_watched']
        read_only_fields = ['user', 'movie']


class ContinueWatchingSerializer(serializers.ModelSerializer):
    """Phase 1: /api/v1/movies/continue-watching/ — progress + full movie card."""
    movie = MovieListSerializer(read_only=True)

    class Meta:
        model = WatchProgress
        fields = ['id', 'movie', 'progress_percent', 'last_watched']


class WatchedMovieSerializer(serializers.ModelSerializer):
    movie = MovieListSerializer(read_only=True)

    class Meta:
        model = WatchedMovie
        fields = ['id', 'movie', 'watched_at']


class AnnouncementSerializer(serializers.ModelSerializer):
    created_by = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Announcement
        fields = ['id', 'title', 'message', 'created_by', 'created_at']


class TeamMemberSerializer(serializers.ModelSerializer):
    # The model exposes get_display_role(); SerializerMethodField publishes it
    # under the existing `display_role` response field name.
    display_role = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = TeamMember
        fields = [
            'id', 'name', 'role', 'display_role', 'bio', 'photo_url',
            'email', 'phone', 'whatsapp', 'linkedin', 'display_order',
        ]

    def get_photo_url(self, obj):
        try:
            return obj.photo.url if obj.photo else None
        except Exception:
            return None

    def get_display_role(self, obj):
        return obj.get_display_role()


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ['id', 'name', 'email', 'message', 'created_at']
        read_only_fields = ['id', 'created_at']


# -----------------------------
# AUTH
# -----------------------------

class UserSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'is_staff', 'avatar_url']

    def get_avatar_url(self, obj):
        try:
            return obj.profile.profile_photo.url
        except Exception:
            return None


class UserSettingsSerializer(serializers.ModelSerializer):
    """Phase 5: safe, self-service profile update (never exposes is_staff)."""
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'avatar_url']
        read_only_fields = ['id', 'avatar_url']
        extra_kwargs = {
            'email': {'required': False, 'allow_blank': True},
            'first_name': {'required': False, 'allow_blank': True},
            'last_name': {'required': False, 'allow_blank': True},
        }

    def validate_username(self, value):
        value = value.strip().lower()
        if not re.fullmatch(r'[a-zA-Z0-9_.-]{3,30}', value):
            raise serializers.ValidationError(
                'Use 3–30 letters, numbers, dots, dashes or underscores.'
            )
        if User.objects.filter(username__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Username already taken.')
        return value

    def validate_email(self, value):
        value = (value or '').strip()
        if value and User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Email already registered.')
        return value

    def get_avatar_url(self, obj):
        try:
            return obj.profile.profile_photo.url
        except Exception:
            return None


class PasswordChangeSerializer(serializers.Serializer):
    """Phase 5: authenticated password change with current-password check."""
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    new_password2 = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect.')
        return value

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password2']:
            raise serializers.ValidationError({
                'new_password2': 'Passwords do not match.',
            })
        return attrs

    def save(self):
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.save(update_fields=['password'])
        return user


def _user_from_reset_uid(uid):
    """Decode a reset uid without revealing why it failed."""
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        return User.objects.filter(pk=user_id).first()
    except (TypeError, ValueError, OverflowError, UnicodeDecodeError):
        return None


class PasswordResetRequestSerializer(serializers.Serializer):
    """Phase 7: request a reset link without revealing account existence."""
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Phase 7: consume a signed Django token and set a new password."""
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)
    new_password2 = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = _user_from_reset_uid(attrs['uid'])
        if user is None or not default_token_generator.check_token(user, attrs['token']):
            raise serializers.ValidationError({
                'token': 'This password reset link is invalid or has expired.',
            })
        if attrs['new_password'] != attrs['new_password2']:
            raise serializers.ValidationError({
                'new_password2': 'Passwords do not match.',
            })
        try:
            validate_password(attrs['new_password'], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)})
        attrs['user'] = user
        return attrs

    def save(self):
        user = self.validated_data['user']
        user.set_password(self.validated_data['new_password'])
        user.save(update_fields=['password'])
        return user


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name']

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Username already taken.")
        return value.lower()

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Email already registered.")
        return value

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
        )
        return user
