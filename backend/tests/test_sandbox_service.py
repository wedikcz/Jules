from __future__ import annotations

import asyncio
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.display_stream import LiveDisplayStreamOrchestrator, build_xvfb_bootstrap_script
from app.e2b_sandbox_manager import E2BMicroVmManager
from app.egress_guard import evaluate_egress_target
from app.models import ProvisionSandboxRequest
from app.snapshot_store import PersistentSnapshotStore


class InMemorySandboxAdapter:
    def __init__(self) -> None:
        self.vms: dict[str, dict[str, bytes]] = {}
        self.commands: list[tuple[str, str]] = []
        self.killed: list[str] = []

    async def create_vm(
        self,
        *,
        template_id: str,
        timeout_seconds: int,
        metadata: dict[str, str],
    ) -> str:
        vm_id = f"e2b-{len(self.vms) + 1}-{template_id[:6]}"
        self.vms[vm_id] = {}
        return vm_id

    async def run_command(
        self,
        *,
        sandbox_id: str,
        command: str,
        timeout_seconds: int = 120,
    ) -> tuple[int, str, str]:
        self.commands.append((sandbox_id, command))
        if "tar" in command and "-cf" in command:
            archive_path = f"/tmp/{sandbox_id}-workspace.tar.zst"
            self.vms[sandbox_id][archive_path] = b"FAKE_ZSTD_WORKSPACE_ARCHIVE_PAYLOAD"
            return 0, "packed", ""
        return 0, "XVFB_READY\nstep completed ok", ""

    async def write_bytes(self, *, sandbox_id: str, path: str, data: bytes) -> None:
        self.vms[sandbox_id][path] = data

    async def read_bytes(self, *, sandbox_id: str, path: str) -> bytes:
        return self.vms[sandbox_id][path]

    async def kill_vm(self, *, sandbox_id: str) -> None:
        self.killed.append(sandbox_id)


class TestE2BSandboxAndStreaming(unittest.TestCase):
    def test_egress_guard_blocks_ssrf_and_allows_allowlist(self) -> None:
        blocked = evaluate_egress_target("http://169.254.169.254/latest/meta-data/", ("api.github.com",))
        self.assertFalse(blocked.allowed)
        self.assertEqual(blocked.rule_matched, "DENY_PRIVATE_OR_METADATA_CIDR")

        allowed = evaluate_egress_target("https://api.github.com/repos/org/app", ("api.github.com",))
        self.assertTrue(allowed.allowed)

    def test_xvfb_bootstrap_includes_display_x11vnc_and_websockify(self) -> None:
        script = build_xvfb_bootstrap_script(display=":99", resolution="1440x900x24")
        self.assertIn("Xvfb :99 -screen 0 1440x900x24", script)
        self.assertIn("x11vnc -display :99 -rfbport 5900", script)
        self.assertIn("websockify --web=/usr/share/novnc 6080 127.0.0.1:5900", script)

    def test_full_e2b_take_control_webrtc_and_snapshot_restore_cycle(self) -> None:
        async def scenario() -> None:
            with tempfile.TemporaryDirectory() as tmp:
                adapter = InMemorySandboxAdapter()
                store = PersistentSnapshotStore(local_dir=tmp)
                streams = LiveDisplayStreamOrchestrator("https://api.studio.test")
                mgr = E2BMicroVmManager(adapter=adapter, snapshot_store=store, stream_orchestrator=streams)

                rec = await mgr.provision_sandbox(
                    ProvisionSandboxRequest(
                        task_id="task-101",
                        workspace_id="ws-acme",
                        compute_mode="persistent",
                        start_xvfb_stream=True,
                    )
                )
                self.assertIsNotNone(rec.xvfb)
                self.assertEqual(rec.input_owner, "agent")

                # Operator clicks Take Control -> agent execution must be blocked
                handoff = await mgr.toggle_take_control(
                    sandbox_id=rec.sandbox_id,
                    active=True,
                    preferred_protocol="webrtc",
                )
                self.assertTrue(handoff.takeover_active)
                self.assertEqual(handoff.input_owner, "operator")

                with self.assertRaises(PermissionError):
                    await mgr.execute_codeact_command(
                        sandbox_id=rec.sandbox_id,
                        command="npm test",
                        actor="agent",
                    )

                # Operator dispatches click over Take Control stream
                xdotool_cmd = await mgr.dispatch_operator_input(
                    sandbox_id=rec.sandbox_id,
                    event={"type": "click", "x": 420, "y": 310, "button": 1},
                )
                self.assertIn("xdotool mousemove --sync 420 310 click 1", xdotool_cmd)

                # WebRTC signaling returns SDP answer
                rtc = await mgr.streams.negotiate_webrtc_offer(
                    sandbox_id=rec.sandbox_id,
                    sdp_offer="v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\n",
                )
                self.assertIn("m=video", rtc.sdp_answer)

                # Releasing control persists encrypted browser profile snapshot
                release = await mgr.toggle_take_control(sandbox_id=rec.sandbox_id, active=False)
                self.assertEqual(release.input_owner, "agent")
                snap_id = mgr.get_sandbox(rec.sandbox_id).last_snapshot_id
                self.assertIsNotNone(snap_id)

                # Boot second microVM from persisted snapshot
                rec2 = await mgr.provision_sandbox(
                    ProvisionSandboxRequest(
                        task_id="task-101",
                        workspace_id="ws-acme",
                        compute_mode="persistent",
                        restore_snapshot_id=snap_id,
                    )
                )
                self.assertEqual(rec2.last_snapshot_id, snap_id)

                # Hibernate & terminate cleans up VM and saves final snapshot
                final_snap = await mgr.hibernate_and_terminate(sandbox_id=rec2.sandbox_id)
                self.assertIsNotNone(final_snap)
                self.assertIn(rec2.sandbox_id, adapter.killed)

        asyncio.run(scenario())


if __name__ == "__main__":
    unittest.main()
