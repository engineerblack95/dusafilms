"""Phase 12 API tests: hero backdrop alias and full-text search filters."""

from unittest.mock import patch

from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from api.serializers import MovieListSerializer
from movies.models import Category, Movie


class Phase12BackdropSearchTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.action = Category.objects.create(name="Action")
        self.drama = Category.objects.create(name="Drama")

        self.with_backdrop = Movie.objects.create(
            title="Galactic Premiere",
            description="A title match about space.",
            category=self.action,
        )
        self.without_backdrop = Movie.objects.create(
            title="Drama Feature",
            description="A plain drama.",
            category=self.drama,
        )
        self.desc_match = Movie.objects.create(
            title="Zebra Chronicle",
            description="A Galactic expedition in the mountains.",
            category=self.drama,
        )
        self.action_match = Movie.objects.create(
            title="Galactic Action Tale",
            description="Another space story.",
            category=self.action,
        )

    def _item(self, response, slug):
        return next(item for item in response.json()["results"] if item["slug"] == slug)

    def _slugs(self, response):
        return [item["slug"] for item in response.json()["results"]]

    def test_hero_url_prefers_dedicated_backdrop(self):
        with patch.object(
            MovieListSerializer, 'get_backdrop_url',
            return_value='https://cdn.test/backdrop.jpg',
        ), patch.object(
            MovieListSerializer, 'get_thumbnail_url',
            return_value='https://cdn.test/thumb.jpg',
        ):
            response = self.client.get('/api/v1/movies/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        item = self._item(response, self.with_backdrop.slug)
        self.assertEqual(item['backdrop_url'], 'https://cdn.test/backdrop.jpg')
        self.assertEqual(item['hero_url'], 'https://cdn.test/backdrop.jpg')

    def test_hero_url_falls_back_to_thumbnail(self):
        with patch.object(
            MovieListSerializer, 'get_backdrop_url', return_value=None,
        ), patch.object(
            MovieListSerializer, 'get_thumbnail_url',
            return_value='https://cdn.test/thumb.jpg',
        ):
            response = self.client.get('/api/v1/movies/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        item = self._item(response, self.without_backdrop.slug)
        self.assertIsNone(item['backdrop_url'])
        self.assertEqual(item['hero_url'], 'https://cdn.test/thumb.jpg')

    def test_full_text_search_filters_by_category_slug(self):
        response = self.client.get('/api/v1/movies/search/', {
            'q': 'Galactic',
            'category__slug': self.action.slug,
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = self._slugs(response)
        self.assertIn(self.action_match.slug, slugs)
        self.assertNotIn(self.desc_match.slug, slugs)
        self.assertIn('hero_url', response.json()['results'][0])

        alias = self.client.get('/api/v1/movies/search/', {
            'q': 'Galactic',
            'category': self.action.slug,
        })
        self.assertEqual(alias.status_code, status.HTTP_200_OK)
        self.assertEqual(self._slugs(alias), slugs)

    def test_full_text_search_keeps_relevance_default_and_allows_ordering(self):
        default = self.client.get('/api/v1/movies/search/', {'q': 'Galactic'})
        self.assertEqual(default.status_code, status.HTTP_200_OK)
        # Title (weight A) outranks description (weight B); either title hit
        # may win the rank tie, which is broken by upload time.
        title_matches = {self.with_backdrop.slug, self.action_match.slug}
        self.assertIn(self._slugs(default)[0], title_matches)

        ordered = self.client.get('/api/v1/movies/search/', {
            'q': 'Galactic',
            'ordering': '-title',
        })
        self.assertEqual(ordered.status_code, status.HTTP_200_OK)
        self.assertEqual(self._slugs(ordered)[0], self.desc_match.slug)

        invalid = self.client.get('/api/v1/movies/search/', {
            'q': 'Galactic',
            'ordering': 'not_a_real_field',
        })
        self.assertEqual(invalid.status_code, status.HTTP_200_OK)
        self.assertIn(self._slugs(invalid)[0], title_matches)
