"""Phase 1 API tests.

Covers the new @action endpoints and the additive serializer fields:
  - movies/trending, movies/new-releases, movies/featured
  - movies/search (Postgres full-text)
  - movies/<slug>/similar, movies/<slug>/view
  - movies/continue-watching (JWT + 1 < progress <= 95)
  - categories/<slug>/subscribe, unsubscribe, followers
  - no raw Cloudinary master URL is ever serialized
"""

from django.core.cache import cache
from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie, UserCategoryFollow, WatchProgress


class Phase1APITestCase(APITestCase):
    def setUp(self):
        # Throttling counters live in the cache; reset so a full test run
        # never trips the anonymous 30/min limit.
        cache.clear()

        self.action = Category.objects.create(name="Action")
        self.drama = Category.objects.create(name="Drama")

        self.movie_a = Movie.objects.create(
            title="Galactic Test Odyssey",
            description="A test movie about space exploration.",
            category=self.action,
            view_count=10,
            is_featured=True,
        )
        self.movie_a.genres.add(self.action)

        self.movie_b = Movie.objects.create(
            title="Second Test Feature",
            description="Another test movie.",
            category=self.drama,
            view_count=50,
        )
        self.movie_b.genres.add(self.action)

        self.movie_c = Movie.objects.create(
            title="Unrelated Comedy",
            description="Nothing in common.",
            category=self.drama,
            view_count=5,
        )

        self.unpublished = Movie.objects.create(
            title="Hidden Draft",
            description="Not published yet.",
            category=self.action,
            is_published=False,
        )

        self.user = User.objects.create_user(
            username="phase1user", email="phase1@example.com", password="TestPass123!",
        )

    # ------------------------------------------------------------------
    # helpers
    # ------------------------------------------------------------------
    def _results(self, response):
        data = response.json()
        return data["results"] if isinstance(data, dict) and "results" in data else data

    def _slugs(self, response):
        return [m["slug"] for m in self._results(response)]

    # ------------------------------------------------------------------
    # trending / new releases / featured
    # ------------------------------------------------------------------
    def test_trending_orders_by_view_count(self):
        response = self.client.get("/api/v1/movies/trending/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(self._slugs(response)[0], self.movie_b.slug)
        self.assertNotIn(self.unpublished.slug, self._slugs(response))

    def test_new_releases_underscore_and_hyphen_aliases(self):
        for url in ("/api/v1/movies/new_releases/", "/api/v1/movies/new-releases/"):
            response = self.client.get(url)
            self.assertEqual(response.status_code, status.HTTP_200_OK, url)
            self.assertNotIn(self.unpublished.slug, self._slugs(response))

    def test_featured_only_returns_featured(self):
        response = self.client.get("/api/v1/movies/featured/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = self._slugs(response)
        self.assertIn(self.movie_a.slug, slugs)
        self.assertNotIn(self.movie_b.slug, slugs)

    # ------------------------------------------------------------------
    # search
    # ------------------------------------------------------------------
    def test_search_matches_title_and_hides_unpublished(self):
        response = self.client.get("/api/v1/movies/search/", {"q": "Galactic"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn(self.movie_a.slug, self._slugs(response))

        hidden = self.client.get("/api/v1/movies/search/", {"q": "Hidden"})
        self.assertEqual(hidden.status_code, status.HTTP_200_OK)
        self.assertNotIn(self.unpublished.slug, self._slugs(hidden))

    def test_search_without_term_returns_empty_page(self):
        response = self.client.get("/api/v1/movies/search/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()["count"], 0)

    # ------------------------------------------------------------------
    # similar / view
    # ------------------------------------------------------------------
    def test_similar_shares_genre_and_excludes_self(self):
        response = self.client.get(f"/api/v1/movies/{self.movie_a.slug}/similar/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = self._slugs(response)
        self.assertNotIn(self.movie_a.slug, slugs)
        self.assertIn(self.movie_b.slug, slugs)

    def test_view_increments_atomically(self):
        url = f"/api/v1/movies/{self.movie_a.slug}/view/"
        first = self.client.post(url)
        second = self.client.post(url)
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.movie_a.refresh_from_db()
        self.assertEqual(self.movie_a.view_count, 12)

    # ------------------------------------------------------------------
    # continue watching
    # ------------------------------------------------------------------
    def test_continue_watching_requires_auth(self):
        response = self.client.get("/api/v1/movies/continue-watching/")
        self.assertIn(
            response.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_continue_watching_empty_for_fresh_user(self):
        self.client.force_authenticate(self.user)
        response = self.client.get("/api/v1/movies/continue-watching/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()["count"], 0)

    def test_continue_watching_filters_progress_window(self):
        WatchProgress.objects.create(
            user=self.user, movie=self.movie_a, progress_percent=42.5,
        )
        WatchProgress.objects.create(
            user=self.user, movie=self.movie_b, progress_percent=100,
        )
        self.client.force_authenticate(self.user)
        response = self.client.get("/api/v1/movies/continue-watching/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.json()["results"]
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["movie"]["slug"], self.movie_a.slug)
        self.assertAlmostEqual(results[0]["progress_percent"], 42.5)

    # ------------------------------------------------------------------
    # category subscriptions
    # ------------------------------------------------------------------
    def test_subscribe_requires_auth(self):
        response = self.client.post(f"/api/v1/categories/{self.action.slug}/subscribe/")
        self.assertIn(
            response.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_subscribe_unsubscribe_and_followers(self):
        self.client.force_authenticate(self.user)
        slug = self.action.slug

        created = self.client.post(f"/api/v1/categories/{slug}/subscribe/")
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        self.assertTrue(created.json()["subscribed"])
        self.assertTrue(
            UserCategoryFollow.objects.filter(user=self.user, category=self.action).exists()
        )

        again = self.client.post(f"/api/v1/categories/{slug}/subscribe/")
        self.assertEqual(again.status_code, status.HTTP_200_OK)
        self.assertEqual(UserCategoryFollow.objects.filter(
            user=self.user, category=self.action).count(), 1)

        followers = self.client.get(f"/api/v1/categories/{slug}/followers/")
        self.assertEqual(followers.status_code, status.HTTP_200_OK)
        self.assertEqual(followers.json()["followers_count"], 1)
        self.assertTrue(followers.json()["following"])

        removed = self.client.delete(f"/api/v1/categories/{slug}/unsubscribe/")
        self.assertEqual(removed.status_code, status.HTTP_200_OK)
        self.assertFalse(removed.json()["subscribed"])
        self.assertFalse(
            UserCategoryFollow.objects.filter(user=self.user, category=self.action).exists()
        )

    # ------------------------------------------------------------------
    # serializers must not leak the Cloudinary master
    # ------------------------------------------------------------------
    def test_detail_never_exposes_cloudinary_master(self):
        response = self.client.get(f"/api/v1/movies/{self.movie_a.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertNotIn("cloudinary_video", data)
        self.assertIn("backdrop_url", data)
        self.assertIn("genres", data)
        self.assertIn("cast", data)
        self.assertEqual(data["cast"], [])
