from django.conf import settings
from django.core.mail import send_mail
from django.db import models, transaction
from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver
from django.template.loader import render_to_string
from django.utils.html import strip_tags

from .models import (
    Comment,
    Movie,
    MovieRating,
    NotificationLog,
    UserCategoryFollow,
)
import logging

logger = logging.getLogger(__name__)

PHASE14_FALLBACK_FRONTEND_URL = 'http://localhost:5173'
PHASE14_FALLBACK_FROM_EMAIL = 'webmaster@localhost'


# ============================================
# EXISTING SIGNALS (Comment counting)
# ============================================

@receiver(post_save, sender=Comment)
def inc_comment(sender, instance, created, **kwargs):
    if created:
        Movie.objects.filter(pk=instance.movie_id).update(
            comments_count=models.F('comments_count') + 1
        )


@receiver(post_delete, sender=Comment)
def dec_comment(sender, instance, **kwargs):
    Movie.objects.filter(pk=instance.movie_id).update(
        comments_count=models.F('comments_count') - 1
    )


# ============================================
# Phase 14: transactional new-movie email delivery
# ============================================

def _phase14_frontend_base_url():
    configured = getattr(settings, 'FRONTEND_URL', '') or PHASE14_FALLBACK_FRONTEND_URL
    return configured.rstrip('/')


@receiver(pre_save, sender=Movie, dispatch_uid='movies.phase14_publication_state')
def remember_movie_publication_state(sender, instance, **kwargs):
    """Cache the saved publication state so later saves can detect first publish."""
    if kwargs.get('raw'):
        return

    if not instance.pk:
        instance._phase14_was_published = None
        return

    update_fields = kwargs.get('update_fields')
    if update_fields is not None and 'is_published' not in update_fields:
        instance._phase14_was_published = instance.is_published
        return

    instance._phase14_was_published = (
        Movie.objects.filter(pk=instance.pk)
        .values_list('is_published', flat=True)
        .first()
    )


@receiver(post_save, sender=Movie, dispatch_uid='movies.phase14_queue_notifications')
def queue_new_movie_notifications(sender, instance, created, **kwargs):
    """Queue notification emails after the movie write commits."""
    if kwargs.get('raw'):
        return

    if created:
        should_send = instance.is_published
    else:
        update_fields = kwargs.get('update_fields')
        should_send = (
            instance.is_published
            and (update_fields is None or 'is_published' in update_fields)
            and getattr(instance, '_phase14_was_published', None) is False
        )

    if not should_send:
        return

    transaction.on_commit(
        lambda: send_new_movie_notifications(sender, instance, True, **kwargs)
    )


def send_new_movie_notifications(sender, instance, created, **kwargs):
    """Send email notifications when a movie becomes newly available."""
    if not created:
        return
    if not instance.is_published:
        logger.info("Skipping notifications for unpublished movie: %s", instance.title)
        return

    try:
        followers = UserCategoryFollow.objects.filter(
            category=instance.category,
            receive_emails=True,
        ).select_related('user')

        if not followers.exists():
            logger.info("No followers for category: %s", instance.category.name)
            return

        base_url = _phase14_frontend_base_url()
        subject = f"🎬 New Movie Added: {instance.title} in {instance.category.name}"
        context = {
            'movie': instance,
            'category': instance.category,
            'site_url': base_url,
            'movie_url': f'{base_url}/movies/{instance.slug}',
            'unsubscribe_url': f'{base_url}/notifications',
        }

        successful_sends = 0
        failed_sends = 0
        skipped_sends = 0

        for follow in followers:
            user = follow.user
            email = (user.email or '').strip()

            try:
                if not email:
                    skipped_sends += 1
                    continue

                already_sent = NotificationLog.objects.filter(
                    user=user,
                    notification_type='new_movie',
                    movie=instance,
                    status='sent',
                ).exists()
                if already_sent:
                    skipped_sends += 1
                    logger.info(
                        "Notification already sent to %s for movie: %s",
                        email,
                        instance.title,
                    )
                    continue

                context['user'] = user
                html_message = render_to_string(
                    'emails/new_movie_notification.html',
                    context,
                )
                plain_message = strip_tags(html_message)

                send_mail(
                    subject=subject,
                    message=plain_message,
                    from_email=(
                        settings.DEFAULT_FROM_EMAIL or PHASE14_FALLBACK_FROM_EMAIL
                    ),
                    recipient_list=[email],
                    html_message=html_message,
                    fail_silently=False,
                )
                successful_sends += 1
                logger.info("Email sent to %s for movie: %s", email, instance.title)

                try:
                    NotificationLog.objects.create(
                        user=user,
                        notification_type='new_movie',
                        movie=instance,
                        category=instance.category,
                        status='sent',
                    )
                except Exception as log_error:
                    logger.warning("Could not log notification: %s", log_error)

            except Exception as e:
                failed_sends += 1
                logger.error("Failed to send email to %s: %s", email, e)

                try:
                    NotificationLog.objects.create(
                        user=user,
                        notification_type='new_movie',
                        movie=instance,
                        category=instance.category,
                        status='failed',
                        error_message=str(e),
                    )
                except Exception as log_error:
                    logger.warning("Could not log failed notification: %s", log_error)
                continue

        logger.info(
            "New movie '%s' - Sent %d emails, Failed: %d, Skipped: %d",
            instance.title,
            successful_sends,
            failed_sends,
            skipped_sends,
        )

    except Exception as e:
        logger.error("Error in send_new_movie_notifications: %s", e)


# ============================================
# OPTIONAL: Signal to update movie rating averages
# ============================================

@receiver(post_save, sender=MovieRating)
@receiver(post_delete, sender=MovieRating)
def update_movie_rating_avg(sender, instance, **kwargs):
    """
    Update movie's average rating when a rating is added/deleted
    Note: This requires a 'average_rating' field in Movie model
    If you don't have this field, you can skip this signal
    """
    movie = instance.movie
    ratings = movie.ratings.all()

    if ratings.exists():
        avg_rating = sum(r.rating for r in ratings) / ratings.count()
        # If you add an 'average_rating' field to Movie model, uncomment below:
        # Movie.objects.filter(pk=movie.pk).update(average_rating=avg_rating)
        pass  # Remove this if you add the average_rating field
