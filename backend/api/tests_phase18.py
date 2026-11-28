"""Phase 18 tests: public catalog facet values."""

from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie


class CatalogFacetsTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Facet Drama')
        Movie.objects.create(
            title='French Published',
            description='Published facet source.',
            category=self.category,
            is_published=True,
            language='French',
            maturity_rating='PG',
            release_year=2025,
        )
        Movie.objects.create(
            title='English Published',
            description='Another published facet source.',
            category=self.category,
            is_published=True,
            language='English',
            maturity_rating='G',
            release_year=2024,
        )
        Movie.objects.create(
            title='Unpublished Draft',
            description='Must not influence public facets.',
            category=self.category,
            is_published=False,
            language='Kinyarwanda',
            maturity_rating='R',
            release_year=2026,
        )

    def test_facets_are_public_sorted_and_exclude_unpublished(self):
        response = self.client.get('/api/v1/catalog/facets/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.json(),
            {
                'languages': ['English', 'French'],
                'maturity_ratings': ['G', 'PG'],
                'years': [2025, 2024],
            },
        )
