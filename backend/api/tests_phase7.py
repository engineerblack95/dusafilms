"""Phase 7 API tests: public password reset request/confirm flow."""

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.test import APITestCase


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    FRONTEND_URL='http://testspa.example',
)
class Phase7PasswordResetTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        mail.outbox = []
        self.user = get_user_model().objects.create_user(
            username='resetuser',
            email='reset@example.com',
            password='OldPass123!',
        )
        self.uid = urlsafe_base64_encode(force_bytes(self.user.pk))

    def _token(self):
        return default_token_generator.make_token(self.user)

    def _confirm(self, password='BrandNew123!', token=None, uid=None):
        return self.client.post('/api/v1/auth/password/reset/confirm/', {
            'uid': uid or self.uid,
            'token': token or self._token(),
            'new_password': password,
            'new_password2': password,
        })

    def test_request_sends_signed_link_to_existing_user(self):
        response = self.client.post(
            '/api/v1/auth/password/reset/request/',
            {'email': 'RESET@EXAMPLE.COM'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('If an account exists', response.json()['detail'])

        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ['reset@example.com'])
        self.assertIn('http://testspa.example/reset-password?uid=', message.body)
        token = message.body.split('token=', 1)[1].split()[0]
        self.assertTrue(default_token_generator.check_token(self.user, token))

    def test_request_hides_unknown_email(self):
        response = self.client.post(
            '/api/v1/auth/password/reset/request/',
            {'email': 'nobody@example.com'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('If an account exists', response.json()['detail'])
        self.assertEqual(len(mail.outbox), 0)

    def test_request_requires_a_valid_email(self):
        response = self.client.post(
            '/api/v1/auth/password/reset/request/',
            {'email': 'not-an-email'},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.json())
        self.assertEqual(len(mail.outbox), 0)

    def test_confirm_changes_password_for_valid_link(self):
        response = self._confirm()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('BrandNew123!'))
        self.assertFalse(self.user.check_password('OldPass123!'))

    def test_confirm_rejects_invalid_token(self):
        response = self._confirm(token='bad-token')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('token', response.json())
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('OldPass123!'))

    def test_confirm_rejects_malformed_uid(self):
        response = self._confirm(uid='not-a-valid-uid!!')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('token', response.json())

    def test_confirm_rejects_password_mismatch(self):
        response = self.client.post('/api/v1/auth/password/reset/confirm/', {
            'uid': self.uid,
            'token': self._token(),
            'new_password': 'BrandNew123!',
            'new_password2': 'Different123!',
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('new_password2', response.json())

    def test_confirm_applies_django_password_validators(self):
        response = self._confirm(password='12345678')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('new_password', response.json())
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('OldPass123!'))

    def test_reset_token_cannot_be_reused_after_password_change(self):
        token = self._token()
        first = self._confirm(token=token)
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        second = self._confirm(token=token)
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('token', second.json())
