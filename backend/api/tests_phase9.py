"""Phase 9 API tests: notification history and email preferences."""

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import Category, Movie, NotificationLog, UserCategoryFollow


class Phase9NotificationTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user(
            username='notifyuser', email='notify@example.com', password='TestPass123!',
        )
        self.other = get_user_model().objects.create_user(
            username='otheruser', email='other@example.com', password='TestPass123!',
        )
        self.category = Category.objects.create(name="Action")
        self.movie = Movie.objects.create(
            title="Notify Film", description="A film.", category=self.category,
        )

    def _log(self, user, **kwargs):
        return NotificationLog.objects.create(
            user=user,
            notification_type=kwargs.get('notification_type', 'new_movie'),
            status=kwargs.get('status', 'sent'),
            movie=kwargs.get('movie'),
            category=kwargs.get('category'),
        )

    def test_list_requires_authentication(self):
        response = self.client.get('/api/v1/notifications/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_list_returns_only_own_logs_with_movie_and_category(self):
        mine = self._log(
            self.user, movie=self.movie, category=self.category,
        )
        self._log(self.other, movie=self.movie, status='failed')
        self.client.force_authenticate(user=self.user)

        response = self.client.get('/api/v1/notifications/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.json()['results']
        self.assertEqual([entry['id'] for entry in results], [mine.id])
        self.assertEqual(results[0]['notification_type'], 'new_movie')
        self.assertEqual(results[0]['status'], 'sent')
        self.assertEqual(results[0]['movie_title'], 'Notify Film')
        self.assertEqual(results[0]['movie_slug'], self.movie.slug)
        self.assertEqual(results[0]['category_name'], 'Action')
        self.assertEqual(results[0]['category_slug'], self.category.slug)
        self.assertNotIn('error_message', results[0])

    def test_log_without_movie_or_category_has_null_labels(self):
        self._log(self.user, notification_type='test')
        self.client.force_authenticate(user=self.user)

        response = self.client.get('/api/v1/notifications/')

        entry = response.json()['results'][0]
        self.assertIsNone(entry['movie_title'])
        self.assertIsNone(entry['category_slug'])

    def test_preferences_requires_authentication(self):
        response = self.client.get('/api/v1/notifications/preferences/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_preferences_lists_only_followed_categories(self):
        follow = UserCategoryFollow.objects.create(
            user=self.user, category=self.category, receive_emails=False,
        )
        self.client.force_authenticate(user=self.user)

        response = self.client.get('/api/v1/notifications/preferences/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 1)
        entry = response.json()[0]
        self.assertEqual(entry['id'], follow.id)
        self.assertEqual(entry['category_slug'], self.category.slug)
        self.assertEqual(entry['category_name'], 'Action')
        self.assertFalse(entry['receive_emails'])

    def test_preferences_patch_updates_only_receive_emails(self):
        follow = UserCategoryFollow.objects.create(
            user=self.user, category=self.category, receive_emails=True,
        )
        self.client.force_authenticate(user=self.user)

        response = self.client.patch('/api/v1/notifications/preferences/', {
            'category_slug': self.category.slug,
            'receive_emails': False,
        })

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        follow.refresh_from_db()
        self.assertFalse(follow.receive_emails)
        self.assertFalse(response.json()['receive_emails'])

    def test_preferences_patch_rejects_unfollowed_category(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.patch('/api/v1/notifications/preferences/', {
            'category_slug': self.category.slug,
            'receive_emails': False,
        })

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('detail', response.json())

    def test_existing_subscribe_endpoint_still_enables_emails(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            f'/api/v1/categories/{self.category.slug}/subscribe/',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        follow = UserCategoryFollow.objects.get(user=self.user, category=self.category)
        self.assertTrue(follow.receive_emails)

    def test_notification_routes_are_list_only_and_named(self):
        self.client.force_authenticate(user=self.user)
        self.assertEqual(
            reverse('notification-list'),
            '/api/v1/notifications/',
        )
        response = self.client.post('/api/v1/notifications/', {})
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
