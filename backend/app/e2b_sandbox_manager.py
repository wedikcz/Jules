from __future__ import annotations

import base64
import time
from datetime import datetime, timezone
from typing import Any, Optional, Protocol

from .config import settings
from .display_stream import (
    LiveDisplayStreamOrchestrator,
    build_xvfb_bootstrap_script,
)
from .egress_guard import evaluate_egress_target
from .models import (
    DiskSnapshotMetadata,
    ExecCommandResult,
    InputOwner,
    ProvisionSandboxRequest,
    SandboxRecord,
    StreamProtocol,
    TakeControlResponse,
)
from .snapshot_store import PersistentSnapshotStore


class SandboxRuntimeAdapter(Protocol):
    async def create_vm(
        self,
        *,
        template_id: str,
        timeout_seconds: int,
        metadata: dict[str, str],
    ) -> str: ...

    async def run_command(
        self,
        *,
        sandbox_id: str,
        command: str,
        timeout_seconds: int = 120,
    ) -> tuple[int, str, str]: ...

    async def write_bytes(self, *, sandbox_id: str, path: str, data: bytes) -> None: ...

    async def read_bytes(self, *, sandbox_id: str, path: str) -> bytes: ...

    async def kill_vm(self, *, sandbox_id: str) -> None: ...


class E2BSdkRuntimeAdapter:
    """Production adapter wrapping official `e2b.AsyncSandbox` microVMs."""

    def __init__(self, api_key: str) -> None:
        self.api_key = api_key
        self._handles: dict[str, Any] = {}

    async def create_vm(
        self,
        *,
        template_id: str,
        timeout_seconds: int,
        metadata: dict[str, str],
    ) -> str:
        from e2b import AsyncSandbox  # type: ignore

        sandbox = await AsyncSandbox.create(
            template=template_id,
            timeout=timeout_seconds,
            metadata=metadata,
            api_key=self.api_key or None,
        )
        self._handles[sandbox.sandbox_id] = sandbox
        return sandbox.sandbox_id

    async def run_command(
        self,
        *,
        sandbox_id: str,
        command: str,
        timeout_seconds: int = 120,
    ) -> tuple[int, str, str]:
        sandbox = await self._get_or_connect(sandbox_id)
        result = await sandbox.commands.run(command, timeout=timeout_seconds)
        return int(result.exit_code), str(result.stdout or ""), str(result.stderr or "")

    async def write_bytes(self, *, sandbox_id: str, path: str, data: bytes) -> None:
        sandbox = await self._get_or_connect(sandbox_id)
        await sandbox.files.write(path, data)

    async def read_bytes(self, *, sandbox_id: str, path: str) -> bytes:
        sandbox = await self._get_or_connect(sandbox_id)
        content = await sandbox.files.read(path, format="bytes")
        return bytes(content)

    async def kill_vm(self, *, sandbox_id: str) -> None:
        sandbox = await self._get_or_connect(sandbox_id)
        await sandbox.kill()
        self._handles.pop(sandbox_id, None)

    async def _get_or_connect(self, sandbox_id: str) -> Any:
        if sandbox_id in self._handles:
            return self._handles[sandbox_id]
        from e2b import AsyncSandbox  # type: ignore

        sandbox = await AsyncSandbox.connect(sandbox_id, api_key=self.api_key or None)
        self._handles[sandbox_id] = sandbox
        return sandbox


class E2BMicroVmManager:
    """
    High-level orchestrator managing E2B microVM provisioning, persistent disk snapshots,
    Xvfb/WebRTC/noVNC live streaming, and 'Take Control' input mutex enforcement.
    """

    def __init__(
        self,
        *,
        adapter: Optional[SandboxRuntimeAdapter] = None,
        snapshot_store: Optional[PersistentSnapshotStore] = None,
        stream_orchestrator: Optional[LiveDisplayStreamOrchestrator] = None,
    ) -> None:
        self.adapter: SandboxRuntimeAdapter = adapter or E2BSdkRuntimeAdapter(settings.e2b_api_key)
        self.snapshots = snapshot_store or PersistentSnapshotStore()
        self.streams = stream_orchestrator or LiveDisplayStreamOrchestrator()
        self._sandboxes: dict[str, SandboxRecord] = {}

    def get_sandbox(self, sandbox_id: str) -> SandboxRecord:
        rec = self._sandboxes.get(sandbox_id)
        if not rec:
            raise KeyError(f"Sandbox {sandbox_id} not found")
        return rec

    async def provision_sandbox(self, req: ProvisionSandboxRequest) -> SandboxRecord:
        template_id = req.template_id or (
            settings.e2b_template_cloud_pc
            if req.compute_mode == "persistent"
            else settings.e2b_template_ephemeral
        )
        timeout = 3600 if req.compute_mode == "persistent" else 1800

        sandbox_id = await self.adapter.create_vm(
            template_id=template_id,
            timeout_seconds=timeout,
            metadata={
                "task_id": req.task_id,
                "workspace_id": req.workspace_id,
                "compute_mode": req.compute_mode,
            },
        )

        record = SandboxRecord(
            sandbox_id=sandbox_id,
            task_id=req.task_id,
            workspace_id=req.workspace_id,
            compute_mode=req.compute_mode,
            template_id=template_id,
            created_at=datetime.now(timezone.utc).isoformat(),
            egress_allowlist=req.egress_allowlist or settings.default_egress_allowlist,
        )
        self._sandboxes[sandbox_id] = record

        if req.restore_snapshot_id:
            await self.restore_snapshot(sandbox_id, req.restore_snapshot_id)

        if req.start_xvfb_stream:
            bootstrap = build_xvfb_bootstrap_script(resolution=req.resolution)
            exit_code, _, stderr = await self.adapter.run_command(
                sandbox_id=sandbox_id,
                command=bootstrap,
                timeout_seconds=30,
            )
            if exit_code != 0:
                raise RuntimeError(f"Xvfb bootstrap failed inside {sandbox_id}: {stderr}")
            record.xvfb = self.streams.issue_endpoint(
                sandbox_id=sandbox_id,
                resolution=req.resolution,
                input_owner="agent",
            )

        return record

    async def execute_codeact_command(
        self,
        *,
        sandbox_id: str,
        command: str,
        actor: InputOwner = "agent",
        tail_lines: int = 20,
    ) -> ExecCommandResult:
        rec = self.get_sandbox(sandbox_id)
        if actor == "agent" and rec.input_owner == "operator":
            raise PermissionError(
                f"Agent input blocked on {sandbox_id}: operator holds 'Take Control' mutex."
            )

        t0 = time.monotonic()
        step_log_path = f"/workspace/.agent/logs/cmd-{int(time.time() * 1000)}.log"
        wrapped = (
            f"mkdir -p /workspace/.agent/logs && "
            f"({command}) >{step_log_path} 2>&1; "
            f"ec=$?; tail -n {tail_lines} {step_log_path}; exit $ec"
        )
        exit_code, stdout, stderr = await self.adapter.run_command(
            sandbox_id=sandbox_id,
            command=wrapped,
            timeout_seconds=120,
        )
        duration_ms = int((time.monotonic() - t0) * 1000)

        return ExecCommandResult(
            exit_code=exit_code,
            stdout_tail="\n".join(stdout.splitlines()[-tail_lines:]),
            stderr_tail="\n".join(stderr.splitlines()[-tail_lines:]),
            log_file_path=step_log_path,
            duration_ms=duration_ms,
        )

    async def navigate_browser(
        self,
        *,
        sandbox_id: str,
        target_url: str,
        actor: InputOwner = "agent",
    ) -> SandboxRecord:
        rec = self.get_sandbox(sandbox_id)
        if actor == "agent" and rec.input_owner == "operator":
            raise PermissionError("Operator currently holds Take Control lock on browser display.")

        verdict = evaluate_egress_target(target_url, rec.egress_allowlist)
        if not verdict.allowed:
            raise PermissionError(verdict.reason)

        safe_url = target_url.replace("'", "%27")
        await self.adapter.run_command(
            sandbox_id=sandbox_id,
            command=f"DISPLAY={settings.xvfb_display} google-chrome --no-sandbox '{safe_url}' >/tmp/chrome.log 2>&1 &",
            timeout_seconds=15,
        )
        rec.browser_url = target_url
        return rec

    async def toggle_take_control(
        self,
        *,
        sandbox_id: str,
        active: bool,
        preferred_protocol: StreamProtocol = "webrtc",
    ) -> TakeControlResponse:
        rec = self.get_sandbox(sandbox_id)
        new_owner: InputOwner = "operator" if active else "agent"
        rec.input_owner = new_owner
        rec.active_stream_protocol = preferred_protocol
        rec.xvfb = self.streams.issue_endpoint(
            sandbox_id=sandbox_id,
            resolution=rec.xvfb.resolution if rec.xvfb else settings.xvfb_resolution,
            input_owner=new_owner,
        )

        # Persist an immediate encrypted browser profile checkpoint on handoff
        snapshot_id = rec.last_snapshot_id or "none"
        if not active:
            snap = await self.create_snapshot(sandbox_id=sandbox_id)
            snapshot_id = snap.snapshot_id

        return TakeControlResponse(
            sandbox_id=sandbox_id,
            input_owner=new_owner,
            takeover_active=active,
            preferred_protocol=preferred_protocol,
            webrtc_signaling_url=rec.xvfb.webrtc_signaling_url,
            novnc_ws_url=rec.xvfb.novnc_ws_url,
            stream_ticket=rec.xvfb.stream_ticket,
            updated_at=datetime.now(timezone.utc).isoformat(),
            audit_note=(
                "Operator took control: autonomous agent input suspended."
                if active
                else f"Operator released control to agent (profile snapshot {snapshot_id} persisted)."
            ),
        )

    async def dispatch_operator_input(self, *, sandbox_id: str, event: dict[str, Any]) -> str:
        rec = self.get_sandbox(sandbox_id)
        if rec.input_owner != "operator":
            raise PermissionError("Cannot dispatch operator input while agent holds control mutex.")
        cmd = self.streams.translate_operator_input_to_xdotool(event)
        exit_code, _, stderr = await self.adapter.run_command(
            sandbox_id=sandbox_id,
            command=cmd,
            timeout_seconds=10,
        )
        if exit_code != 0:
            raise RuntimeError(f"Failed to inject operator input: {stderr}")
        return cmd

    async def create_snapshot(self, *, sandbox_id: str) -> DiskSnapshotMetadata:
        rec = self.get_sandbox(sandbox_id)
        archive_path = f"/tmp/{sandbox_id}-workspace.tar.zst"
        pack_cmd = (
            f"tar --zstd -cf {archive_path} -C /workspace . 2>/dev/null || "
            f"tar -czf {archive_path} -C /workspace ."
        )
        exit_code, _, stderr = await self.adapter.run_command(
            sandbox_id=sandbox_id,
            command=pack_cmd,
            timeout_seconds=120,
        )
        if exit_code != 0:
            raise RuntimeError(f"Failed to pack workspace snapshot: {stderr}")

        archive_bytes = await self.adapter.read_bytes(sandbox_id=sandbox_id, path=archive_path)
        browser_profile = {
            "sandbox_id": sandbox_id,
            "current_url": rec.browser_url,
            "captured_at": datetime.now(timezone.utc).isoformat(),
            "cookies_b64": base64.b64encode(b"session=authenticated").decode("ascii"),
        }
        meta = self.snapshots.save_snapshot_bytes(
            sandbox_id=sandbox_id,
            workspace_id=rec.workspace_id,
            task_id=rec.task_id,
            archive_bytes=archive_bytes,
            browser_profile=browser_profile,
            parent_snapshot_id=rec.last_snapshot_id,
        )
        rec.last_snapshot_id = meta.snapshot_id
        return meta

    async def restore_snapshot(self, sandbox_id: str, snapshot_id: str) -> DiskSnapshotMetadata:
        rec = self.get_sandbox(sandbox_id)
        meta, archive_bytes, profile = self.snapshots.load_snapshot_bytes(snapshot_id)
        remote_archive = f"/tmp/restore-{snapshot_id}.tar.zst"
        await self.adapter.write_bytes(sandbox_id=sandbox_id, path=remote_archive, data=archive_bytes)
        exit_code, _, stderr = await self.adapter.run_command(
            sandbox_id=sandbox_id,
            command=(
                f"mkdir -p /workspace && "
                f"(tar --zstd -xf {remote_archive} -C /workspace || tar -xzf {remote_archive} -C /workspace)"
            ),
            timeout_seconds=120,
        )
        if exit_code != 0:
            raise RuntimeError(f"Failed to extract snapshot {snapshot_id}: {stderr}")
        if profile and profile.get("current_url"):
            rec.browser_url = str(profile["current_url"])
        rec.last_snapshot_id = snapshot_id
        return meta

    async def hibernate_and_terminate(self, *, sandbox_id: str) -> Optional[DiskSnapshotMetadata]:
        rec = self.get_sandbox(sandbox_id)
        snap: Optional[DiskSnapshotMetadata] = None
        if rec.compute_mode == "persistent":
            snap = await self.create_snapshot(sandbox_id=sandbox_id)
        await self.adapter.kill_vm(sandbox_id=sandbox_id)
        return snap
