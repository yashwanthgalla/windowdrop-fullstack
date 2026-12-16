import shutil
from pathlib import Path
from typing import BinaryIO, Iterator

from django.conf import settings

from .crypto import decrypt_file_frames, encrypt_stream_to_file


def _staging_root() -> Path:
    root = Path(settings.STAGING_DIR)
    root.mkdir(parents=True, exist_ok=True)
    return root


def get_item_staging_path(transfer_id: str, item_id: str) -> Path:
    transfer_dir = _staging_root() / str(transfer_id)
    transfer_dir.mkdir(parents=True, exist_ok=True)
    return transfer_dir / f'{item_id}.enc'


def stage_encrypted_item(
    transfer_id: str,
    item_id: str,
    stream: BinaryIO,
) -> int:
    dest = get_item_staging_path(transfer_id, item_id)
    return encrypt_stream_to_file(stream, str(dest), str(transfer_id), str(item_id))


def stream_decrypted_item(transfer_id: str, item_id: str) -> Iterator[bytes]:
    src = get_item_staging_path(transfer_id, item_id)
    if not src.exists():
        raise FileNotFoundError(f'Staged item {item_id} missing')
    return decrypt_file_frames(str(src), str(transfer_id), str(item_id))


def item_exists(transfer_id: str, item_id: str) -> bool:
    src = _staging_root() / str(transfer_id) / f'{item_id}.enc'
    return src.exists()


def purge_transfer_staging(transfer_id: str) -> None:
    """Immediately delete all encrypted staging files for a transfer."""
    transfer_dir = _staging_root() / str(transfer_id)
    if transfer_dir.exists():
        shutil.rmtree(transfer_dir, ignore_errors=True)
