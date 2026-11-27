"""Phase 11 API tests: additive httpOnly refresh-cookie auth flow."""

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from api.views import COOKIE_REFRESH_NAME, COOKIE_REFRESH_PATH


class Phase11CookieAuthTestCase(APITestCase):
    password = 'TestPass123!'

    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='cookieuser', email='cookie@example.com', password=self.password,
        )

    def _cookie_login(self, **extra):
        data = {'username': self.user.username, 'password': self.password}
        data.update(extra)
        return self.client.post(
            reverse('auth-token-cookie'),
            data,
            HTTP_X_COOKIE_AUTH='true',
        )

    def test_cookie_login_requires_custom_header(self):
        response = self.client.post(reverse('auth-token-cookie'), {
            'username': self.user.username,
            'password': self.password,
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_cookie_login_hides_refresh_and_sets_http_only_cookie(self):
        response = self._cookie_login()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.json())
        self.assertNotIn('refresh', response.json())
        cookie = response.cookies[COOKIE_REFRESH_NAME]
        self.assertEqual(cookie['path'], COOKIE_REFRESH_PATH)
        self.assertTrue(cookie['httponly'])
        self.assertEqual(cookie['samesite'], 'None')
        self.assertTrue(cookie['secure'])

    def test_cookie_login_rejects_bad_credentials_without_cookie(self):
        response = self.client.post(
            reverse('auth-token-cookie'),
            {'username': self.user.username, 'password': 'wrong-password'},
            HTTP_X_COOKIE_AUTH='true',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn(COOKIE_REFRESH_NAME, response.cookies)

    def test_cookie_refresh_uses_cookie_without_request_body(self):
        self._cookie_login()

        response = self.client.post(
            reverse('auth-token-cookie-refresh'),
            {},
            HTTP_X_COOKIE_AUTH='true',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.json())
        self.assertNotIn('refresh', response.json())

    def test_cookie_refresh_requires_header_and_cookie(self):
        no_header = self.client.post(reverse('auth-token-cookie-refresh'), {})
        self.assertEqual(no_header.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.cookies.pop(COOKIE_REFRESH_NAME, None)
        no_cookie = self.client.post(
            reverse('auth-token-cookie-refresh'),
            {},
            HTTP_X_COOKIE_AUTH='true',
        )
        self.assertEqual(no_cookie.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_cookie_refresh_rejects_tampered_cookie_and_clears_it(self):
        self.client.cookies[COOKIE_REFRESH_NAME] = 'not-a-jwt'

        response = self.client.post(
            reverse('auth-token-cookie-refresh'),
            {},
            HTTP_X_COOKIE_AUTH='true',
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(response.cookies[COOKIE_REFRESH_NAME].value, '')

    def test_cookie_logout_clears_cookie_and_requires_header(self):
        self._cookie_login()

        no_header = self.client.post(reverse('auth-token-cookie-logout'), {})
        self.assertEqual(no_header.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.post(
            reverse('auth-token-cookie-logout'),
            {},
            HTTP_X_COOKIE_AUTH='true',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.cookies[COOKIE_REFRESH_NAME].value, '')

    def test_legacy_token_endpoint_still_returns_refresh_in_body(self):
        response = self.client.post(reverse('auth-token'), {
            'username': self.user.username,
            'password': self.password,
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.json())
        self.assertIn('refresh', response.json())
