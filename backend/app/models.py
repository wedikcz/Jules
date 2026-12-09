from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal, Optional

ComputeMode = Literal["ephemeral", "persistent"]
InputOwner = Literal["agent", "operator"]
StreamProtocol = Literal["webrtc", "novnc"]


@dataclass
class ProvisionSandboxRequest:
    task_id: str
    workspace_id: str
    compute_mode: ComputeMode = "persistent"
    template_id: Optional[str] = None
    restore_snapshot_id: Optional[str] = None
    start_xvfb_stream: bool = True
    resolution: str = "1440x900x24"
    egress_allowlist: tuple[str, ...] = ()


@dataclass
class XvfbStreamEndpoint:
    sandbox_id: str
    display: str
    resolution: str
    vnc_port: int
    novnc_ws_port: int
    novnc_ws_url: str
    webrtc_signaling_url: str
    stream_ticket: str
    input_owner: InputOwner


@dataclass
class SandboxRecord:
    sandbox_id: str
    task_id: str
    workspace_id: str
    compute_mode: ComputeMode
    template_id: str
    created_at: str
    input_owner: InputOwner = "agent"
    active_stream_protocol: StreamProtocol = "webrtc"
    xvfb: Optional[XvfbStreamEndpoint] = None
    last_snapshot_id: Optional[str] = None
    browser_url: str = "about:blank"
    egress_allowlist: tuple[str, ...] = ()


@dataclass
class DiskSnapshotMetadata:
    snapshot_id: str
    sandbox_id: str
    workspace_id: str
    task_id: str
    storage_uri: str
    checksum_sha256: str
    size_bytes: int
    browser_profile_encrypted: bool
    kms_key_id: str
    created_at: str
    parent_snapshot_id: Optional[str] = None


@dataclass
class ExecCommandResult:
    exit_code: int
    stdout_tail: str
    stderr_tail: str
    log_file_path: str
    duration_ms: int


@dataclass
class TakeControlResponse:
    sandbox_id: str
    input_owner: InputOwner
    takeover_active: bool
    preferred_protocol: StreamProtocol
    webrtc_signaling_url: str
    novnc_ws_url: str
    stream_ticket: str
    updated_at: str
    audit_note: str
    extra: dict[str, str] = field(default_factory=dict)
