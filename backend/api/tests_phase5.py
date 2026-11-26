"""Phase 5 API tests: self-service settings and password change."""

from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase


class Phase5SettingsTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username='settingsuser',
            email='old@example.com',
            password='OldPass123!',
            first_name='Old',
            last_name='Name',
        )
        self.other = User.objects.create_user(
            username='otheruser',
            email='other@example.com',
            password='OtherPass123!',
        )

    def _auth(self):
        self.client.force_authenticate(user=self.user)

    def test_settings_requires_authentication(self):
        response = self.client.patch('/api/v1/auth/settings/', {'first_name': 'New'})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_settings_updates_own_profile_fields(self):
        self._auth()
        response = self.client.patch('/api/v1/auth/settings/', {
            'username': 'SettingsUser2',
            'email': 'new@example.com',
            'first_name': 'New',
            'last_name': 'Name',
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.username, 'settingsuser2')
        self.assertEqual(self.user.email, 'new@example.com')
        self.assertEqual(self.user.first_name, 'New')
        self.assertEqual(self.user.last_name, 'Name')

    def test_settings_response_has_no_privileged_field(self):
        self._auth()
        response = self.client.patch('/api/v1/auth/settings/', {'first_name': 'Safe'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn('is_staff', response.json())
        self.assertNotIn('password', response.json())

    def test_settings_ignores_privileged_fields(self):
        self._auth()
        response = self.client.patch('/api/v1/auth/settings/', {
            'first_name': 'Still Me',
            'is_staff': True,
            'is_superuser': True,
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_staff)
        self.assertFalse(self.user.is_superuser)

    def test_settings_rejects_duplicate_username_and_email(self):
        self._auth()
        by_username = self.client.patch('/api/v1/auth/settings/', {
            'username': self.other.username,
        })
        self.assertEqual(by_username.status_code, status.HTTP_400_BAD_REQUEST)

        by_email = self.client.patch('/api/v1/auth/settings/', {
            'email': self.other.email,
        })
        self.assertEqual(by_email.status_code, status.HTTP_400_BAD_REQUEST)

    def test_password_change_requires_authentication(self):
        response = self.client.post('/api/v1/auth/password/', {
            'current_password': 'OldPass123!',
            'new_password': 'NewPass123!',
            'new_password2': 'NewPass123!',
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_password_change_checks_current_password(self):
        self._auth()
        response = self.client.post('/api/v1/auth/password/', {
            'current_password': 'WrongPass123!',
            'new_password': 'NewPass123!',
            'new_password2': 'NewPass123!',
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('OldPass123!'))

    def test_password_change_rejects_mismatch(self):
        self._auth()
        response = self.client.post('/api/v1/auth/password/', {
            'current_password': 'OldPass123!',
            'new_password': 'NewPass123!',
            'new_password2': 'Different123!',
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('new_password2', response.json())

    def test_password_change_updates_credential(self):
        self._auth()
        response = self.client.post('/api/v1/auth/password/', {
            'current_password': 'OldPass123!',
            'new_password': 'NewPass123!',
            'new_password2': 'NewPass123!',
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewPass123!'))
        self.assertFalse(self.user.check_password('OldPass123!'))
