"""Phase 19 tests: About page role labels and seeded engagement shape."""

from rest_framework import status
from rest_framework.test import APITestCase

from movies.models import TeamMember


class TeamMemberSerializerTests(APITestCase):
    def test_display_role_uses_the_human_readable_choice_label(self):
        TeamMember.objects.create(
            name='Test Founder',
            role='founder',
            bio='Builds the platform.',
            is_active=True,
            display_order=1,
        )

        response = self.client.get('/api/v1/team/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.json()[0]['display_role'],
            'Founder & CEO',
        )
