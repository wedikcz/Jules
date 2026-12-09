from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from .config import settings
from .models import DiskSnapshotMetadata


class EncryptedProfileEnvelope:
    """
    Encrypts/decrypts browser storageState & cookies per tenant.
    Uses cryptography AES-256-GCM in production and authenticated HMAC-CTR fallback
    only if cryptography is absent in a minimal test environment.
    """

    def __init__(self, master_key_b64: str = "") -> None:
        if master_key_b64:
            raw = base64.b64decode(master_key_b64)
            self._key = hashlib.sha256(raw).digest()
        else:
            self._key = hashlib.sha256(b"jules-manus-ephemeral-dev-kms-key").digest()

    def encrypt_profile(self, workspace_id: str, profile_payload: dict[str, Any]) -> dict[str, str]:
        plaintext = json.dumps(profile_payload, sort_keys=True).encode("utf-8")
        aad = workspace_id.encode("utf-8")
        nonce = os.urandom(12)

        try:
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM  # type: ignore

            cipher = AESGCM(self._key)
            ct = cipher.encrypt(nonce, plaintext, aad)
            alg = "AES-256-GCM"
        except ImportError:
            keystream = self._derive_stream(nonce, aad, len(plaintext))
            xor_bytes = bytes(a ^ b for a, b in zip(plaintext, keystream))
            tag = hmac.new(self._key, nonce + aad + xor_bytes, hashlib.sha256).digest()
            ct = xor_bytes + tag
            alg = "HMAC-SHA256-CTR-FALLBACK"

        return {
            "algorithm": alg,
            "kms_key_id": f"kms-tenant-{workspace_id}",
            "nonce_b64": base64.b64encode(nonce).decode("ascii"),
            "ciphertext_b64": base64.b64encode(ct).decode("ascii"),
        }

    def decrypt_profile(self, workspace_id: str, envelope: dict[str, str]) -> dict[str, Any]:
        nonce = base64.b64decode(envelope["nonce_b64"])
        ct = base64.b64decode(envelope["ciphertext_b64"])
        aad = workspace_id.encode("utf-8")

        if envelope.get("algorithm") == "AES-256-GCM":
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM  # type: ignore

            cipher = AESGCM(self._key)
            plaintext = cipher.decrypt(nonce, ct, aad)
        else:
            xor_bytes, tag = ct[:-32], ct[-32:]
            expected = hmac.new(self._key, nonce + aad + xor_bytes, hashlib.sha256).digest()
            if not hmac.compare_digest(tag, expected):
                raise ValueError("Browser profile authentication tag mismatch")
            keystream = self._derive_stream(nonce, aad, len(xor_bytes))
            plaintext = bytes(a ^ b for a, b in zip(xor_bytes, keystream))

        return json.loads(plaintext.decode("utf-8"))

    def _derive_stream(self, nonce: bytes, aad: bytes, length: int) -> bytes:
        out = bytearray()
        counter = 0
        while len(out) < length:
            block = hashlib.sha256(self._key + nonce + aad + counter.to_bytes(4, "big")).digest()
            out.extend(block)
            counter += 1
        return bytes(out[:length])


class PersistentSnapshotStore:
    """
    Manages persistent workspace disk snapshots (tar.zst) & encrypted browser profiles
    with S3 / Cloudflare R2 object storage and local cache fallback.
    """

    def __init__(
        self,
        local_dir: Optional[str] = None,
        bucket: Optional[str] = None,
        s3_endpoint: Optional[str] = None,
    ) -> None:
        self.root = Path(local_dir or settings.snapshot_local_cache_dir)
        self.root.mkdir(parents=True, exist_ok=True)
        self.bucket = bucket or settings.snapshot_bucket
        self.s3_endpoint = s3_endpoint or settings.snapshot_s3_endpoint
        self.envelope = EncryptedProfileEnvelope(settings.kms_master_key_b64)
        self._index: dict[str, DiskSnapshotMetadata] = {}

    def save_snapshot_bytes(
        self,
        *,
        sandbox_id: str,
        workspace_id: str,
        task_id: str,
        archive_bytes: bytes,
        browser_profile: Optional[dict[str, Any]] = None,
        parent_snapshot_id: Optional[str] = None,
    ) -> DiskSnapshotMetadata:
        snapshot_id = f"snap_{secrets.token_hex(6)}"
        checksum = hashlib.sha256(archive_bytes).hexdigest()
        object_key = f"{workspace_id}/{task_id}/{snapshot_id}.tar.zst"

        # Persist locally first so restore/verify is deterministic
        snap_dir = self.root / workspace_id / task_id
        snap_dir.mkdir(parents=True, exist_ok=True)
        archive_path = snap_dir / f"{snapshot_id}.tar.zst"
        archive_path.write_bytes(archive_bytes)

        profile_encrypted = False
        if browser_profile is not None:
            enc = self.envelope.encrypt_profile(workspace_id, browser_profile)
            (snap_dir / f"{snapshot_id}.profile.enc.json").write_text(
                json.dumps(enc, indent=2), encoding="utf-8"
            )
            profile_encrypted = True

        storage_uri = f"file://{archive_path}"
        if self.s3_endpoint:
            self._upload_to_s3(object_key, archive_bytes)
            storage_uri = f"s3://{self.bucket}/{object_key}"

        meta = DiskSnapshotMetadata(
            snapshot_id=snapshot_id,
            sandbox_id=sandbox_id,
            workspace_id=workspace_id,
            task_id=task_id,
            storage_uri=storage_uri,
            checksum_sha256=checksum,
            size_bytes=len(archive_bytes),
            browser_profile_encrypted=profile_encrypted,
            kms_key_id=f"kms-tenant-{workspace_id}",
            created_at=datetime.now(timezone.utc).isoformat(),
            parent_snapshot_id=parent_snapshot_id,
        )
        self._index[snapshot_id] = meta
        return meta

    def load_snapshot_bytes(self, snapshot_id: str) -> tuple[DiskSnapshotMetadata, bytes, Optional[dict[str, Any]]]:
        meta = self._index.get(snapshot_id)
        if not meta:
            raise KeyError(f"Snapshot {snapshot_id} not found")

        snap_dir = self.root / meta.workspace_id / meta.task_id
        archive_path = snap_dir / f"{snapshot_id}.tar.zst"
        archive_bytes = archive_path.read_bytes()

        actual_checksum = hashlib.sha256(archive_bytes).hexdigest()
        if actual_checksum != meta.checksum_sha256:
            raise ValueError(f"Checksum mismatch for snapshot {snapshot_id}")

        profile: Optional[dict[str, Any]] = None
        profile_path = snap_dir / f"{snapshot_id}.profile.enc.json"
        if profile_path.exists():
            enc = json.loads(profile_path.read_text(encoding="utf-8"))
            profile = self.envelope.decrypt_profile(meta.workspace_id, enc)

        return meta, archive_bytes, profile

    def get_metadata(self, snapshot_id: str) -> Optional[DiskSnapshotMetadata]:
        return self._index.get(snapshot_id)

    def _upload_to_s3(self, object_key: str, payload: bytes) -> None:
        import boto3  # type: ignore

        client = boto3.client("s3", endpoint_url=self.s3_endpoint or None)
        client.put_object(Bucket=self.bucket, Key=object_key, Body=payload)
