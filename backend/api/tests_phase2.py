"""Phase 2 API tests: HLS stream info + collection-level progress upserts."""

from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie, WatchProgress


class Phase2APITestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = Category.objects.create(name="Action")
        self.user = User.objects.create_user(
            username="phase2user", email="phase2@example.com", password="TestPass123!",
        )

        self.hls_movie = Movie.objects.create(
            title="HLS Test Movie",
            description="Movie with an existing HLS derivative.",
            category=self.category,
            hls_url="https://res.cloudinary.com/demo/video/upload/sp_auto/sample.m3u8",
            duration_seconds=120,
        )
        self.external_movie = Movie.objects.create(
            title="External Archive Movie",
            description="Movie with only an external URL.",
            category=self.category,
            video_url="https://archive.org/download/sample/sample.mp4",
        )
        self.cloudinary_movie = Movie.objects.create(
            title="Cloudinary Upload Movie",
            description="Movie with a Cloudinary master but no HLS yet.",
            category=self.category,
            cloudinary_video="sample_video",
            duration_seconds=90,
        )

    # ------------------------------------------------------------------
    # stream
    # ------------------------------------------------------------------
    def test_stream_requires_auth(self):
        response = self.client.get(f"/api/v1/movies/{self.hls_movie.slug}/stream/")
        self.assertIn(
            response.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_stream_returns_watermarked_hls_and_resume(self):
        WatchProgress.objects.create(
            user=self.user, movie=self.hls_movie, progress_percent=50,
        )
        self.client.force_authenticate(self.user)
        response = self.client.get(f"/api/v1/movies/{self.hls_movie.slug}/stream/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.json()
        self.assertIn(settings.WATERMARK_TRANSFORM, data["hls_url"])
        self.assertEqual(data["watermark_transform"], settings.WATERMARK_TRANSFORM)
        self.assertEqual(data["subtitles"], [])
        self.assertEqual(data["duration_seconds"], 120)
        self.assertAlmostEqual(data["resume_position"], 60.0)
        self.assertAlmostEqual(data["progress_percent"], 50.0)
        self.assertNotIn("cloudinary_video", data)

    def test_stream_falls_back_to_external_video_url(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(f"/api/v1/movies/{self.external_movie.slug}/stream/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.json()
        self.assertIsNone(data["hls_url"])
        self.assertEqual(data["video_url"], self.external_movie.video_url)
        self.assertEqual(data["resume_position"], 0.0)

    @patch("api.views.cloudinary.uploader.explicit")
    def test_stream_generates_and_saves_hls_for_cloudinary_master(self, mock_explicit):
        mock_explicit.return_value = {
            "eager": [{
                "secure_url": "https://res.cloudinary.com/demo/video/upload/sp_hd/sample_video.m3u8",
            }],
        }
        self.client.force_authenticate(self.user)
        response = self.client.get(f"/api/v1/movies/{self.cloudinary_movie.slug}/stream/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.json()
        self.assertIn(settings.WATERMARK_TRANSFORM, data["hls_url"])
        mock_explicit.assert_called_once_with(
            "sample_video",
            resource_type="video",
            type="upload",
            eager=[{"streaming_profile": "hd", "format": "m3u8"}],
            eager_async=False,
        )

        self.cloudinary_movie.refresh_from_db()
        self.assertEqual(
            self.cloudinary_movie.hls_url,
            "https://res.cloudinary.com/demo/video/upload/sp_hd/sample_video.m3u8",
        )

    @patch("api.views.cloudinary.uploader.explicit", side_effect=RuntimeError("cloud down"))
    def test_stream_survives_cloudinary_failure(self, _mock_explicit):
        self.client.force_authenticate(self.user)
        response = self.client.get(f"/api/v1/movies/{self.cloudinary_movie.slug}/stream/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.json()["hls_url"])

    # ------------------------------------------------------------------
    # progress PATCH (collection)
    # ------------------------------------------------------------------
    def test_patch_progress_requires_auth(self):
        response = self.client.patch(
            "/api/v1/progress/",
            {"movie_slug": self.hls_movie.slug, "progress_percent": 10},
            format="json",
        )
        self.assertIn(
            response.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_patch_progress_collection_upserts(self):
        self.client.force_authenticate(self.user)

        first = self.client.patch(
            "/api/v1/progress/",
            {"movie_slug": self.hls_movie.slug, "progress_percent": 33.3},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertAlmostEqual(first.json()["progress_percent"], 33.3)

        second = self.client.patch(
            "/api/v1/progress/",
            {"movie_slug": self.hls_movie.slug, "progress_percent": 66.6},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertEqual(
            WatchProgress.objects.filter(user=self.user, movie=self.hls_movie).count(), 1,
        )

        stored = WatchProgress.objects.get(user=self.user, movie=self.hls_movie)
        self.assertAlmostEqual(stored.progress_percent, 66.6)

        # The list route must keep working through the explicit mapping.
        listing = self.client.get("/api/v1/progress/")
        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        self.assertEqual(listing.json()["count"], 1)

    def test_patch_progress_validates_payload(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(
            "/api/v1/progress/", {"progress_percent": 10}, format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_patch_progress_clamps_out_of_range(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(
            "/api/v1/progress/",
            {"movie_slug": self.hls_movie.slug, "progress_percent": 150},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.json()["progress_percent"], 100.0)
