from datetime import timedelta
import posixpath
from typing import Optional
import uuid

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .crypto import encrypt_ip
from .models import (
    ActorActivity,
    FileTransfer,
    SubscriptionPlan,
    TransferAuditEvent,
    UserEntitlement,
    UserProfile,
)
from .storage import purge_transfer_staging

HEARTBEAT_STALE_SECONDS = 120


def ensure_default_plans() -> None:
    defaults = [
        {
            'code': 'standard',
            'name': 'Standard Plan',
            'price_paise': settings.DROPCODE_CONFIG['prices']['standardPaise'],
            'max_bytes': settings.DROPCODE_CONFIG['standardLimitBytes'],
            'valid_days': settings.DROPCODE_CONFIG['planValidDays'],
        },
        {
            'code': 'large',
            'name': 'Large Plan',
            'price_paise': settings.DROPCODE_CONFIG['prices']['largePaise'],
            'max_bytes': settings.DROPCODE_CONFIG['maxTransferBytes'],
            'valid_days': settings.DROPCODE_CONFIG['planValidDays'],
        },
    ]
    for plan_data in defaults:
        SubscriptionPlan.objects.update_or_create(
            code=plan_data['code'],
            defaults={
                'name': plan_data['name'],
                'price_paise': plan_data['price_paise'],
                'max_bytes': plan_data['max_bytes'],
                'valid_days': plan_data['valid_days'],
            },
        )


def get_active_entitlement(user: Optional[UserProfile]) -> Optional[UserEntitlement]:
    if not user:
        return None
    now = timezone.now()
    return (
        UserEntitlement.objects.select_related('plan')
        .filter(user=user, status='active', expires_at__gt=now)
        .order_by('-expires_at')
        .first()
    )


def clear_activity(actor_id: str, transfer_id: Optional[uuid.UUID] = None) -> None:
    if not actor_id:
        return
    qs = ActorActivity.objects.filter(actor_id=actor_id)
    if transfer_id is not None:
        qs = qs.filter(transfer_id=transfer_id)
    qs.update(state=ActorActivity.STATE_IDLE, transfer_id=None, updated_at=timezone.now())


def set_activity(actor_id: str, state: str, transfer_id: Optional[uuid.UUID]) -> ActorActivity:
    activity, _ = ActorActivity.objects.update_or_create(
        actor_id=actor_id,
        defaults={
            'state': state,
            'transfer_id': transfer_id,
            'last_heartbeat_at': timezone.now(),
        },
    )
    return activity


def sync_transfer_expiration(transfer: FileTransfer) -> FileTransfer:
    now = timezone.now()
    if transfer.state == FileTransfer.STATE_READY and transfer.expires_at and now >= transfer.expires_at:
        transfer.state = FileTransfer.STATE_EXPIRED
        transfer.code_hash = None
        transfer.save(update_fields=['state', 'code_hash'])
        purge_transfer_staging(str(transfer.id))
        clear_activity(transfer.sender_actor_id, transfer.id)
    elif (
        transfer.state == FileTransfer.STATE_CLAIMED
        and transfer.download_expires_at
        and now >= transfer.download_expires_at
    ):
        transfer.state = FileTransfer.STATE_EXPIRED
        transfer.download_token_hash = None
        transfer.save(update_fields=['state', 'download_token_hash'])
        purge_transfer_staging(str(transfer.id))
        clear_activity(transfer.sender_actor_id, transfer.id)
        if transfer.receiver_actor_id:
            clear_activity(transfer.receiver_actor_id, transfer.id)
    return transfer


def get_actor_activity(actor_id: str) -> ActorActivity:
    activity, _ = ActorActivity.objects.get_or_create(
        actor_id=actor_id,
        defaults={'state': ActorActivity.STATE_IDLE, 'transfer_id': None},
    )
    if activity.state == ActorActivity.STATE_IDLE:
        return activity

    now = timezone.now()
    stale_cutoff = now - timedelta(seconds=HEARTBEAT_STALE_SECONDS)
    if activity.last_heartbeat_at and activity.last_heartbeat_at < stale_cutoff:
        activity.state = ActorActivity.STATE_IDLE
        activity.transfer_id = None
        activity.save(update_fields=['state', 'transfer_id', 'updated_at'])
        return activity

    if activity.transfer_id:
        transfer = FileTransfer.objects.filter(id=activity.transfer_id).first()
        if transfer:
            transfer = sync_transfer_expiration(transfer)
        if not transfer or transfer.state in (
            FileTransfer.STATE_DELIVERED,
            FileTransfer.STATE_EXPIRED,
            FileTransfer.STATE_CANCELLED,
        ):
            activity.state = ActorActivity.STATE_IDLE
            activity.transfer_id = None
            activity.save(update_fields=['state', 'transfer_id', 'updated_at'])
    return activity


def sanitize_relative_path(raw_path: str, fallback_name: str) -> str:
    cleaned = (raw_path or fallback_name or 'file').replace('\\', '/').lstrip('/')
    normalized = posixpath.normpath(cleaned)
    parts = [p for p in normalized.split('/') if p not in ('', '.', '..')]
    if not parts:
        return posixpath.basename(fallback_name or 'file') or 'file'
    return '/'.join(parts)[:1024]


def record_audit_event(
    actor_id: str,
    event_type: str,
    ip_address: str,
    transfer: Optional[FileTransfer] = None,
    detail: Optional[dict] = None,
) -> None:
    TransferAuditEvent.objects.create(
        transfer=transfer,
        actor_id=actor_id,
        event_type=event_type,
        ip_enc=encrypt_ip(ip_address),
        detail=detail or {},
    )


def mark_transfer_delivered(transfer_id: uuid.UUID) -> None:
    with transaction.atomic():
        transfer = FileTransfer.objects.select_for_update().get(id=transfer_id)
        if transfer.state == FileTransfer.STATE_DELIVERED:
            return
        transfer.state = FileTransfer.STATE_DELIVERED
        transfer.delivered_at = timezone.now()
        transfer.download_token_hash = None
        transfer.code_hash = None
        transfer.save(update_fields=['state', 'delivered_at', 'download_token_hash', 'code_hash'])

    purge_transfer_staging(str(transfer_id))
    clear_activity(transfer.sender_actor_id, transfer.id)
    if transfer.receiver_actor_id:
        clear_activity(transfer.receiver_actor_id, transfer.id)
