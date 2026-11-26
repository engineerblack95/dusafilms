from django.contrib import admin
from django import forms
from django.db.models import Count, Avg
from django.utils.html import format_html
from .models import (
    Category, Movie, Comment, Reply, WatchedMovie, 
    UserCategoryFollow, WatchLater, MovieRating, WatchProgress, 
    NotificationLog, TeamMember, Person, CastCredit
)


# Add this custom form for Movie
class MovieAdminForm(forms.ModelForm):
    class Meta:
        model = Movie
        fields = '__all__'
    
    def clean_thumbnail(self):
        """Validate that thumbnail is an image and not too large"""
        thumbnail = self.cleaned_data.get('thumbnail')
        
        if thumbnail:
            # Check if it's a file upload
            if hasattr(thumbnail, 'size'):
                # Limit thumbnail to 5MB
                if thumbnail.size > 5 * 1024 * 1024:  # 5MB
                    raise forms.ValidationError(
                        'Thumbnail image must be less than 5MB. '
                        'Current file size: {:.2f} MB'.format(thumbnail.size / (1024 * 1024))
                    )
                
                # Check file extension
                ext = thumbnail.name.split('.')[-1].lower()
                allowed_extensions = ['jpg', 'jpeg', 'png', 'gif', 'webp']
                if ext not in allowed_extensions:
                    raise forms.ValidationError(
                        f'Invalid file type. Allowed: {", ".join(allowed_extensions)}'
                    )
        
        return thumbnail
    
    def clean_video_url(self):
        """Clean and validate video URL"""
        video_url = self.cleaned_data.get('video_url')
        
        if video_url:
            # Check if it's a URL
            if not video_url.startswith(('http://', 'https://')):
                raise forms.ValidationError('Enter a valid URL starting with http:// or https://')
        
        return video_url


class CastCreditInline(admin.TabularInline):
    """Phase 6: edit a movie's cast/crew credits inline (through model)."""
    model = CastCredit
    extra = 1
    autocomplete_fields = ('person',)
    fields = ('person', 'role', 'character', 'order')


@admin.register(Person)
class PersonAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'photo_preview')
    prepopulated_fields = {'slug': ('name',)}
    search_fields = ('name',)
    readonly_fields = ('photo_preview',)

    def photo_preview(self, obj):
        try:
            if obj.photo:
                return format_html(
                    '<img src="{}" style="max-height:120px;border-radius:6px;" alt="photo">',
                    obj.photo.url,
                )
        except Exception:
            pass
        return "—"
    photo_preview.short_description = "Photo preview"


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "followers_count")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)
    
    def followers_count(self, obj):
        """Display number of users following this category"""
        return obj.followers.count()
    followers_count.short_description = "Followers"


@admin.register(Movie)
class MovieAdmin(admin.ModelAdmin):
    form = MovieAdminForm
    inlines = (CastCreditInline,)
    list_display = (
        "title", "category", "upload_time",
        "is_published", "is_featured", "release_year", "duration_seconds",
        "display_comments_count", "display_ratings_count", "display_average_rating",
    )
    list_filter = ("is_published", "is_featured", "category", "genres", "upload_time")
    search_fields = ("title", "description")
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = (
        "upload_time", "view_count",
        "thumbnail_preview", "backdrop_preview", "video_status",
    )
    actions = ["publish_movies", "unpublish_movies", "feature_movies", "unfeature_movies"]

    def get_queryset(self, request):
        """Optimize queryset with annotations for ratings"""
        queryset = super().get_queryset(request)
        # Annotate with ratings count and average (comments_count is already a field)
        return queryset.annotate(
            _ratings_count=Count('ratings', distinct=True),
            _average_rating=Avg('ratings__rating')
        ).prefetch_related('genres')
    
    def get_form(self, request, obj=None, **kwargs):
        """Add help text for fields"""
        form = super().get_form(request, obj, **kwargs)
        form.base_fields['thumbnail'].help_text = "Upload a thumbnail image (JPG, PNG, GIF) - Max 5MB. DO NOT upload videos here."
        form.base_fields['video_url'].help_text = "External video URL (archive.org, etc.). Used when no Cloudinary video is set."
        form.base_fields['download_link'].help_text = "Optional: Add a download link for this movie."
        return form

    # ----- media previews (read-only helpers) -----
    def thumbnail_preview(self, obj):
        try:
            if obj.thumbnail:
                return format_html(
                    '<img src="{}" style="max-height:120px;border-radius:6px;" alt="thumbnail">',
                    obj.thumbnail.url,
                )
        except Exception:
            pass
        return "—"
    thumbnail_preview.short_description = "Thumbnail preview"

    def backdrop_preview(self, obj):
        try:
            if obj.backdrop:
                return format_html(
                    '<img src="{}" style="max-height:120px;border-radius:6px;" alt="backdrop">',
                    obj.backdrop.url,
                )
        except Exception:
            pass
        return "—"
    backdrop_preview.short_description = "Backdrop preview"

    def video_status(self, obj):
        if obj.cloudinary_video:
            return format_html('<b style="color:#1a7f37;">Cloudinary master ✓</b>')
        if obj.hls_url:
            return format_html('<b style="color:#1a7f37;">HLS ready ✓</b>')
        if obj.video_url:
            return format_html('<b style="color:#9a6700;">External URL</b>')
        return format_html('<b style="color:#cf222e;">No video</b>')
    video_status.short_description = "Video status"

    # ----- bulk actions -----
    @admin.action(description="Publish selected movies")
    def publish_movies(self, request, queryset):
        updated = queryset.update(is_published=True)
        self.message_user(request, f"{updated} movie(s) published.")

    @admin.action(description="Unpublish selected movies")
    def unpublish_movies(self, request, queryset):
        updated = queryset.update(is_published=False)
        self.message_user(request, f"{updated} movie(s) unpublished.")

    @admin.action(description="Feature selected movies")
    def feature_movies(self, request, queryset):
        updated = queryset.update(is_featured=True)
        self.message_user(request, f"{updated} movie(s) featured.")

    @admin.action(description="Unfeature selected movies")
    def unfeature_movies(self, request, queryset):
        updated = queryset.update(is_featured=False)
        self.message_user(request, f"{updated} movie(s) unfeatured.")
    
    def display_comments_count(self, obj):
        """Display number of comments from cached field"""
        return obj.comments_count
    display_comments_count.short_description = "Comments"
    display_comments_count.admin_order_field = "comments_count"
    
    def display_ratings_count(self, obj):
        """Display number of ratings"""
        # Use annotated value if available, otherwise calculate
        if hasattr(obj, '_ratings_count'):
            return obj._ratings_count
        return obj.ratings.count()
    display_ratings_count.short_description = "Ratings"
    display_ratings_count.admin_order_field = "_ratings_count"
    
    def display_average_rating(self, obj):
        """Display average rating with stars"""
        # Use annotated value if available, otherwise calculate
        if hasattr(obj, '_average_rating') and obj._average_rating:
            avg = obj._average_rating
            return f"{avg:.1f} ⭐"
        
        # Fallback to calculation
        avg = obj.ratings.aggregate(avg=Avg('rating'))['avg']
        if avg:
            return f"{avg:.1f} ⭐"
        return "No ratings"
    display_average_rating.short_description = "Avg Rating"
    display_average_rating.admin_order_field = "_average_rating"


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("movie", "user_name", "created_at", "is_approved", "likes_count")
    search_fields = ("user__username", "text", "guest_name")
    list_filter = ("movie", "is_approved", "created_at")
    list_editable = ("is_approved",)
    
    def get_queryset(self, request):
        """Optimize queryset with select_related and annotations"""
        return super().get_queryset(request).select_related('user', 'movie').annotate(
            _likes_count=Count('likes', distinct=True)
        )
    
    def user_name(self, obj):
        """
        Display the username of the commenter safely.
        Handles deleted or anonymous users.
        """
        if obj.user:
            return obj.user.username
        return obj.guest_name or "Anonymous"
    user_name.admin_order_field = "user"
    user_name.short_description = "User Name"
    
    def likes_count(self, obj):
        """Display number of likes"""
        if hasattr(obj, '_likes_count'):
            return obj._likes_count
        return obj.likes.count()
    likes_count.short_description = "Likes"
    
    actions = ['approve_comments', 'disapprove_comments']
    
    def approve_comments(self, request, queryset):
        """Approve selected comments"""
        updated = queryset.update(is_approved=True)
        # Update comment counts for affected movies
        for comment in queryset:
            comment.movie.update_comments_count()
        self.message_user(request, f"{updated} comments approved.")
    approve_comments.short_description = "Approve selected comments"
    
    def disapprove_comments(self, request, queryset):
        """Disapprove selected comments"""
        updated = queryset.update(is_approved=False)
        # Update comment counts for affected movies
        for comment in queryset:
            comment.movie.update_comments_count()
        self.message_user(request, f"{updated} comments disapproved.")
    disapprove_comments.short_description = "Disapprove selected comments"


@admin.register(Reply)
class ReplyAdmin(admin.ModelAdmin):
    list_display = ("comment", "user_name", "created_at", "is_approved")
    search_fields = ("user__username", "text", "guest_name")
    list_filter = ("is_approved", "created_at")
    list_editable = ("is_approved",)
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'comment__movie')
    
    def user_name(self, obj):
        """Display username safely"""
        if obj.user:
            return obj.user.username
        return obj.guest_name or "Anonymous"
    user_name.short_description = "User Name"
    
    def save_model(self, request, obj, form, change):
        """Update movie comment count when reply is saved"""
        super().save_model(request, obj, form, change)
        if obj.comment and obj.comment.movie:
            obj.comment.movie.update_comments_count()


@admin.register(WatchedMovie)
class WatchedMovieAdmin(admin.ModelAdmin):
    list_display = ("user", "movie", "watched_at")
    list_filter = ("watched_at",)
    search_fields = ("user__username", "movie__title")
    readonly_fields = ("watched_at",)
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'movie')


# ============================================
# ADMIN REGISTRATIONS FOR NOTIFICATIONS & FEATURES
# ============================================

@admin.register(UserCategoryFollow)
class UserCategoryFollowAdmin(admin.ModelAdmin):
    list_display = ("user", "category", "followed_at", "receive_emails")
    list_filter = ("receive_emails", "category", "followed_at")
    search_fields = ("user__username", "user__email", "category__name")
    readonly_fields = ("followed_at",)
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'category')


@admin.register(WatchLater)
class WatchLaterAdmin(admin.ModelAdmin):
    list_display = ("user", "movie", "added_at")
    search_fields = ("user__username", "movie__title")
    list_filter = ("added_at",)
    readonly_fields = ("added_at",)
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'movie')


@admin.register(MovieRating)
class MovieRatingAdmin(admin.ModelAdmin):
    list_display = ("user", "movie", "rating", "created_at", "updated_at")
    list_filter = ("rating", "created_at")
    search_fields = ("user__username", "movie__title")
    readonly_fields = ("created_at", "updated_at")
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'movie')


@admin.register(WatchProgress)
class WatchProgressAdmin(admin.ModelAdmin):
    list_display = ("user", "movie", "progress_percent", "last_watched")
    list_filter = ("last_watched",)
    search_fields = ("user__username", "movie__title")
    readonly_fields = ("last_watched",)
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'movie')


@admin.register(NotificationLog)
class NotificationLogAdmin(admin.ModelAdmin):
    list_display = ("user", "notification_type", "movie", "category", "sent_at", "status")
    list_filter = ("notification_type", "status", "sent_at")
    search_fields = ("user__email", "movie__title", "category__name")
    readonly_fields = ("sent_at", "error_message")
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user', 'movie', 'category')
    
    def has_add_permission(self, request):
        """Disable adding notification logs manually"""
        return False
    
    def has_change_permission(self, request, obj=None):
        """Disable editing notification logs"""
        return False


# ============================================
# TEAM MEMBER ADMIN REGISTRATION
# ============================================

@admin.register(TeamMember)
class TeamMemberAdmin(admin.ModelAdmin):
    list_display = ('name', 'role', 'job_title', 'display_order', 'is_active', 'created_at')
    list_filter = ('role', 'is_active')
    search_fields = ('name', 'bio', 'email', 'phone')
    list_editable = ('display_order', 'is_active')
    list_display_links = ('name',)
    
    fieldsets = (
        ('Personal Information', {
            'fields': ('name', 'role', 'job_title', 'bio', 'photo')
        }),
        ('Contact Information', {
            'fields': ('email', 'phone', 'whatsapp', 'linkedin')
        }),
        ('Display Settings', {
            'fields': ('display_order', 'is_active')
        }),
    )
    
    def get_queryset(self, request):
        """Optimize queryset with ordering"""
        return super().get_queryset(request).order_by('display_order', 'name')