from __future__ import annotations

import os
from dataclasses import dataclass, field


@dataclass(frozen=True)
class SandboxServiceSettings:
    e2b_api_key: str = field(default_factory=lambda: os.getenv("E2B_API_KEY", ""))
    e2b_template_ephemeral: str = field(
        default_factory=lambda: os.getenv("E2B_TEMPLATE_EPHEMERAL", "jules-manus-codeact-v2")
    )
    e2b_template_cloud_pc: str = field(
        default_factory=lambda: os.getenv("E2B_TEMPLATE_CLOUD_PC", "jules-manus-cloud-pc-xvfb-v2")
    )
    snapshot_bucket: str = field(
        default_factory=lambda: os.getenv("SNAPSHOT_S3_BUCKET", "jules-manus-snapshots")
    )
    snapshot_s3_endpoint: str = field(
        default_factory=lambda: os.getenv("SNAPSHOT_S3_ENDPOINT", "")
    )
    snapshot_local_cache_dir: str = field(
        default_factory=lambda: os.getenv("SNAPSHOT_LOCAL_CACHE_DIR", "/tmp/jules-manus-snapshots")
    )
    kms_master_key_b64: str = field(default_factory=lambda: os.getenv("KMS_MASTER_KEY_B64", ""))
    xvfb_display: str = ":99"
    xvfb_resolution: str = "1440x900x24"
    vnc_port: int = 5900
    novnc_ws_port: int = 6080
    webrtc_stun_url: str = field(
        default_factory=lambda: os.getenv("WEBRTC_STUN_URL", "stun:stun.l.google.com:19302")
    )
    default_egress_allowlist: tuple[str, ...] = (
        "api.github.com",
        "github.com",
        "registry.npmjs.org",
        "pypi.org",
        "generativelanguage.googleapis.com",
        "api.stripe.com",
        "slack.com",
    )


settings = SandboxServiceSettings()
