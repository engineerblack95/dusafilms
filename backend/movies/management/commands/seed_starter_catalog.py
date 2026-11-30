"""Idempotently seed a polished starter catalogue.

This command is additive: it only creates missing rows and only fills blank
media fields on rows that already exist. It never deletes, republishes, or
overwrites content created in the Django admin.
"""

import io
import os
import zlib
from datetime import timedelta

import cloudinary
import cloudinary.uploader
import cloudinary.utils
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.utils.text import slugify
from PIL import Image, ImageDraw, ImageFont

from accounts.models import Profile
from announcements.models import Announcement
from movies.models import (
    CastCredit,
    Category,
    Comment,
    Movie,
    MovieRating,
    NotificationLog,
    Person,
    TeamMember,
    UserCategoryFollow,
    WatchLater,
    WatchProgress,
)


VIDEO_SOURCE = 'https://res.cloudinary.com/demo/video/upload/dog.mp4'
VIDEO_PUBLIC_ID = 'dusafilms/starter/sample-reel'

CATEGORIES = [
    'Action', 'Adventure', 'Comedy', 'Documentary',
    'Drama', 'Romance', 'Sci-Fi', 'Thriller',
]

PEOPLE = [
    ('Aline Uwimana', 'Lead actor known for grounded, emotionally sharp performances.'),
    ('Kwizera Niyo', 'Actor and theatre performer from Kigali.'),
    ('Mutesi Rwema', 'Screen actor with a focus on contemporary African stories.'),
    ('Eric Nkurunziza', 'Cinematographer and recurring collaborator on DusaFilms titles.'),
    ('Diane Ingabire', 'Actor whose work spans drama and romantic features.'),
    ('Samir Habimana', 'Director and writer of genre-crossing short films.'),
]

TEAM = [
    {
        'name': 'DusaFilms Team',
        'role': 'founder',
        'bio': 'Building a home for Rwandan stories and African cinema.',
        'email': 'hello@dusafilms.rw',
        'display_order': 1,
    },
    {
        'name': 'Content Desk',
        'role': 'content',
        'bio': 'Curates the catalogue, publishes premieres, and keeps every title polished.',
        'email': 'content@dusafilms.rw',
        'display_order': 2,
    },
    {
        'name': 'Viewer Support',
        'role': 'support',
        'bio': 'Helps viewers with accounts, playback, and download questions.',
        'email': 'support@dusafilms.rw',
        'display_order': 3,
    },
    {
        'name': 'Platform Engineering',
        'role': 'developer',
        'bio': 'Maintains the streaming platform, API, and infrastructure.',
        'email': 'engineering@dusafilms.rw',
        'display_order': 4,
    },
]

ANNOUNCEMENTS = [
    (
        'Welcome to DusaFilms',
        'The starter catalogue is live. Browse trending titles, follow genres, '
        'and add films to your watch list.',
    ),
    (
        'New premieres every week',
        'Fresh Rwandan and African titles are published regularly. Follow a '
        'genre to keep up with new releases.',
    ),
]

# title, description, primary category, extra genres, year, minutes,
# rating, language, country, starting views, featured flag, cast roles
MOVIES = [
    {
        'title': 'Kigali Nights',
        'description': 'A night-shift driver uncovers a secret that ties the city’s '
                       'brightest streets to its darkest corners.',
        'category': 'Thriller',
        'genres': ['Action', 'Drama'],
        'year': 2025, 'minutes': 112, 'rating': 'PG-13',
        'language': 'English', 'country': 'Rwanda', 'views': 1842,
        'featured': True,
        'cast': [('Aline Uwimana', 'Aisha'), ('Kwizera Niyo', 'Moses')],
    },
    {
        'title': 'The Last Harvest',
        'description': 'When a drought threatens her family farm, a young agronomist '
                       'must choose between tradition and an uncertain future.',
        'category': 'Drama',
        'genres': ['Documentary'],
        'year': 2024, 'minutes': 98, 'rating': 'PG',
        'language': 'English', 'country': 'Rwanda', 'views': 1520,
        'featured': True,
        'cast': [('Diane Ingabire', 'Clara'), ('Eric Nkurunziza', 'Theo')],
    },
    {
        'title': 'Letters from Nyungwe',
        'description': 'A forest ranger and a journalist trace a decade of letters '
                       'that reveal why a protected rainforest matters to everyone.',
        'category': 'Documentary',
        'genres': ['Drama', 'Adventure'],
        'year': 2025, 'minutes': 84, 'rating': 'G',
        'language': 'English', 'country': 'Rwanda', 'views': 1310,
        'featured': True,
        'cast': [('Mutesi Rwema', 'Nadia'), ('Samir Habimana', 'Ivan')],
    },
    {
        'title': 'Rush Hour Rhapsody',
        'description': 'Four friends have one hour to deliver a wedding cake across '
                       'Kigali. Every shortcut makes the city more chaotic.',
        'category': 'Comedy',
        'genres': ['Romance'],
        'year': 2024, 'minutes': 91, 'rating': 'PG-13',
        'language': 'English', 'country': 'Rwanda', 'views': 1188,
        'featured': False,
        'cast': [('Kwizera Niyo', 'Bobi'), ('Aline Uwimana', 'Toni')],
    },
    {
        'title': 'Shadows of Virunga',
        'description': 'An expedition team follows an old trail into the mountains '
                       'and finds more than they came looking for.',
        'category': 'Adventure',
        'genres': ['Thriller'],
        'year': 2023, 'minutes': 106, 'rating': 'PG-13',
        'language': 'English', 'country': 'Rwanda', 'views': 975,
        'featured': False,
        'cast': [('Samir Habimana', 'Ranger'), ('Mutesi Rwema', 'Sara')],
    },
    {
        'title': 'A Promise in April',
        'description': 'Two former classmates reunite during independence '
                       'celebrations and reconsider the promise they made years ago.',
        'category': 'Romance',
        'genres': ['Drama'],
        'year': 2025, 'minutes': 101, 'rating': 'PG',
        'language': 'English', 'country': 'Rwanda', 'views': 860,
        'featured': False,
        'cast': [('Diane Ingabire', 'Yvonne'), ('Eric Nkurunziza', 'Patrick')],
    },
    {
        'title': 'Code Name: Imanzi',
        'description': 'A quiet analyst is pulled into a race to stop a signal that '
                       'could shut down the country’s power grid.',
        'category': 'Sci-Fi',
        'genres': ['Action', 'Thriller'],
        'year': 2026, 'minutes': 119, 'rating': 'PG-13',
        'language': 'English', 'country': 'Rwanda', 'views': 742,
        'featured': False,
        'cast': [('Kwizera Niyo', 'Kai'), ('Mutesi Rwema', 'Dr. Nia')],
    },
    {
        'title': 'The Silent Drum',
        'description': 'A percussionist searches for the lost rhythm of a village '
                       'ceremony and records the elders who still remember it.',
        'category': 'Documentary',
        'genres': ['Drama'],
        'year': 2022, 'minutes': 76, 'rating': 'G',
        'language': 'English', 'country': 'Rwanda', 'views': 610,
        'featured': False,
        'cast': [('Eric Nkurunziza', 'Himself'), ('Aline Uwimana', 'Narrator')],
    },
    {
        'title': 'Sunrise over Kivu',
        'description': 'A lakeside photographer and a boat builder find common '
                       'ground while preparing for the annual regatta.',
        'category': 'Romance',
        'genres': ['Adventure', 'Comedy'],
        'year': 2024, 'minutes': 94, 'rating': 'PG',
        'language': 'English', 'country': 'Rwanda', 'views': 534,
        'featured': False,
        'cast': [('Diane Ingabire', 'Lena'), ('Samir Habimana', 'Oscar')],
    },
]


def _font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # older Pillow
        return ImageFont.load_default()


def _image_bytes(title, subtitle, size=(960, 540)):
    """Generate a deterministic, on-brand gradient card as PNG bytes."""
    width, height = size
    seed = zlib.crc32(title.encode('utf-8'))
    hue_shift = seed % 90
    top = (44 + hue_shift // 3, 26, 82 + hue_shift // 2)
    bottom = (8, 10, 24)

    image = Image.new('RGB', size)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / max(height - 1, 1)
        colour = tuple(
            int(top[i] * (1 - ratio) + bottom[i] * ratio) for i in range(3)
        )
        draw.line([(0, y), (width, y)], fill=colour)

    for index in range(5):
        offset = (seed // (index + 2)) % 140
        radius = 90 + index * 26
        x = (seed + index * 211) % width
        y = (seed // 7 + index * 97) % height
        draw.ellipse(
            [x - radius, y - radius, x + radius, y + radius],
            outline=(255, 255, 255, 40),
            width=2,
        )

    draw.text((48, height // 2 - 54), title[:34], fill='white', font=_font(44))
    draw.text((48, height // 2 + 6), subtitle[:52], fill=(212, 205, 235), font=_font(24))
    draw.text((48, height - 58), 'DUSAFILMS', fill=(255, 180, 120), font=_font(20))

    output = io.BytesIO()
    image.save(output, format='PNG')
    output.seek(0)
    return output


def _watermark_bytes():
    image = Image.new('RGBA', (360, 100), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.text((12, 24), 'DusaFilms', fill=(255, 255, 255, 220), font=_font(46))
    output = io.BytesIO()
    image.save(output, format='PNG')
    output.seek(0)
    return output


def _cloudinary_ready():
    storage = getattr(settings, 'CLOUDINARY_STORAGE', {}) or {}
    url = storage.get('CLOUDINARY_URL') or os.getenv('CLOUDINARY_URL')
    if url:
        cloudinary.config(cloudinary_url=url, secure=True)
    elif all(storage.get(key) for key in ('CLOUD_NAME', 'API_KEY', 'API_SECRET')):
        cloudinary.config(
            cloud_name=storage['CLOUD_NAME'],
            api_key=storage['API_KEY'],
            api_secret=storage['API_SECRET'],
            secure=True,
        )
    config = cloudinary.config()
    return bool(config.cloud_name and config.api_key and config.api_secret)


def _upload_image(public_id, title, subtitle, size=(960, 540)):
    result = cloudinary.uploader.upload(
        _image_bytes(title, subtitle, size),
        public_id=public_id,
        resource_type='image',
        overwrite=True,
        invalidate=True,
    )
    return result.get('public_id')


def _upload_watermark():
    result = cloudinary.uploader.upload(
        _watermark_bytes(),
        public_id='dusafilms/watermark',
        resource_type='image',
        overwrite=True,
        invalidate=True,
    )
    return result.get('public_id')


def _upload_video():
    result = cloudinary.uploader.upload(
        VIDEO_SOURCE,
        public_id=VIDEO_PUBLIC_ID,
        resource_type='video',
        overwrite=True,
    )
    return result.get('public_id')


def _video_url(public_id):
    """Public, watermarked MP4 derivative — never the Cloudinary master."""
    transform = getattr(settings, 'WATERMARK_TRANSFORM', '')
    url, _ = cloudinary.utils.cloudinary_url(
        public_id,
        resource_type='video',
        type='upload',
        secure=True,
        format='mp4',
        raw_transformation=transform,
    )
    return url


def _hls_url(public_id):
    result = cloudinary.uploader.explicit(
        public_id,
        resource_type='video',
        type='upload',
        eager=[{'streaming_profile': 'hd', 'format': 'm3u8'}],
        eager_async=False,
    )
    eager = (result or {}).get('eager') or []
    return eager[0].get('secure_url') if eager else None


def _fill_blank(instance, values, fields):
    """Fill only explicitly listed blank fields; never overwrite real content."""
    updates = []
    for field in fields:
        value = values.get(field)
        if value and not getattr(instance, field):
            setattr(instance, field, value)
            updates.append(field)
    if updates:
        instance.save(update_fields=updates)
    return bool(updates)


class Command(BaseCommand):
    help = 'Seed an idempotent starter catalogue without overwriting admin content.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--skip-media',
            action='store_true',
            help='Create database rows without uploading Cloudinary media.',
        )

    def handle(self, *args, **options):
        media = not options['skip_media'] and _cloudinary_ready()
        if not media:
            self.stderr.write(
                'Cloudinary not configured (or --skip-media used): '
                'seeding catalogue rows without artwork/video.'
            )

        watermark_id = None
        video_id = None
        mp4_url = None
        hls_url = None
        if media:
            try:
                watermark_id = _upload_watermark()
                video_id = _upload_video()
                mp4_url = _video_url(video_id) if video_id else None
                hls_url = _hls_url(video_id) if video_id else None
            except Exception as exc:
                self.stderr.write(f'Starter media upload failed: {exc}')

        categories = {}
        for name in CATEGORIES:
            slug = slugify(name)
            image_id = (
                _upload_image(f'dusafilms/starter/category-{slug}', name, 'Browse titles')
                if media else None
            )
            category, _ = Category.objects.get_or_create(
                name=name,
                defaults={'slug': slug, 'image': image_id},
            )
            _fill_blank(category, {'image': image_id}, ['image'])
            categories[name] = category

        people = {}
        for name, bio in PEOPLE:
            slug = slugify(name)
            photo_id = (
                _upload_image(f'dusafilms/starter/person-{slug}', name, 'Cast & crew', (480, 480))
                if media else None
            )
            person, _ = Person.objects.get_or_create(
                slug=slug,
                defaults={'name': name, 'bio': bio, 'photo': photo_id},
            )
            _fill_blank(person, {'photo': photo_id}, ['photo'])
            people[name] = person

        movies = []
        for index, item in enumerate(MOVIES):
            slug = slugify(item['title'])
            thumb_id = (
                _upload_image(f'dusafilms/starter/{slug}-thumb', item['title'], 'Now streaming')
                if media else None
            )
            backdrop_id = (
                _upload_image(
                    f'dusafilms/starter/{slug}-backdrop',
                    item['title'],
                    'A DusaFilms premiere',
                    (1280, 720),
                )
                if media else None
            )
            values = {
                'title': item['title'],
                'description': item['description'],
                'category': categories[item['category']],
                'thumbnail': thumb_id,
                'backdrop': backdrop_id,
                'cloudinary_video': video_id,
                'video_url': mp4_url,
                'hls_url': hls_url,
                'duration_seconds': item['minutes'] * 60,
                'release_year': item['year'],
                'maturity_rating': item['rating'],
                'language': item['language'],
                'country': item['country'],
                'view_count': item['views'],
                'upload_time': timezone.now() - timedelta(days=index),
                'is_published': True,
                'is_approved': True,
                'is_featured': item['featured'],
            }
            movie, created = Movie.objects.get_or_create(slug=slug, defaults=values)
            if not created:
                _fill_blank(
                    movie, values,
                    ['thumbnail', 'backdrop', 'cloudinary_video', 'video_url', 'hls_url'],
                )
            movie.genres.add(*(categories[name] for name in item['genres']))

            for order, (person_name, character) in enumerate(item['cast']):
                CastCredit.objects.get_or_create(
                    movie=movie,
                    person=people[person_name],
                    role='Actor',
                    defaults={'character': character, 'order': order},
                )
            movies.append(movie)

        for member in TEAM:
            photo_id = (
                _upload_image(
                    f'dusafilms/starter/team-{slugify(member["name"])}',
                    member['name'],
                    member['role'].replace('_', ' ').title(),
                    (480, 480),
                )
                if media else None
            )
            member_values = {
                'role': member['role'],
                'bio': member['bio'],
                'photo': photo_id,
                'email': member['email'],
                'display_order': member['display_order'],
                'is_active': True,
            }
            team_member, _ = TeamMember.objects.get_or_create(
                name=member['name'], defaults=member_values,
            )
            _fill_blank(team_member, member_values, ['photo'])

        admin = get_user_model().objects.filter(username='dusafilms').first()
        if admin:
            for title, message in ANNOUNCEMENTS:
                Announcement.objects.get_or_create(
                    title=title,
                    defaults={
                        'message': message,
                        'created_by': admin,
                        'is_active': True,
                    },
                )

            for category in tuple(categories.values())[:3]:
                UserCategoryFollow.objects.get_or_create(
                    user=admin,
                    category=category,
                    defaults={'receive_emails': True},
                )

            profile, _ = Profile.objects.get_or_create(user=admin)
            avatar_id = (
                _upload_image(
                    'dusafilms/starter/admin-avatar',
                    admin.username,
                    'Administrator',
                    (480, 480),
                )
                if media else None
            )
            _fill_blank(profile, {'profile_photo': avatar_id}, ['profile_photo'])

            ratings = [5, 4, 5, 4]
            comments = [
                'A strong addition to the catalogue — the pacing is excellent.',
                'Beautiful photography and a story that stays with you.',
                'Worth watching with the whole family.',
            ]
            for index, movie in enumerate(movies):
                if index < len(ratings):
                    MovieRating.objects.get_or_create(
                        user=admin, movie=movie,
                        defaults={'rating': ratings[index]},
                    )
                if index < len(comments):
                    Comment.objects.get_or_create(
                        user=admin,
                        movie=movie,
                        text=comments[index],
                        defaults={'guest_name': '', 'is_approved': True},
                    )
                if index < 2:
                    WatchProgress.objects.get_or_create(
                        user=admin, movie=movie,
                        defaults={'progress_percent': 35 + index * 20},
                    )
                if index == 1:
                    WatchLater.objects.get_or_create(user=admin, movie=movie)
                if index == 0:
                    NotificationLog.objects.get_or_create(
                        user=admin,
                        notification_type='new_movie',
                        movie=movie,
                        defaults={'status': 'sent'},
                    )
        else:
            self.stderr.write('Admin user not found; skipped user-specific starter rows.')

        self.stdout.write(self.style.SUCCESS(
            'Starter catalogue ready: '
            f'{Category.objects.count()} categories, '
            f'{Movie.objects.count()} movies, '
            f'{Person.objects.count()} people, '
            f'{TeamMember.objects.count()} team members.'
        ))
        if watermark_id:
            self.stdout.write(f'Watermark asset: {watermark_id}')
