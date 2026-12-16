import base64
import hashlib
import hmac
import os
import secrets
import struct
from typing import BinaryIO, Iterator

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from django.conf import settings

FRAME_SIZE = 1024 * 1024  # 1 MiB frames
NONCE_SIZE = 12
CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'  # Unambiguous characters


def _get_master_key_bytes() -> bytes:
    raw = (settings.STAGING_MASTER_KEY or '').strip()
    if len(raw) == 64:
        try:
            return bytes.fromhex(raw)
        except ValueError:
            pass
    if raw:
        return hashlib.sha256(raw.encode('utf-8')).digest()
    return hashlib.sha256(settings.SECRET_KEY.encode('utf-8')).digest()


def _get_pepper_bytes() -> bytes:
    raw = (settings.CODE_PEPPER or settings.SECRET_KEY).encode('utf-8')
    return raw


def _get_ip_key_bytes() -> bytes:
    raw = (settings.IP_ENCRYPTION_KEY or '').strip()
    if len(raw.encode('utf-8')) == 32:
        return raw.encode('utf-8')
    if len(raw) == 64:
        try:
            return bytes.fromhex(raw)
        except ValueError:
            pass
    return hashlib.sha256((raw or settings.SECRET_KEY).encode('utf-8')).digest()


def derive_item_key(transfer_id: str, item_id: str) -> bytes:
    """Derive a per-item 256-bit key using HKDF-SHA256 from STAGING_MASTER_KEY."""
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=transfer_id.encode('utf-8'),
        info=f'dropcode-staging:{transfer_id}:{item_id}'.encode('utf-8'),
    )
    return hkdf.derive(_get_master_key_bytes())


def encrypt_stream_to_file(
    source_stream: BinaryIO,
    dest_path: str,
    transfer_id: str,
    item_id: str,
) -> int:
    """Encrypt a binary stream in 1 MiB AES-256-GCM frames and write to dest_path.

    Returns total plaintext byte count written.
    """
    key = derive_item_key(transfer_id, item_id)
    aesgcm = AESGCM(key)
    total_bytes = 0
    frame_index = 0

    with open(dest_path, 'wb') as out_f:
        while True:
            chunk = source_stream.read(FRAME_SIZE)
            if not chunk:
                break
            total_bytes += len(chunk)
            nonce = os.urandom(NONCE_SIZE)
            aad = f'{transfer_id}:{item_id}:{frame_index}'.encode('utf-8')
            ciphertext = aesgcm.encrypt(nonce, chunk, aad)
            out_f.write(struct.pack('>I', len(ciphertext)))
            out_f.write(nonce)
            out_f.write(ciphertext)
            frame_index += 1

    return total_bytes


def decrypt_file_frames(
    source_path: str,
    transfer_id: str,
    item_id: str,
) -> Iterator[bytes]:
    """Yield decrypted plaintext frames from an encrypted staging file."""
    key = derive_item_key(transfer_id, item_id)
    aesgcm = AESGCM(key)
    frame_index = 0

    with open(source_path, 'rb') as in_f:
        while True:
            header = in_f.read(4)
            if not header:
                break
            if len(header) < 4:
                raise ValueError('Corrupted encrypted staging frame header')
            (ct_len,) = struct.unpack('>I', header)
            nonce = in_f.read(NONCE_SIZE)
            if len(nonce) != NONCE_SIZE:
                raise ValueError('Corrupted encrypted staging frame nonce')
            ciphertext = in_f.read(ct_len)
            if len(ciphertext) != ct_len:
                raise ValueError('Truncated encrypted staging frame payload')
            aad = f'{transfer_id}:{item_id}:{frame_index}'.encode('utf-8')
            plaintext = aesgcm.decrypt(nonce, ciphertext, aad)
            frame_index += 1
            yield plaintext


def generate_share_code(length: int = 8) -> str:
    """Generate a cryptographically random 8-character transfer code."""
    return ''.join(secrets.choice(CODE_ALPHABET) for _ in range(length))


def normalize_code(code: str) -> str:
    return ''.join(ch for ch in code.upper() if ch.isalnum())


def hash_code(code: str) -> str:
    normalized = normalize_code(code)
    return hmac.new(
        _get_pepper_bytes(),
        normalized.encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()


def generate_download_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hmac.new(
        _get_pepper_bytes(),
        token.encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()


def encrypt_ip(ip_address: str) -> str:
    if not ip_address:
        return ''
    aesgcm = AESGCM(_get_ip_key_bytes())
    nonce = os.urandom(NONCE_SIZE)
    ct = aesgcm.encrypt(nonce, ip_address.encode('utf-8'), b'dropcode-ip-v1')
    return base64.urlsafe_b64encode(nonce + ct).decode('ascii')


def decrypt_ip(encrypted: str) -> str:
    if not encrypted:
        return ''
    raw = base64.urlsafe_b64decode(encrypted.encode('ascii'))
    nonce, ct = raw[:NONCE_SIZE], raw[NONCE_SIZE:]
    aesgcm = AESGCM(_get_ip_key_bytes())
    return aesgcm.decrypt(nonce, ct, b'dropcode-ip-v1').decode('utf-8')
