"""Phase 14 tests: transactional new-movie email delivery."""

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings

from movies.models import Category, Movie, NotificationLog, UserCategoryFollow


@override_settings(
    FRONTEND_URL='https://frontend.example',
    DEFAULT_FROM_EMAIL='notify@example.com',
)
class Phase14NotificationEmailTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Action')
        self.user = get_user_model().objects.create_user(
            username='phase14_user',
            email='phase14@example.com',
            password='TestPass123!',
        )

    def _follow(self, user, receive_emails=True):
        return UserCategoryFollow.objects.create(
            user=user,
            category=self.category,
            receive_emails=receive_emails,
        )

    def _movie_data(self, **kwargs):
        defaults = {
            'title': 'Phase 14 Film',
            'description': 'A film used by notification email tests.',
            'category': self.category,
        }
        defaults.update(kwargs)
        return defaults

    def _movie(self, **kwargs):
        with self.captureOnCommitCallbacks(execute=True):
            return Movie.objects.create(**self._movie_data(**kwargs))

    def test_published_movie_sends_email_with_configured_links(self):
        self._follow(self.user)

        self._movie(is_published=True)

        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ['phase14@example.com'])
        self.assertEqual(message.from_email, 'notify@example.com')
        self.assertIn('Phase 14 Film', message.subject)
        html = message.alternatives[0][0]
        self.assertIn('https://frontend.example/movies/phase-14-film', html)
        self.assertIn('https://frontend.example/notifications', html)
        log = NotificationLog.objects.get()
        self.assertEqual(log.user, self.user)
        self.assertEqual(log.status, 'sent')

    def test_opted_out_and_blank_email_followers_are_skipped(self):
        opted_out = get_user_model().objects.create_user(
            username='phase14_optout',
            email='optout@example.com',
            password='TestPass123!',
        )
        blank = get_user_model().objects.create_user(
            username='phase14_blank',
            email='',
            password='TestPass123!',
        )
        self._follow(opted_out, receive_emails=False)
        self._follow(blank)

        self._movie(is_published=True)

        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(NotificationLog.objects.count(), 0)

    def test_unpublished_movie_is_skipped(self):
        self._follow(self.user)

        self._movie(is_published=False)

        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(NotificationLog.objects.count(), 0)

    def test_first_publish_transition_sends_one_email(self):
        self._follow(self.user)

        with self.captureOnCommitCallbacks(execute=True):
            movie = Movie.objects.create(**self._movie_data(is_published=False))
            movie.is_published = True
            movie.save(update_fields=['is_published'])

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(NotificationLog.objects.filter(status='sent').count(), 1)

    def test_republish_does_not_duplicate_a_sent_notification(self):
        self._follow(self.user)

        movie = self._movie(is_published=True)
        self.assertEqual(len(mail.outbox), 1)

        with self.captureOnCommitCallbacks(execute=True):
            movie.is_published = False
            movie.save(update_fields=['is_published'])
            movie.is_published = True
            movie.save(update_fields=['is_published'])

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(NotificationLog.objects.filter(status='sent').count(), 1)
