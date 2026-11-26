"""Phase 4 API tests: additive catalog filters and ordering."""

from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie


class Phase4CatalogTestCase(APITestCase):
    def setUp(self):
        cache.clear()

        self.action = Category.objects.create(name="Action")
        self.drama = Category.objects.create(name="Drama")

        self.first = Movie.objects.create(
            title="Catalog First",
            description="Adventure in a distant city.",
            category=self.action,
            release_year=2024,
            language="English",
            maturity_rating="PG-13",
            view_count=10,
        )
        self.first.genres.add(self.action)

        self.second = Movie.objects.create(
            title="Catalog Second",
            description="A quiet drama.",
            category=self.drama,
            release_year=2022,
            language="French",
            maturity_rating="PG",
            view_count=50,
        )
        self.second.genres.add(self.drama)

        self.third = Movie.objects.create(
            title="Catalog Third",
            description="Another action story.",
            category=self.action,
            release_year=2024,
            language="English",
            maturity_rating="PG-13",
            view_count=30,
        )
        self.third.genres.add(self.action)

        self.hidden = Movie.objects.create(
            title="Hidden Catalog Draft",
            description="Must never appear in the grid.",
            category=self.action,
            release_year=2024,
            language="English",
            maturity_rating="PG-13",
            is_published=False,
        )
        self.hidden.genres.add(self.action)

        User.objects.create_user(
            username="phase4user", email="phase4@example.com", password="TestPass123!",
        )

    def _slugs(self, response):
        return [movie["slug"] for movie in response.json()["results"]]

    def test_catalog_filters_by_genre_slug(self):
        response = self.client.get("/api/v1/movies/", {"genres__slug": self.action.slug})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = self._slugs(response)
        self.assertIn(self.first.slug, slugs)
        self.assertIn(self.third.slug, slugs)
        self.assertNotIn(self.second.slug, slugs)
        self.assertNotIn(self.hidden.slug, slugs)

    def test_catalog_combines_exact_filters(self):
        response = self.client.get("/api/v1/movies/", {
            "release_year": 2024,
            "language": "English",
            "maturity_rating": "PG-13",
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            set(self._slugs(response)), {self.first.slug, self.third.slug},
        )
        self.assertNotIn(self.hidden.slug, self._slugs(response))

    def test_catalog_orders_by_view_count_and_release_year(self):
        descending = self.client.get("/api/v1/movies/", {"ordering": "-view_count"})
        self.assertEqual(descending.status_code, status.HTTP_200_OK)
        self.assertEqual(
            self._slugs(descending)[0], self.second.slug,
        )

        by_year = self.client.get("/api/v1/movies/", {"ordering": "release_year"})
        self.assertEqual(by_year.status_code, status.HTTP_200_OK)
        self.assertEqual(
            self._slugs(by_year)[0], self.second.slug,
        )

    def test_legacy_category_filter_and_search_still_work(self):
        filtered = self.client.get("/api/v1/movies/", {
            "category__slug": self.drama.slug,
        })
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(self._slugs(filtered), [self.second.slug])

        searched = self.client.get("/api/v1/movies/", {"search": "distant"})
        self.assertEqual(searched.status_code, status.HTTP_200_OK)
        self.assertIn(self.first.slug, self._slugs(searched))

    def test_catalog_response_stays_paginated(self):
        response = self.client.get("/api/v1/movies/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data["count"], 3)
        self.assertIsNone(data["next"])
        self.assertIsNone(data["previous"])
        self.assertEqual(len(data["results"]), 3)

    def test_catalog_list_serializer_exposes_filter_fields(self):
        response = self.client.get(f"/api/v1/movies/{self.first.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        for field in ("release_year", "language", "maturity_rating", "view_count"):
            self.assertIn(field, data)
