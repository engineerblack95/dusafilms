"""Phase 3 API tests: signed, watermarked download links."""

from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie


FAKE_SIGNED_URL = (
    'https://res.cloudinary.com/demo/video/upload/s--abc123--/'
    'l_dusafilms:watermark/fl_attachment:phase-three-film.mp4/'
    'v1/dusafilms/sample.mp4?__cld_token__=exp%3D1~hmac%3Ddeadbeef'
)


@override_settings(
    CLOUDINARY_STORAGE={
        'CLOUD_NAME': 'demo',
        'API_SECRET': 'abcdef0123456789',
    },
    DOWNLOAD_URL_TTL_SECONDS=300,
)
class Phase3APITestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = Category.objects.create(name="Adventure")
        self.user = User.objects.create_user(
            username="phase3user", email="phase3@example.com", password="TestPass123!",
        )
        self.movie = Movie.objects.create(
            title="Phase Three Film",
            description="Movie with a Cloudinary master.",
            category=self.category,
            cloudinary_video="dusafilms/sample",
            download_link="https://legacy.example.com/raw.mp4",
        )
        self.external = Movie.objects.create(
            title="External Only",
            description="No Cloudinary source; legacy link must stay hidden.",
            category=self.category,
            video_url="https://archive.example.com/movie.mp4",
            download_link="https://legacy.example.com/other-raw.mp4",
        )

    def _url(self, movie=None):
        return f"/api/v1/movies/{(movie or self.movie).slug}/download/"

    # ------------------------------------------------------------------
    # auth + availability
    # ------------------------------------------------------------------
    def test_download_requires_auth(self):
        response = self.client.get(self._url())
        self.assertIn(
            response.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    @patch("api.views.cloudinary.utils.cloudinary_url")
    def test_download_returns_signed_watermarked_url(self, mock_url):
        mock_url.return_value = (FAKE_SIGNED_URL, {})
        self.client.force_authenticate(self.user)

        response = self.client.get(self._url())
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.json()
        self.assertEqual(data["download_url"], FAKE_SIGNED_URL)
        self.assertEqual(data["filename"], "phase-three-film.mp4")
        self.assertEqual(data["expires_in"], 300)
        self.assertEqual(data["watermark_transform"], settings.WATERMARK_TRANSFORM)
        self.assertIn("s--", data["download_url"])
        self.assertIn("__cld_token__=", data["download_url"])
        self.assertNotIn("legacy.example.com", response.content.decode())

        self.assertEqual(mock_url.call_args.args, ("dusafilms/sample",))
        kwargs = mock_url.call_args.kwargs
        self.assertTrue(kwargs["sign_url"])
        self.assertEqual(kwargs["resource_type"], "video")
        self.assertEqual(kwargs["format"], "mp4")
        self.assertEqual(
            kwargs["raw_transformation"],
            f"{settings.WATERMARK_TRANSFORM}/fl_attachment:phase-three-film.mp4",
        )
        self.assertEqual(kwargs["auth_token"]["key"], "abcdef0123456789")
        self.assertGreater(kwargs["auth_token"]["expiration"], 0)

    @override_settings(
        CLOUDINARY_STORAGE={
            'CLOUD_NAME': 'demo',
            'API_SECRET': 'not-a-hex-token-key',
        },
    )
    @patch("api.views.cloudinary.utils.cloudinary_url")
    def test_download_still_signs_when_auth_token_key_is_unsupported(self, mock_url):
        mock_url.return_value = (FAKE_SIGNED_URL, {})
        self.client.force_authenticate(self.user)

        response = self.client.get(self._url())
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()["expires_in"], 0)
        self.assertNotIn("auth_token", mock_url.call_args.kwargs)
        self.assertTrue(mock_url.call_args.kwargs["sign_url"])

    @patch("api.views.cloudinary.utils.cloudinary_url", side_effect=RuntimeError("cloud down"))
    def test_download_failure_never_leaks_legacy_link(self, _mock_url):
        self.client.force_authenticate(self.user)
        response = self.client.get(self._url())
        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertNotIn("download_url", response.json())
        self.assertNotIn("legacy.example.com", response.content.decode())

    def test_download_without_cloudinary_source_returns_conflict(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(self._url(self.external))
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertNotIn("download_url", response.json())
        self.assertNotIn("legacy.example.com", response.content.decode())

    @patch("api.views.cloudinary.utils.cloudinary_url")
    def test_download_recovers_public_id_from_existing_hls(self, mock_url):
        mock_url.return_value = (FAKE_SIGNED_URL, {})
        hls_movie = Movie.objects.create(
            title="Derived HLS Movie",
            description="Older row with only a generated HLS derivative.",
            category=self.category,
            hls_url="https://res.cloudinary.com/demo/video/upload/sp_hd/v123/sample_video.m3u8",
        )
        self.client.force_authenticate(self.user)

        response = self.client.get(self._url(hls_movie))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(mock_url.call_args.args, ("sample_video",))

    # ------------------------------------------------------------------
    # serializer additions stay additive
    # ------------------------------------------------------------------
    def test_detail_exposes_endpoint_without_removing_legacy_field(self):
        response = self.client.get(f"/api/v1/movies/{self.movie.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        # Legacy field names remain, but the raw master is never returned.
        self.assertIn("download_link", data)
        self.assertIsNone(data["download_link"])
        self.assertNotIn("legacy.example.com", response.content.decode())
        self.assertEqual(
            data["download_endpoint"],
            f"/api/v1/movies/{self.movie.slug}/download/",
        )
        self.assertTrue(data["download_available"])
        self.assertNotIn("cloudinary_video", data)

    def test_detail_marks_external_movie_as_download_unavailable(self):
        response = self.client.get(f"/api/v1/movies/{self.external.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.json()["download_available"])
