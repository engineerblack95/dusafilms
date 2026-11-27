"""Phase 8 API tests: public person index and profile pages."""

from django.core.cache import cache
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import CastCredit, Category, Movie, Person


class Phase8PersonTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = Category.objects.create(name="Drama")
        self.movie = Movie.objects.create(
            title="Profile Film",
            description="A published film with credits.",
            category=self.category,
        )
        self.hidden = Movie.objects.create(
            title="Unpublished Film",
            description="Not in the public catalogue.",
            category=self.category,
            is_published=False,
        )
        self.person = Person.objects.create(
            name="Profile Actor",
            bio="A short biography.",
        )
        CastCredit.objects.create(
            movie=self.movie, person=self.person,
            role="Actor", character="The Lead", order=1,
        )

    def test_list_returns_people_with_published_credits(self):
        response = self.client.get('/api/v1/people/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.json()['results']
        self.assertEqual([entry['slug'] for entry in results], [self.person.slug])
        self.assertEqual(results[0]['name'], 'Profile Actor')
        self.assertIsNone(results[0]['photo_url'])
        self.assertNotIn('credits', results[0])

    def test_list_hides_people_without_a_published_credit(self):
        unused = Person.objects.create(name="No Credits Person")
        hidden_only = Person.objects.create(name="Hidden Film Person")
        CastCredit.objects.create(movie=self.hidden, person=hidden_only, role='Actor')

        response = self.client.get('/api/v1/people/')

        slugs = [entry['slug'] for entry in response.json()['results']]
        self.assertNotIn(unused.slug, slugs)
        self.assertNotIn(hidden_only.slug, slugs)

    def test_detail_returns_bio_and_movie_credits(self):
        response = self.client.get(f'/api/v1/people/{self.person.slug}/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data['name'], 'Profile Actor')
        self.assertEqual(data['bio'], 'A short biography.')
        self.assertIsNone(data['photo_url'])
        self.assertEqual(len(data['credits']), 1)
        credit = data['credits'][0]
        self.assertEqual(credit['movie_id'], self.movie.id)
        self.assertEqual(credit['slug'], self.movie.slug)
        self.assertEqual(credit['title'], 'Profile Film')
        self.assertEqual(credit['role'], 'The Lead')
        self.assertEqual(credit['job'], 'Actor')
        self.assertEqual(credit['character'], 'The Lead')
        self.assertEqual(credit['order'], 1)

    def test_detail_hides_unpublished_movie_credits(self):
        CastCredit.objects.create(movie=self.hidden, person=self.person, role='Actor')

        response = self.client.get(f'/api/v1/people/{self.person.slug}/')

        titles = [credit['title'] for credit in response.json()['credits']]
        self.assertEqual(titles, ['Profile Film'])
        self.assertNotIn('Unpublished Film', titles)

    def test_unknown_slug_returns_404(self):
        response = self.client.get('/api/v1/people/does-not-exist/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_list_supports_name_search(self):
        other = Person.objects.create(name="Someone Else")
        CastCredit.objects.create(movie=self.movie, person=other, role='Director')

        response = self.client.get('/api/v1/people/', {'search': 'Profile'})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [entry['name'] for entry in response.json()['results']],
            ['Profile Actor'],
        )

    def test_person_routes_are_read_only_and_named(self):
        self.assertEqual(
            reverse('person-detail', kwargs={'slug': self.person.slug}),
            f'/api/v1/people/{self.person.slug}/',
        )
        response = self.client.post('/api/v1/people/', {'name': 'Injected'})
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_existing_movie_detail_cast_fields_are_unchanged(self):
        response = self.client.get(f'/api/v1/movies/{self.movie.slug}/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        cast = response.json()['cast']
        self.assertEqual(len(cast), 1)
        self.assertEqual(cast[0]['person_id'], self.person.id)
        self.assertEqual(cast[0]['slug'], self.person.slug)
        self.assertEqual(cast[0]['role'], 'The Lead')
        self.assertEqual(cast[0]['photo_url'], None)
