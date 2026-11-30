"""Tests for the additive starter-catalog management command."""

from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

from announcements.models import Announcement
from movies.models import (
    CastCredit,
    Category,
    Comment,
    Movie,
    MovieRating,
    Person,
    TeamMember,
    UserCategoryFollow,
    WatchProgress,
)


class SeedStarterCatalogTests(TestCase):
    def setUp(self):
        get_user_model().objects.create_superuser(
            username='dusafilms',
            email='admin@example.com',
            password='starter-test-password',
        )

    def _seed(self):
        output = StringIO()
        call_command(
            'seed_starter_catalog',
            '--skip-media',
            stdout=output,
            stderr=StringIO(),
            verbosity=0,
        )
        return output.getvalue()

    def test_seed_is_idempotent_and_preserves_admin_content(self):
        existing_category = Category.objects.create(name='Existing Genre', slug='existing-genre')
        admin_movie = Movie.objects.create(
            title='Kigali Nights',
            slug='kigali-nights',
            description='Admin-edited description that must survive seeding.',
            category=existing_category,
            is_published=False,
        )

        self.assertIn('Starter catalogue ready', self._seed())
        first = {
            'categories': Category.objects.count(),
            'movies': Movie.objects.count(),
            'people': Person.objects.count(),
            'team': TeamMember.objects.count(),
            'announcements': Announcement.objects.count(),
            'ratings': MovieRating.objects.count(),
            'comments': Comment.objects.count(),
            'progress': WatchProgress.objects.count(),
            'cast': CastCredit.objects.count(),
        }

        self._seed()
        second = {
            'categories': Category.objects.count(),
            'movies': Movie.objects.count(),
            'people': Person.objects.count(),
            'team': TeamMember.objects.count(),
            'announcements': Announcement.objects.count(),
            'ratings': MovieRating.objects.count(),
            'comments': Comment.objects.count(),
            'progress': WatchProgress.objects.count(),
            'cast': CastCredit.objects.count(),
        }

        self.assertEqual(first, second)
        self.assertEqual(first['categories'], 9)
        self.assertEqual(first['movies'], 9)
        self.assertEqual(first['people'], 6)
        self.assertEqual(first['team'], 4)
        self.assertEqual(first['announcements'], 2)
        self.assertGreater(first['cast'], 0)

        admin_movie.refresh_from_db()
        self.assertEqual(
            admin_movie.description,
            'Admin-edited description that must survive seeding.',
        )
        self.assertFalse(admin_movie.is_published)

    def test_seeded_catalog_populates_public_rows(self):
        self._seed()

        published = Movie.objects.filter(is_published=True)
        self.assertEqual(published.count(), 9)
        self.assertTrue(published.filter(is_featured=True).exists())
        self.assertTrue(published.exclude(release_year__isnull=True).exists())
        self.assertTrue(
            Category.objects.get(name='Thriller').movies.filter(is_published=True).exists()
        )
        self.assertTrue(
            Announcement.objects.filter(is_active=True).exists()
        )
        self.assertTrue(
            TeamMember.objects.filter(is_active=True).exists()
        )
        self.assertEqual(
            UserCategoryFollow.objects.filter(user__username='dusafilms').count(), 3
        )
