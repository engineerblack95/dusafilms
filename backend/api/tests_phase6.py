"""Phase 6 API tests: real cast/crew credits on movie details."""

from django.contrib import admin
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

from movies.admin import CastCreditInline, MovieAdmin
from movies.models import CastCredit, Category, Movie, Person


class Phase6CastTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = Category.objects.create(name="Action")
        self.movie = Movie.objects.create(
            title="Cast Film",
            description="A film with a credited cast.",
            category=self.category,
        )
        self.empty_movie = Movie.objects.create(
            title="No Cast Film",
            description="A film without credits.",
            category=self.category,
        )

    def test_detail_returns_empty_cast_by_default(self):
        response = self.client.get(f"/api/v1/movies/{self.empty_movie.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()["cast"], [])

    def test_detail_serializes_person_and_credit_fields(self):
        person = Person.objects.create(name="Lead Actor")
        CastCredit.objects.create(
            movie=self.movie, person=person,
            role="Actor", character="The Hero", order=1,
        )

        response = self.client.get(f"/api/v1/movies/{self.movie.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        cast = response.json()["cast"]
        self.assertEqual(len(cast), 1)
        self.assertEqual(cast[0]["id"], person.id)
        self.assertEqual(cast[0]["person_id"], person.id)
        self.assertEqual(cast[0]["slug"], person.slug)
        self.assertEqual(cast[0]["name"], "Lead Actor")
        self.assertEqual(cast[0]["role"], "The Hero")
        self.assertEqual(cast[0]["character"], "The Hero")
        self.assertEqual(cast[0]["order"], 1)
        self.assertIsNone(cast[0]["photo_url"])

    def test_cast_uses_preferred_credit_order(self):
        director = Person.objects.create(name="Film Director")
        actor = Person.objects.create(name="Second Actor")
        CastCredit.objects.create(
            movie=self.movie, person=director, role="Director", order=1,
        )
        CastCredit.objects.create(
            movie=self.movie, person=actor, role="Actor",
            character="Sidekick", order=2,
        )

        response = self.client.get(f"/api/v1/movies/{self.movie.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        cast = response.json()["cast"]
        self.assertEqual([entry["name"] for entry in cast], [
            "Film Director", "Second Actor",
        ])
        self.assertEqual([entry["role"] for entry in cast], [
            "Director", "Sidekick",
        ])

    def test_list_payload_stays_lightweight(self):
        person = Person.objects.create(name="List Actor")
        CastCredit.objects.create(movie=self.movie, person=person, role="Actor")

        response = self.client.get("/api/v1/movies/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn("cast", response.json()["results"][0])

    def test_unpublished_movie_cast_is_not_public(self):
        hidden = Movie.objects.create(
            title="Hidden Cast Film",
            description="Unpublished.",
            category=self.category,
            is_published=False,
        )
        person = Person.objects.create(name="Hidden Actor")
        CastCredit.objects.create(movie=hidden, person=person, role="Actor")

        response = self.client.get(f"/api/v1/movies/{hidden.slug}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_people_are_registered_and_movie_admin_has_cast_inline(self):
        self.assertTrue(admin.site.is_registered(Person))
        self.assertIn(CastCreditInline, MovieAdmin.inlines)
