"""Phase 17 tests: content visibility and write-path validation."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie


class Phase17ContentVisibilityTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='phase17_user',
            email='phase17@example.com',
            password='TestPass123!',
        )
        self.category = Category.objects.create(name='Action')
        self.visible = Movie.objects.create(
            title='Visible Film',
            description='Published.',
            category=self.category,
            is_published=True,
            hls_url='https://res.cloudinary.com/demo/video/upload/v1/visible.m3u8',
            download_link='https://res.cloudinary.com/demo/video/upload/v1/visible.mp4',
        )
        self.hidden = Movie.objects.create(
            title='Hidden Film',
            description='Not published.',
            category=self.category,
            is_published=False,
        )

    def test_hidden_movie_is_absent_from_category_movies(self):
        response = self.client.get(
            f'/api/v1/categories/{self.category.slug}/movies/',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [row['slug'] for row in response.json()['results']],
            [self.visible.slug],
        )

    def test_hidden_movie_is_absent_from_related_list(self):
        response = self.client.get(
            f'/api/v1/movies/{self.visible.slug}/related/',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json(), [])

    def test_category_count_only_counts_published_movies(self):
        response = self.client.get('/api/v1/categories/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        entry = next(row for row in rows if row['slug'] == self.category.slug)
        self.assertEqual(entry['movies_count'], 1)

    def test_detail_never_returns_playback_or_master_urls(self):
        anonymous = self.client.get(
            f'/api/v1/movies/{self.visible.slug}/',
        )
        self.assertEqual(anonymous.status_code, status.HTTP_200_OK)
        data = anonymous.json()
        self.assertIsNone(data['hls_url'])
        self.assertIsNone(data['download_link'])
        self.assertNotIn('visible.mp4', anonymous.content.decode())

        self.client.force_authenticate(self.user)
        signed_in = self.client.get(
            f'/api/v1/movies/{self.visible.slug}/',
        )
        data = signed_in.json()
        self.assertIsNone(data['hls_url'])
        self.assertIsNone(data['download_link'])


class Phase17WritePathTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='phase17_writer',
            email='writer17@example.com',
            password='TestPass123!',
        )
        self.category = Category.objects.create(name='Drama')
        self.visible = Movie.objects.create(
            title='Writable Film',
            description='Published.',
            category=self.category,
        )
        self.hidden = Movie.objects.create(
            title='Unpublished Film',
            description='Not published.',
            category=self.category,
            is_published=False,
        )

    def test_guest_comment_requires_and_accepts_guest_name(self):
        payload = {'movie': self.visible.pk, 'text': 'Nice film.'}
        rejected = self.client.post('/api/v1/comments/', payload)
        self.assertIn(
            rejected.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

        accepted = self.client.post(
            '/api/v1/comments/',
            {**payload, 'guest_name': 'Guest Viewer'},
        )
        self.assertEqual(accepted.status_code, status.HTTP_201_CREATED)
        self.assertEqual(accepted.json()['guest_name'], 'Guest Viewer')

    def test_rating_rejects_invalid_values_without_500(self):
        self.client.force_authenticate(self.user)
        for value in ('abc', 0, 6):
            with self.subTest(value=value):
                response = self.client.post(
                    '/api/v1/ratings/',
                    {'movie_slug': self.visible.slug, 'rating': value},
                )
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        accepted = self.client.post(
            '/api/v1/ratings/',
            {'movie_slug': self.visible.slug, 'rating': 5},
        )
        self.assertEqual(accepted.status_code, status.HTTP_201_CREATED)

    def test_write_endpoints_reject_unpublished_movie(self):
        self.client.force_authenticate(self.user)
        endpoints = (
            ('/api/v1/watch-later/', {'movie_slug': self.hidden.slug}),
            ('/api/v1/ratings/', {'movie_slug': self.hidden.slug, 'rating': 5}),
            ('/api/v1/progress/', {
                'movie_slug': self.hidden.slug,
                'progress_percent': 25,
            }),
        )
        for path, payload in endpoints:
            with self.subTest(path=path):
                response = self.client.post(path, payload)
                self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
