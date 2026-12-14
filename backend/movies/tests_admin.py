from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings

from movies.models import Category, Movie


@override_settings(
    ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"],
    WHITENOISE_MANIFEST_STRICT=False,
    SECURE_SSL_REDIRECT=False,
)
class MovieAdminTests(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.admin = user_model.objects.create_superuser(
            username="admin",
            email="admin@example.com",
            password="pass-12345-strong",
        )
        self.category = Category.objects.create(name="Action", slug="action")
        self.client.force_login(self.admin)

    def test_movie_add_page_renders(self):
        response = self.client.get("/admin/movies/movie/add/")
        self.assertEqual(response.status_code, 200)

    def test_movie_add_post_creates_movie(self):
        response = self.client.post(
            "/admin/movies/movie/add/",
            {
                "title": "Admin Created Movie",
                "description": "Created from the Django admin.",
                "category": str(self.category.id),
                "video_url": "https://example.com/video.mp4",
                "is_published": "on",
                "is_approved": "on",
                "duration_seconds": "0",
                "view_count": "0",
                "comments_count": "0",
                "cast_credits-TOTAL_FORMS": "0",
                "cast_credits-INITIAL_FORMS": "0",
                "cast_credits-MIN_NUM_FORMS": "0",
                "cast_credits-MAX_NUM_FORMS": "1000",
                "_save": "Save",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.assertTrue(Movie.objects.filter(title="Admin Created Movie").exists())
