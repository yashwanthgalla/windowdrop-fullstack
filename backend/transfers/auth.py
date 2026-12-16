import base64
from dataclasses import dataclass
import hashlib
import re
import time
from typing import Any, Optional
import uuid

from cryptography.x509 import load_pem_x509_certificate
from django.conf import settings
from django.core.signing import BadSignature, Signer
from django.db import IntegrityError
import jwt
import requests
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .models import UserProfile

GUEST_COOKIE_NAME = 'dropcode_guest'
FIREBASE_CERTS_URL = (
    'https://www.googleapis.com/robot/v1/metadata/x509/'
    'securetoken@system.gserviceaccount.com'
)

_cached_certs: dict[str, str] = {}
_certs_expires_at: float = 0.0


class ApiException(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        http_status: int = status.HTTP_400_BAD_REQUEST,
        extras: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status
        self.extras = extras or {}


def dropcode_exception_handler(exc: Exception, context: dict[str, Any]) -> Optional[Response]:
    if isinstance(exc, ApiException):
        payload: dict[str, Any] = {
            'code': exc.code,
            'message': exc.message,
            **exc.extras,
        }
        return Response({'error': payload}, status=exc.http_status)

    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data
        msg = detail.get('detail', 'Request failed') if isinstance(detail, dict) else str(detail)
        code = 'BAD_REQUEST'
        if response.status_code == 401:
            code = 'LOGIN_REQUIRED'
        elif response.status_code == 403:
            code = 'FORBIDDEN'
        elif response.status_code == 404:
            code = 'NOT_FOUND'
        return Response(
            {'error': {'code': code, 'message': str(msg)}},
            status=response.status_code,
        )
    return None


@dataclass
class Actor:
    kind: str  # 'user' or 'guest'
    actor_id: str
    display_name: str
    email_verified: bool
    user: Optional[UserProfile] = None
    new_guest_cookie: Optional[str] = None

    @property
    def is_authenticated(self) -> bool:
        return self.kind == 'user' and self.user is not None


def _get_firebase_certs() -> dict[str, str]:
    global _cached_certs, _certs_expires_at
    now = time.time()
    if _cached_certs and now < _certs_expires_at:
        return _cached_certs

    resp = requests.get(FIREBASE_CERTS_URL, timeout=5)
    resp.raise_for_status()
    _cached_certs = resp.json()

    cache_control = resp.headers.get('Cache-Control', '')
    match = re.search(r'max-age=(\d+)', cache_control)
    max_age = int(match.group(1)) if match else 3600
    _certs_expires_at = now + max_age
    return _cached_certs


def _verify_firebase_token(token: str) -> dict[str, Any]:
    if settings.ALLOW_DEV_TOKENS and (
        token.startswith('dev_token_') or token.startswith('demo_token_')
    ):
        return _parse_dev_token(token)

    try:
        header = jwt.get_unverified_header(token)
        kid = header.get('kid')
        if not kid:
            raise ApiException('LOGIN_REQUIRED', 'Invalid authentication token', status.HTTP_401_UNAUTHORIZED)

        certs = _get_firebase_certs()
        cert_pem = certs.get(kid)
        if not cert_pem:
            # Force refresh once in case of key rotation
            global _certs_expires_at
            _certs_expires_at = 0
            certs = _get_firebase_certs()
            cert_pem = certs.get(kid)

        if not cert_pem:
            raise ApiException('LOGIN_REQUIRED', 'Token signing key not recognized', status.HTTP_401_UNAUTHORIZED)

        cert_obj = load_pem_x509_certificate(cert_pem.encode('utf-8'))
        public_key = cert_obj.public_key()
        project_id = settings.FIREBASE_PROJECT_ID

        decoded = jwt.decode(
            token,
            key=public_key,
            algorithms=['RS256'],
            audience=project_id,
            issuer=f'https://securetoken.google.com/{project_id}',
        )
        if not decoded.get('sub'):
            raise ApiException('LOGIN_REQUIRED', 'Token missing subject', status.HTTP_401_UNAUTHORIZED)
        return decoded
    except ApiException:
        raise
    except jwt.ExpiredSignatureError:
        raise ApiException('LOGIN_REQUIRED', 'Authentication session expired', status.HTTP_401_UNAUTHORIZED)
    except Exception:
        raise ApiException('LOGIN_REQUIRED', 'Invalid or expired authentication token', status.HTTP_401_UNAUTHORIZED)


def _parse_dev_token(token: str) -> dict[str, Any]:
    if token.startswith('dev_token_'):
        body = token[len('dev_token_'):]
        parts = body.split(':')
        uid = parts[0] or 'dev_user'
        email = f'{uid}@dropcode.local'
        name = 'DropCode User'
        if len(parts) >= 2 and parts[1]:
            try:
                email = base64.b64decode(parts[1]).decode('utf-8')
            except Exception:
                pass
        if len(parts) >= 3 and parts[2]:
            try:
                name = base64.b64decode(parts[2]).decode('utf-8')
            except Exception:
                pass
        return {
            'sub': uid,
            'email': email,
            'name': name,
            'email_verified': True,
        }

    uid = token[len('demo_token_'):] or 'demo_user'
    return {
        'sub': uid,
        'email': f'{uid}@dropcode.local',
        'name': 'DropCode Demo',
        'email_verified': True,
    }


def _generate_default_username(uid: str, email: str) -> str:
    local_part = email.split('@')[0] if '@' in email else uid
    clean = re.sub(r'[^a-zA-Z0-9_]', '_', local_part).strip('_').lower()
    if len(clean) < 3:
        clean = f'user_{clean}'
    base = clean[:20]
    suffix = hashlib.sha256(uid.encode('utf-8')).hexdigest()[:6]
    return f'{base}_{suffix}'[:30]


def _upsert_user_profile(claims: dict[str, Any]) -> UserProfile:
    uid = str(claims['sub'])
    email = claims.get('email') or f'{uid}@dropcode.local'
    display_name = claims.get('name') or email.split('@')[0]
    email_verified = bool(claims.get('email_verified', False))

    profile = UserProfile.objects.filter(uid=uid).first()
    if profile:
        changed = False
        if email and profile.email != email:
            profile.email = email
            changed = True
        if email_verified and not profile.email_verified:
            profile.email_verified = True
            changed = True
        if changed:
            profile.save(update_fields=['email', 'email_verified', 'updated_at'])
        return profile

    username = _generate_default_username(uid, email)
    for attempt in range(5):
        candidate = username if attempt == 0 else f'{username[:24]}_{uuid.uuid4().hex[:5]}'
        try:
            return UserProfile.objects.create(
                uid=uid,
                email=email,
                display_name=display_name[:120],
                username=candidate,
                email_verified=email_verified,
            )
        except IntegrityError:
            continue
    return UserProfile.objects.get(uid=uid)


def get_client_ip(request) -> str:
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '') or '127.0.0.1'


def resolve_actor(request, require_auth: bool = False) -> Actor:
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    if auth_header.startswith('Bearer '):
        token = auth_header[7:].strip()
        if token:
            claims = _verify_firebase_token(token)
            profile = _upsert_user_profile(claims)
            return Actor(
                kind='user',
                actor_id=f'user:{profile.uid}',
                display_name=profile.display_name,
                email_verified=profile.email_verified,
                user=profile,
            )

    if require_auth:
        raise ApiException(
            'LOGIN_REQUIRED',
            'Authentication is required for this action.',
            status.HTTP_401_UNAUTHORIZED,
        )

    signer = Signer()
    raw_cookie = request.COOKIES.get(GUEST_COOKIE_NAME)
    guest_id: Optional[str] = None
    if raw_cookie:
        try:
            guest_id = signer.unsign(raw_cookie)
        except BadSignature:
            guest_id = None

    new_cookie: Optional[str] = None
    if not guest_id:
        guest_id = f'g_{uuid.uuid4().hex[:16]}'
        new_cookie = signer.sign(guest_id)

    return Actor(
        kind='guest',
        actor_id=f'guest:{guest_id}',
        display_name='Guest',
        email_verified=False,
        user=None,
        new_guest_cookie=new_cookie,
    )


def attach_guest_cookie(response: Response, actor: Actor) -> Response:
    if actor.new_guest_cookie:
        response.set_cookie(
            key=GUEST_COOKIE_NAME,
            value=actor.new_guest_cookie,
            max_age=60 * 60 * 24 * 7,
            httponly=True,
            samesite='None' if not settings.DEBUG else 'Lax',
            secure=not settings.DEBUG,
        )
    return response
