from datetime import timedelta
import hashlib

from django.conf import settings
from django.utils import timezone
from rest_framework import status

from .auth import ApiException
from .models import CodeAttemptTracker


def _tracker_key(ip_address: str, actor_id: str) -> str:
    raw = f'{ip_address}|{actor_id}'
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def check_rate_limit(ip_address: str, actor_id: str) -> None:
    key = _tracker_key(ip_address, actor_id)
    tracker = CodeAttemptTracker.objects.filter(key=key).first()
    if not tracker or not tracker.locked_until:
        return

    now = timezone.now()
    if tracker.locked_until > now:
        retry_after = max(1, int((tracker.locked_until - now).total_seconds()))
        raise ApiException(
            'RATE_LIMITED',
            f'Too many failed attempts. Try again in {retry_after} seconds.',
            status.HTTP_429_TOO_MANY_REQUESTS,
            extras={'retryAfterSec': retry_after},
        )


def record_failed_attempt(ip_address: str, actor_id: str) -> int:
    """Increment failed attempt counter.

    Raises RATE_LIMITED if threshold exceeded; otherwise returns attemptsLeft.
    """
    max_attempts = settings.DROPCODE_CONFIG['maxAttempts']
    key = _tracker_key(ip_address, actor_id)
    now = timezone.now()

    tracker, _ = CodeAttemptTracker.objects.get_or_create(key=key)
    if tracker.locked_until and tracker.locked_until <= now:
        # Previous lockout expired; reset failed attempt window
        tracker.failed_attempts = 0
        tracker.locked_until = None

    tracker.failed_attempts += 1
    if tracker.failed_attempts >= max_attempts:
        tracker.lockout_count += 1
        # Escalating cooldown: 60s, 120s, 240s, capped at 900s
        cooldown = min(900, 60 * (2 ** (tracker.lockout_count - 1)))
        tracker.locked_until = now + timedelta(seconds=cooldown)
        tracker.failed_attempts = 0
        tracker.save()
        raise ApiException(
            'RATE_LIMITED',
            f'Too many failed attempts. Locked for {cooldown} seconds.',
            status.HTTP_429_TOO_MANY_REQUESTS,
            extras={'retryAfterSec': cooldown},
        )

    tracker.save()
    return max_attempts - tracker.failed_attempts


def reset_rate_limit(ip_address: str, actor_id: str) -> None:
    key = _tracker_key(ip_address, actor_id)
    CodeAttemptTracker.objects.filter(key=key).delete()
