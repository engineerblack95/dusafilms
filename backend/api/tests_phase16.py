"""Phase 16 tests: deployment health probe behavior."""

from unittest.mock import patch

from django.db import connection
from django.test import TestCase


class HealthProbeTests(TestCase):
    def test_health_probe_reports_ok_when_database_is_available(self):
        for path in ('/health', '/health/'):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    response.json(),
                    {'status': 'ok', 'database': True},
                )

    def test_health_probe_returns_503_when_database_is_unavailable(self):
        with patch.object(connection, 'cursor', side_effect=Exception('db down')):
            response = self.client.get('/health/')

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json(),
            {'status': 'degraded', 'database': False},
        )

    def test_api_requests_do_not_set_watch_session_cookies(self):
        response = self.client.get('/api/v1/categories/')

        self.assertNotIn('watch_session_id', response.cookies)
