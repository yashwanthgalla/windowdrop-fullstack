import base64
from datetime import datetime, timedelta
import io
import re
import uuid
import zipfile

from django.conf import settings
from django.db import connection, transaction
from django.db.models import Count, Q, Sum
from django.http import StreamingHttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.parsers import BaseParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .auth import ApiException, attach_guest_cookie, get_client_ip, resolve_actor
from .crypto import (
    encrypt_ip,
    generate_download_token,
    generate_share_code,
    hash_code,
    hash_token,
    normalize_code,
)
from .models import (
    ActorActivity,
    BillingOrder,
    FileTransfer,
    SubscriptionPlan,
    TransferItem,
    UserEntitlement,
    UserProfile,
)
from .ratelimit import check_rate_limit, record_failed_attempt, reset_rate_limit
from .services import (
    clear_activity,
    ensure_default_plans,
    get_active_entitlement,
    get_actor_activity,
    mark_transfer_delivered,
    record_audit_event,
    sanitize_relative_path,
    set_activity,
    sync_transfer_expiration,
)
from .storage import item_exists, purge_transfer_staging, stage_encrypted_item, stream_decrypted_item


class BinaryStreamParser(BaseParser):
    media_type = '*/*'

    def parse(self, stream, media_type=None, parser_context=None):
        return stream


class _StreamingZipBuffer(io.RawIOBase):
    """Writable buffer that collects written chunks so ZipFile can stream incrementally."""

    def __init__(self):
        self._chunks: list[bytes] = []

    def writable(self) -> bool:
        return True

    def write(self, b) -> int:
        data = bytes(b)
        if data:
            self._chunks.append(data)
        return len(data)

    def drain(self) -> bytes:
        if not self._chunks:
            return b''
        out = b''.join(self._chunks)
        self._chunks.clear()
        return out


def _serialize_entitlement(entitlement: UserEntitlement | None) -> dict | None:
    if not entitlement:
        return None
    return {
        'id': str(entitlement.id),
        'planCode': entitlement.plan.code,
        'planName': entitlement.plan.name,
        'startsAt': entitlement.starts_at.isoformat(),
        'expiresAt': entitlement.expires_at.isoformat(),
        'status': entitlement.status,
        'maxBytes': entitlement.plan.max_bytes,
    }


def _serialize_session_entitlement(entitlement: UserEntitlement | None) -> dict | None:
    if not entitlement:
        return None
    return {
        'planCode': entitlement.plan.code,
        'maxBytes': entitlement.plan.max_bytes,
        'expiresAt': entitlement.expires_at.isoformat(),
    }


def _serialize_profile(user: UserProfile) -> dict:
    entitlement = get_active_entitlement(user)
    sent_agg = FileTransfer.objects.filter(sender_user=user).aggregate(
        count=Count('id'),
        total=Sum('total_bytes'),
    )
    recv_agg = FileTransfer.objects.filter(
        receiver_user=user,
        state=FileTransfer.STATE_DELIVERED,
    ).aggregate(
        count=Count('id'),
        total=Sum('total_bytes'),
    )
    return {
        'uid': user.uid,
        'email': user.email,
        'displayName': user.display_name,
        'username': user.username,
        'emailVerified': user.email_verified,
        'createdAt': user.created_at.isoformat(),
        'entitlement': _serialize_entitlement(entitlement),
        'stats': {
            'sentCount': sent_agg['count'] or 0,
            'receivedCount': recv_agg['count'] or 0,
            'totalSentBytes': sent_agg['total'] or 0,
            'totalReceivedBytes': recv_agg['total'] or 0,
        },
    }


def _safe_filename_header(filename: str) -> str:
    clean = re.sub(r'[\r\n"\\]', '_', filename or 'download')
    return f'attachment; filename="{clean}"'


class HealthzView(APIView):
    def get(self, request):
        return Response({'status': 'ok'})


class ReadyzView(APIView):
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
                cursor.fetchone()
            return Response({'status': 'ready', 'database': 'ok'})
        except Exception as exc:
            return Response(
                {'status': 'unavailable', 'database': str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


class ConfigView(APIView):
    def get(self, request):
        return Response(settings.DROPCODE_CONFIG)


class SessionView(APIView):
    def get(self, request):
        actor = resolve_actor(request, require_auth=False)
        activity = get_actor_activity(actor.actor_id)
        entitlement = get_active_entitlement(actor.user)

        payload = {
            'identity': {
                'kind': actor.kind,
                'id': actor.user.uid if actor.user else actor.actor_id,
                'displayName': actor.display_name,
                'emailVerified': actor.email_verified,
            },
            'activity': {
                'state': activity.state,
                'transferId': str(activity.transfer_id) if activity.transfer_id else None,
            },
            'entitlement': _serialize_session_entitlement(entitlement),
        }
        return attach_guest_cookie(Response(payload), actor)


class HeartbeatView(APIView):
    def post(self, request):
        actor = resolve_actor(request, require_auth=False)
        activity = get_actor_activity(actor.actor_id)
        if activity.state != ActorActivity.STATE_IDLE:
            activity.last_heartbeat_at = timezone.now()
            activity.save(update_fields=['last_heartbeat_at', 'updated_at'])
        return attach_guest_cookie(Response({'ok': True}), actor)


class QuoteTransferView(APIView):
    def post(self, request):
        actor = resolve_actor(request, require_auth=False)
        data = request.data if isinstance(request.data, dict) else {}
        items = data.get('items') or []
        if not isinstance(items, list) or len(items) == 0:
            raise ApiException('INVALID_REQUEST', 'At least one file item is required.')

        total_bytes = 0
        for item in items:
            try:
                size = int(item.get('size', 0))
            except (TypeError, ValueError):
                raise ApiException('INVALID_REQUEST', 'Invalid file size in quote.')
            if size < 0:
                raise ApiException('INVALID_REQUEST', 'File size cannot be negative.')
            total_bytes += size

        cfg = settings.DROPCODE_CONFIG
        if total_bytes > cfg['maxTransferBytes']:
            raise ApiException(
                'TRANSFER_TOO_LARGE',
                'Transfer exceeds 20 GB maximum limit.',
                status.HTTP_400_BAD_REQUEST,
            )

        if total_bytes <= cfg['freeLimitBytes']:
            tier = 'free'
        elif total_bytes <= cfg['standardLimitBytes']:
            tier = 'standard'
        else:
            tier = 'large'

        return attach_guest_cookie(
            Response({
                'allowed': True,
                'tier': tier,
                'pricePaise': 0,
                'requirements': [],
                'totalBytes': total_bytes,
            }),
            actor,
        )


class CreateTransferView(APIView):
    def post(self, request):
        actor = resolve_actor(request, require_auth=False)
        activity = get_actor_activity(actor.actor_id)
        if activity.state != ActorActivity.STATE_IDLE:
            raise ApiException(
                'ACTIVITY_IN_PROGRESS',
                "You're already sending or receiving files. Finish or cancel first.",
                status.HTTP_409_CONFLICT,
            )

        data = request.data if isinstance(request.data, dict) else {}
        raw_items = data.get('items') or []
        has_folder = bool(data.get('hasFolder', False))
        sender_name = str(data.get('senderName') or '').strip()[:40]

        if not isinstance(raw_items, list) or len(raw_items) == 0:
            raise ApiException('INVALID_REQUEST', 'Transfer must contain at least one file.')
        if len(raw_items) > 2000:
            raise ApiException('TOO_MANY_FILES', 'Maximum 2000 files per transfer.')

        parsed_items = []
        total_bytes = 0
        for idx, item in enumerate(raw_items):
            name = str(item.get('name') or 'file').strip()[:255]
            raw_path = str(item.get('path') or name)
            rel_path = sanitize_relative_path(raw_path, name)
            mime_type = str(item.get('type') or 'application/octet-stream')[:160]
            try:
                size = int(item.get('size', 0))
            except (TypeError, ValueError):
                raise ApiException('INVALID_REQUEST', f'Invalid file size for {name}.')
            if size < 0:
                raise ApiException('INVALID_REQUEST', f'Negative file size for {name}.')
            total_bytes += size
            parsed_items.append((idx, name, rel_path, mime_type, size))

        if total_bytes > settings.DROPCODE_CONFIG['maxTransferBytes']:
            raise ApiException(
                'TRANSFER_TOO_LARGE',
                'Transfer exceeds 20 GB maximum limit.',
                status.HTTP_400_BAD_REQUEST,
            )

        inferred_folder = has_folder or any('/' in it[2] for it in parsed_items)
        if inferred_folder and '/' in parsed_items[0][2]:
            package_name = parsed_items[0][2].split('/')[0]
        else:
            package_name = parsed_items[0][1]

        display_name = actor.display_name if actor.is_authenticated else (sender_name or 'Guest')
        client_ip = get_client_ip(request)

        with transaction.atomic():
            transfer = FileTransfer.objects.create(
                sender_actor_id=actor.actor_id,
                sender_user=actor.user,
                sender_display_name=display_name,
                state=FileTransfer.STATE_UPLOADING,
                has_folder=inferred_folder,
                original_filename=package_name[:255],
                total_bytes=total_bytes,
                item_count=len(parsed_items),
                sender_ip_enc=encrypt_ip(client_ip),
            )

            created_items = [
                TransferItem.objects.create(
                    transfer=transfer,
                    item_index=idx,
                    name=name,
                    relative_path=rel_path,
                    mime_type=mime_type,
                    size_bytes=size,
                )
                for idx, name, rel_path, mime_type, size in parsed_items
            ]

            set_activity(actor.actor_id, ActorActivity.STATE_SENDING, transfer.id)
            record_audit_event(
                actor.actor_id,
                'transfer_created',
                client_ip,
                transfer=transfer,
                detail={'itemCount': len(created_items), 'totalBytes': total_bytes},
            )

        response = Response(
            {
                'transferId': str(transfer.id),
                'items': [
                    {'index': item.item_index, 'itemId': str(item.id)}
                    for item in created_items
                ],
            },
            status=status.HTTP_201_CREATED,
        )
        return attach_guest_cookie(response, actor)


class UploadTransferItemView(APIView):
    parser_classes = [BinaryStreamParser]

    def put(self, request, transfer_id, item_id):
        actor = resolve_actor(request, require_auth=False)
        transfer = FileTransfer.objects.filter(id=transfer_id).first()
        if not transfer or transfer.sender_actor_id != actor.actor_id:
            raise ApiException('NOT_FOUND', 'Transfer not found.', status.HTTP_404_NOT_FOUND)
        if transfer.state != FileTransfer.STATE_UPLOADING:
            raise ApiException('INVALID_STATE', 'Transfer is no longer accepting uploads.', status.HTTP_409_CONFLICT)

        item = TransferItem.objects.filter(id=item_id, transfer=transfer).first()
        if not item:
            raise ApiException('NOT_FOUND', 'Transfer item not found.', status.HTTP_404_NOT_FOUND)

        stream = request.data
        actual_bytes = stage_encrypted_item(str(transfer.id), str(item.id), stream)
        if actual_bytes > settings.DROPCODE_CONFIG['maxTransferBytes']:
            purge_transfer_staging(str(transfer.id))
            raise ApiException('TRANSFER_TOO_LARGE', 'Uploaded payload exceeds limit.', status.HTTP_400_BAD_REQUEST)

        item.uploaded = True
        item.size_bytes = actual_bytes
        item.uploaded_at = timezone.now()
        item.save(update_fields=['uploaded', 'size_bytes', 'uploaded_at'])

        # Refresh sender heartbeat during large uploads
        set_activity(actor.actor_id, ActorActivity.STATE_SENDING, transfer.id)
        return attach_guest_cookie(Response({'ok': True}), actor)


class CompleteTransferView(APIView):
    def post(self, request, transfer_id):
        actor = resolve_actor(request, require_auth=False)
        transfer = FileTransfer.objects.filter(id=transfer_id).first()
        if not transfer or transfer.sender_actor_id != actor.actor_id:
            raise ApiException('NOT_FOUND', 'Transfer not found.', status.HTTP_404_NOT_FOUND)

        if transfer.state != FileTransfer.STATE_UPLOADING:
            raise ApiException('INVALID_STATE', 'Transfer cannot be completed in its current state.', status.HTTP_409_CONFLICT)

        missing_items = transfer.items.filter(uploaded=False).exists()
        if missing_items:
            raise ApiException('UPLOAD_INCOMPLETE', 'All transfer items must be uploaded first.')

        ttl_seconds = settings.DROPCODE_CONFIG['codeTtlSeconds']
        expires_at = timezone.now() + timedelta(seconds=ttl_seconds)

        # Ensure unique code hash
        code = ''
        code_digest = ''
        for _ in range(10):
            candidate = generate_share_code(8)
            digest = hash_code(candidate)
            if not FileTransfer.objects.filter(code_hash=digest).exists():
                code = candidate
                code_digest = digest
                break
        if not code:
            raise ApiException('SERVER_ERROR', 'Unable to allocate unique share code.', status.HTTP_500_INTERNAL_SERVER_ERROR)

        total_bytes = transfer.items.aggregate(total=Sum('size_bytes'))['total'] or 0
        transfer.total_bytes = total_bytes
        transfer.state = FileTransfer.STATE_READY
        transfer.code_hash = code_digest
        transfer.expires_at = expires_at
        transfer.save(update_fields=['total_bytes', 'state', 'code_hash', 'expires_at'])

        record_audit_event(
            actor.actor_id,
            'transfer_ready',
            get_client_ip(request),
            transfer=transfer,
        )

        return attach_guest_cookie(
            Response({
                'code': code,
                'expiresAt': expires_at.isoformat(),
                'state': 'ready',
            }),
            actor,
        )


class SenderTransferStatusView(APIView):
    def get(self, request, transfer_id):
        actor = resolve_actor(request, require_auth=False)
        transfer = FileTransfer.objects.filter(id=transfer_id).first()
        if not transfer or transfer.sender_actor_id != actor.actor_id:
            raise ApiException('NOT_FOUND', 'Transfer not found.', status.HTTP_404_NOT_FOUND)

        transfer = sync_transfer_expiration(transfer)
        expires_at = transfer.expires_at or timezone.now()
        return attach_guest_cookie(
            Response({
                'state': transfer.state,
                'expiresAt': expires_at.isoformat(),
            }),
            actor,
        )


class CancelTransferView(APIView):
    def delete(self, request, transfer_id):
        actor = resolve_actor(request, require_auth=False)
        transfer = FileTransfer.objects.filter(id=transfer_id).first()
        if not transfer or transfer.sender_actor_id != actor.actor_id:
            raise ApiException('NOT_FOUND', 'Transfer not found.', status.HTTP_404_NOT_FOUND)

        if transfer.state != FileTransfer.STATE_DELIVERED:
            transfer.state = FileTransfer.STATE_CANCELLED
            transfer.code_hash = None
            transfer.download_token_hash = None
            transfer.save(update_fields=['state', 'code_hash', 'download_token_hash'])
            purge_transfer_staging(str(transfer.id))

        clear_activity(actor.actor_id, transfer.id)
        if transfer.receiver_actor_id:
            clear_activity(transfer.receiver_actor_id, transfer.id)

        record_audit_event(
            actor.actor_id,
            'transfer_cancelled',
            get_client_ip(request),
            transfer=transfer,
        )
        return attach_guest_cookie(Response(status=status.HTTP_204_NO_CONTENT), actor)


class VerifyCodeView(APIView):
    def post(self, request):
        actor = resolve_actor(request, require_auth=False)
        client_ip = get_client_ip(request)
        check_rate_limit(client_ip, actor.actor_id)

        activity = get_actor_activity(actor.actor_id)
        if activity.state != ActorActivity.STATE_IDLE:
            raise ApiException(
                'ACTIVITY_IN_PROGRESS',
                "You're already sending or receiving files. Finish or cancel first.",
                status.HTTP_409_CONFLICT,
            )

        data = request.data if isinstance(request.data, dict) else {}
        raw_code = str(data.get('code') or '')
        clean_code = normalize_code(raw_code)
        if len(clean_code) != 8:
            attempts_left = record_failed_attempt(client_ip, actor.actor_id)
            raise ApiException(
                'INVALID_OR_EXPIRED_CODE',
                'Code must be 8 alphanumeric characters.',
                status.HTTP_400_BAD_REQUEST,
                extras={'attemptsLeft': attempts_left},
            )

        code_digest = hash_code(clean_code)
        now = timezone.now()
        error_kind: str | None = None

        with transaction.atomic():
            transfer = FileTransfer.objects.select_for_update().filter(code_hash=code_digest).first()
            if not transfer:
                error_kind = 'invalid'
            else:
                transfer = sync_transfer_expiration(transfer)
                if transfer.state != FileTransfer.STATE_READY or (transfer.expires_at and transfer.expires_at <= now):
                    error_kind = 'invalid'
                elif transfer.sender_actor_id == actor.actor_id:
                    error_kind = 'own'

            if error_kind is None:
                download_token = generate_download_token()
                download_expires_at = now + timedelta(
                    seconds=settings.DROPCODE_CONFIG['downloadWindowSeconds']
                )

                transfer.state = FileTransfer.STATE_CLAIMED
                transfer.code_hash = None  # Single-use redemption
                transfer.download_token_hash = hash_token(download_token)
                transfer.download_expires_at = download_expires_at
                transfer.receiver_actor_id = actor.actor_id
                transfer.receiver_user = actor.user
                transfer.receiver_display_name = actor.display_name
                transfer.receiver_ip_enc = encrypt_ip(client_ip)
                transfer.save(update_fields=[
                    'state',
                    'code_hash',
                    'download_token_hash',
                    'download_expires_at',
                    'receiver_actor_id',
                    'receiver_user',
                    'receiver_display_name',
                    'receiver_ip_enc',
                ])

                set_activity(actor.actor_id, ActorActivity.STATE_RECEIVING, transfer.id)
                reset_rate_limit(client_ip, actor.actor_id)
                record_audit_event(
                    actor.actor_id,
                    'transfer_claimed',
                    client_ip,
                    transfer=transfer,
                )

        if error_kind == 'invalid':
            attempts_left = record_failed_attempt(client_ip, actor.actor_id)
            raise ApiException(
                'INVALID_OR_EXPIRED_CODE',
                "That code isn't valid or has expired.",
                status.HTTP_404_NOT_FOUND,
                extras={'attemptsLeft': attempts_left},
            )
        if error_kind == 'own':
            raise ApiException(
                'OWN_TRANSFER',
                "You can't receive a transfer you're sending.",
                status.HTTP_403_FORBIDDEN,
            )

        items = list(transfer.items.all().order_by('item_index'))
        payload = {
            'transferId': str(transfer.id),
            'sender': {
                'displayName': transfer.sender_display_name or 'Sender',
            },
            'items': [
                {
                    'id': str(it.id),
                    'name': it.name,
                    'size': it.size_bytes,
                    'path': it.relative_path,
                    'type': it.mime_type,
                }
                for it in items
            ],
            'totalSize': transfer.total_bytes,
            'downloadToken': download_token,
            'downloadExpiresAt': download_expires_at.isoformat(),
            'originalFilename': transfer.original_filename or 'package',
            'hasFolder': transfer.has_folder,
        }
        return attach_guest_cookie(Response(payload), actor)


class ReceiverStatusView(APIView):
    def get(self, request, transfer_id):
        actor = resolve_actor(request, require_auth=False)
        transfer = FileTransfer.objects.filter(id=transfer_id).first()
        if not transfer:
            raise ApiException('NOT_FOUND', 'Transfer not found.', status.HTTP_404_NOT_FOUND)
        if transfer.receiver_actor_id and transfer.receiver_actor_id != actor.actor_id:
            raise ApiException('FORBIDDEN', 'You do not have access to this transfer.', status.HTTP_403_FORBIDDEN)

        transfer = sync_transfer_expiration(transfer)
        items = list(transfer.items.all().order_by('item_index'))
        expires_at = transfer.download_expires_at or transfer.expires_at or timezone.now()

        return attach_guest_cookie(
            Response({
                'state': transfer.state,
                'items': [
                    {'id': str(it.id), 'downloaded': it.downloaded}
                    for it in items
                ],
                'downloadExpiresAt': expires_at.isoformat(),
            }),
            actor,
        )


def _validate_download_access(transfer_id, token: str) -> FileTransfer:
    if not token:
        raise ApiException('DOWNLOAD_TOKEN_REQUIRED', 'Missing download token.', status.HTTP_401_UNAUTHORIZED)

    transfer = FileTransfer.objects.filter(id=transfer_id).first()
    if not transfer:
        raise ApiException('NOT_FOUND', 'Transfer not found.', status.HTTP_404_NOT_FOUND)

    transfer = sync_transfer_expiration(transfer)
    if transfer.state == FileTransfer.STATE_DELIVERED:
        raise ApiException('ALREADY_DELIVERED', 'This transfer has already been delivered and purged.', status.HTTP_410_GONE)
    if transfer.state != FileTransfer.STATE_CLAIMED:
        raise ApiException('TRANSFER_UNAVAILABLE', 'Transfer is expired or cancelled.', status.HTTP_410_GONE)

    if not transfer.download_token_hash or transfer.download_token_hash != hash_token(token):
        raise ApiException('INVALID_DOWNLOAD_TOKEN', 'Invalid download token.', status.HTTP_403_FORBIDDEN)

    if transfer.download_expires_at and timezone.now() >= transfer.download_expires_at:
        sync_transfer_expiration(transfer)
        raise ApiException('DOWNLOAD_EXPIRED', 'Download window expired.', status.HTTP_410_GONE)

    return transfer


class DownloadItemView(APIView):
    def get(self, request, transfer_id, item_id):
        token = request.query_params.get('t', '')
        transfer = _validate_download_access(transfer_id, token)

        item = TransferItem.objects.filter(id=item_id, transfer=transfer).first()
        if not item or not item_exists(str(transfer.id), str(item.id)):
            raise ApiException('NOT_FOUND', 'Transfer file not found in staging.', status.HTTP_404_NOT_FOUND)

        def stream_generator():
            completed = False
            try:
                for chunk in stream_decrypted_item(str(transfer.id), str(item.id)):
                    yield chunk
                completed = True
            finally:
                if completed:
                    TransferItem.objects.filter(id=item.id).update(
                        downloaded=True,
                        downloaded_at=timezone.now(),
                    )
                    remaining = TransferItem.objects.filter(transfer=transfer, downloaded=False).exists()
                    if not remaining:
                        mark_transfer_delivered(transfer.id)

        response = StreamingHttpResponse(
            stream_generator(),
            content_type=item.mime_type or 'application/octet-stream',
        )
        response['Content-Length'] = str(item.size_bytes)
        response['Content-Disposition'] = _safe_filename_header(item.name)
        response['Cache-Control'] = 'no-store'
        return response


class DownloadZipView(APIView):
    def get(self, request, transfer_id):
        token = request.query_params.get('t', '')
        transfer = _validate_download_access(transfer_id, token)
        items = list(transfer.items.all().order_by('item_index'))
        if not items:
            raise ApiException('NOT_FOUND', 'No files in transfer.', status.HTTP_404_NOT_FOUND)

        raw_pkg = transfer.original_filename or 'package'
        package_base = re.sub(r'\.zip$', '', raw_pkg, flags=re.IGNORECASE) or 'package'
        zip_filename = f'{package_base}.zip'

        def zip_stream_generator():
            buf = _StreamingZipBuffer()
            completed = False
            try:
                with zipfile.ZipFile(buf, mode='w', compression=zipfile.ZIP_STORED) as zf:
                    for item in items:
                        if not item_exists(str(transfer.id), str(item.id)):
                            continue
                        with zf.open(item.relative_path, mode='w') as z_entry:
                            for chunk in stream_decrypted_item(str(transfer.id), str(item.id)):
                                z_entry.write(chunk)
                                data = buf.drain()
                                if data:
                                    yield data
                        data = buf.drain()
                        if data:
                            yield data
                tail = buf.drain()
                if tail:
                    yield tail
                completed = True
            finally:
                if completed:
                    TransferItem.objects.filter(transfer=transfer).update(
                        downloaded=True,
                        downloaded_at=timezone.now(),
                    )
                    mark_transfer_delivered(transfer.id)

        response = StreamingHttpResponse(zip_stream_generator(), content_type='application/zip')
        response['Content-Disposition'] = _safe_filename_header(zip_filename)
        response['Cache-Control'] = 'no-store'
        return response


class AbandonReceiveView(APIView):
    def delete(self, request, transfer_id):
        actor = resolve_actor(request, require_auth=False)
        transfer = FileTransfer.objects.filter(id=transfer_id).first()
        if transfer and transfer.receiver_actor_id == actor.actor_id:
            if transfer.state not in (FileTransfer.STATE_DELIVERED, FileTransfer.STATE_EXPIRED):
                transfer.state = FileTransfer.STATE_CANCELLED
                transfer.download_token_hash = None
                transfer.code_hash = None
                transfer.save(update_fields=['state', 'download_token_hash', 'code_hash'])
                purge_transfer_staging(str(transfer.id))
            clear_activity(transfer.sender_actor_id, transfer.id)
        clear_activity(actor.actor_id, uuid.UUID(str(transfer_id)) if transfer else None)
        return attach_guest_cookie(Response(status=status.HTTP_204_NO_CONTENT), actor)


class HistoryView(APIView):
    def get(self, request):
        actor = resolve_actor(request, require_auth=True)
        role = request.query_params.get('role', 'sent')
        if role not in ('sent', 'received'):
            role = 'sent'

        try:
            limit = min(50, max(1, int(request.query_params.get('limit', '20'))))
        except ValueError:
            limit = 20

        qs = FileTransfer.objects.prefetch_related('items')
        if role == 'sent':
            qs = qs.filter(sender_user=actor.user)
        else:
            qs = qs.filter(receiver_user=actor.user)

        cursor = request.query_params.get('cursor')
        if cursor:
            try:
                decoded = base64.urlsafe_b64decode(cursor.encode('ascii')).decode('utf-8')
                ts_str, id_str = decoded.split('|', 1)
                cursor_dt = parse_datetime(ts_str)
                cursor_id = uuid.UUID(id_str)
                if cursor_dt is not None:
                    qs = qs.filter(
                        Q(created_at__lt=cursor_dt)
                        | (Q(created_at=cursor_dt) & Q(id__lt=cursor_id))
                    )
            except Exception:
                raise ApiException('INVALID_CURSOR', 'Invalid pagination cursor.')

        rows = list(qs.order_by('-created_at', '-id')[: limit + 1])
        has_more = len(rows) > limit
        page_rows = rows[:limit]

        entries = []
        for t in page_rows:
            if role == 'sent':
                counterpart = t.receiver_display_name or (
                    'Awaiting Receiver' if t.state in (FileTransfer.STATE_UPLOADING, FileTransfer.STATE_READY) else 'Anonymous Guest'
                )
            else:
                counterpart = t.sender_display_name or 'Anonymous Guest'

            entries.append({
                'id': str(t.id),
                'role': role,
                'counterpartName': counterpart,
                'items': [
                    {
                        'name': it.name,
                        'path': it.relative_path,
                        'size': it.size_bytes,
                        'type': it.mime_type,
                    }
                    for it in t.items.all()
                ],
                'totalBytes': t.total_bytes,
                'state': t.state,
                'createdAt': t.created_at.isoformat(),
                'deliveredAt': t.delivered_at.isoformat() if t.delivered_at else None,
            })

        next_cursor = None
        if has_more and page_rows:
            last = page_rows[-1]
            raw = f'{last.created_at.isoformat()}|{last.id}'
            next_cursor = base64.urlsafe_b64encode(raw.encode('utf-8')).decode('ascii')

        return Response({'entries': entries, 'nextCursor': next_cursor})


class BillingPlansView(APIView):
    def get(self, request):
        ensure_default_plans()
        plans = SubscriptionPlan.objects.all().order_by('price_paise')
        return Response({
            'plans': [
                {
                    'code': p.code,
                    'name': p.name,
                    'pricePaise': p.price_paise,
                    'maxBytes': p.max_bytes,
                    'validDays': p.valid_days,
                }
                for p in plans
            ]
        })


class BillingEntitlementView(APIView):
    def get(self, request):
        actor = resolve_actor(request, require_auth=True)
        entitlement = get_active_entitlement(actor.user)
        return Response(_serialize_entitlement(entitlement))


class BillingCreateOrderView(APIView):
    def post(self, request):
        actor = resolve_actor(request, require_auth=True)
        ensure_default_plans()
        data = request.data if isinstance(request.data, dict) else {}
        plan_code = str(data.get('planCode') or '').strip().lower()

        plan = SubscriptionPlan.objects.filter(code=plan_code).first()
        if not plan:
            raise ApiException('INVALID_PLAN', 'Requested subscription plan does not exist.')

        order_id = f'order_{uuid.uuid4().hex[:18]}'
        payment_session_id = f'session_{uuid.uuid4().hex[:20]}'

        BillingOrder.objects.create(
            order_id=order_id,
            user=actor.user,
            plan=plan,
            amount_paise=plan.price_paise,
            status='created',
            payment_session_id=payment_session_id,
        )

        return Response(
            {
                'orderId': order_id,
                'paymentSessionId': payment_session_id,
                'amountPaise': plan.price_paise,
                'planCode': plan.code,
                'environment': 'sandbox',
            },
            status=status.HTTP_201_CREATED,
        )


class BillingVerifyOrderView(APIView):
    def post(self, request):
        actor = resolve_actor(request, require_auth=True)
        data = request.data if isinstance(request.data, dict) else {}
        order_id = str(data.get('orderId') or '').strip()

        order = BillingOrder.objects.select_related('plan').filter(
            order_id=order_id,
            user=actor.user,
        ).first()
        if not order:
            raise ApiException('NOT_FOUND', 'Billing order not found.', status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        with transaction.atomic():
            if order.status != 'paid':
                order.status = 'paid'
                order.paid_at = now
                order.save(update_fields=['status', 'paid_at'])

                # Expire prior active entitlements and activate new one
                UserEntitlement.objects.filter(user=actor.user, status='active').update(status='superseded')
                entitlement = UserEntitlement.objects.create(
                    user=actor.user,
                    plan=order.plan,
                    starts_at=now,
                    expires_at=now + timedelta(days=order.plan.valid_days),
                    status='active',
                )
            else:
                entitlement = get_active_entitlement(actor.user)

        return Response({
            'success': True,
            'entitlement': _serialize_entitlement(entitlement),
        })


class ProfileView(APIView):
    def get(self, request):
        actor = resolve_actor(request, require_auth=True)
        return Response(_serialize_profile(actor.user))

    def put(self, request):
        actor = resolve_actor(request, require_auth=True)
        user = actor.user
        data = request.data if isinstance(request.data, dict) else {}

        update_fields = ['updated_at']
        if 'displayName' in data and data['displayName'] is not None:
            display_name = str(data['displayName']).strip()
            if not display_name or len(display_name) > 120:
                raise ApiException('INVALID_DISPLAY_NAME', 'Display name must be 1-120 characters.')
            user.display_name = display_name
            update_fields.append('display_name')

        if 'username' in data and data['username'] is not None:
            username = str(data['username']).strip().lower()
            if not re.match(r'^[a-zA-Z0-9_]{3,30}$', username):
                raise ApiException(
                    'INVALID_USERNAME',
                    'Username must be 3-30 alphanumeric or underscore characters.',
                )
            if UserProfile.objects.filter(username=username).exclude(uid=user.uid).exists():
                raise ApiException(
                    'USERNAME_TAKEN',
                    'That username is already taken.',
                    status.HTTP_409_CONFLICT,
                )
            user.username = username
            update_fields.append('username')

        user.save(update_fields=update_fields)
        return Response(_serialize_profile(user))
