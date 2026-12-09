from __future__ import annotations

import asyncio
from dataclasses import asdict
from typing import Any, Literal, Optional

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from .e2b_sandbox_manager import E2BMicroVmManager
from .models import ProvisionSandboxRequest

app = FastAPI(
    title="Jules x Manus 2.0 — E2B MicroVM & Live Cloud Computer Service",
    version="2.0.0",
)
manager = E2BMicroVmManager()


class ProvisionBody(BaseModel):
    task_id: str
    workspace_id: str
    compute_mode: Literal["ephemeral", "persistent"] = "persistent"
    template_id: Optional[str] = None
    restore_snapshot_id: Optional[str] = None
    start_xvfb_stream: bool = True
    resolution: str = "1440x900x24"
    egress_allowlist: list[str] = Field(default_factory=list)


class ExecBody(BaseModel):
    command: str
    actor: Literal["agent", "operator"] = "agent"
    tail_lines: int = 20


class TakeControlBody(BaseModel):
    active: bool
    preferred_protocol: Literal["webrtc", "novnc"] = "webrtc"


class NavigateBody(BaseModel):
    url: str
    actor: Literal["agent", "operator"] = "agent"


class WebRtcOfferBody(BaseModel):
    sdp: str
    type: str = "offer"


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "e2b-cloud-computer"}


@app.post("/sandboxes", status_code=201)
async def provision_sandbox(body: ProvisionBody) -> dict[str, Any]:
    record = await manager.provision_sandbox(
        ProvisionSandboxRequest(
            task_id=body.task_id,
            workspace_id=body.workspace_id,
            compute_mode=body.compute_mode,
            template_id=body.template_id,
            restore_snapshot_id=body.restore_snapshot_id,
            start_xvfb_stream=body.start_xvfb_stream,
            resolution=body.resolution,
            egress_allowlist=tuple(body.egress_allowlist),
        )
    )
    return asdict(record)


@app.post("/sandboxes/{sandbox_id}/exec")
async def exec_command(sandbox_id: str, body: ExecBody) -> dict[str, Any]:
    try:
        res = await manager.execute_codeact_command(
            sandbox_id=sandbox_id,
            command=body.command,
            actor=body.actor,
            tail_lines=body.tail_lines,
        )
        return asdict(res)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=423, detail=str(exc)) from exc


@app.post("/sandboxes/{sandbox_id}/browser/navigate")
async def navigate_browser(sandbox_id: str, body: NavigateBody) -> dict[str, Any]:
    try:
        rec = await manager.navigate_browser(
            sandbox_id=sandbox_id,
            target_url=body.url,
            actor=body.actor,
        )
        return asdict(rec)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.post("/sandboxes/{sandbox_id}/take-control")
async def take_control(sandbox_id: str, body: TakeControlBody) -> dict[str, Any]:
    try:
        res = await manager.toggle_take_control(
            sandbox_id=sandbox_id,
            active=body.active,
            preferred_protocol=body.preferred_protocol,
        )
        return asdict(res)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/sandboxes/{sandbox_id}/snapshots", status_code=201)
async def create_snapshot(sandbox_id: str) -> dict[str, Any]:
    try:
        snap = await manager.create_snapshot(sandbox_id=sandbox_id)
        return asdict(snap)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/sandboxes/{sandbox_id}/restore/{snapshot_id}")
async def restore_snapshot(sandbox_id: str, snapshot_id: str) -> dict[str, Any]:
    try:
        meta = await manager.restore_snapshot(sandbox_id, snapshot_id)
        return asdict(meta)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/sandboxes/{sandbox_id}/webrtc/offer")
async def webrtc_offer(sandbox_id: str, body: WebRtcOfferBody) -> dict[str, Any]:
    try:
        manager.get_sandbox(sandbox_id)
        handle = await manager.streams.negotiate_webrtc_offer(
            sandbox_id=sandbox_id,
            sdp_offer=body.sdp,
            sdp_type=body.type,
        )
        return asdict(handle)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.websocket("/ws/sandboxes/{sandbox_id}/novnc")
async def novnc_websocket_proxy(
    websocket: WebSocket,
    sandbox_id: str,
    ticket: str = Query(...),
) -> None:
    if not manager.streams.verify_ticket(sandbox_id, ticket):
        await websocket.close(code=4401)
        return

    await websocket.accept(subprotocol="binary")
    try:
        while True:
            payload = await websocket.receive_json()
            rec = manager.get_sandbox(sandbox_id)
            if rec.input_owner != "operator":
                await websocket.send_json({"error": "Take Control must be active to send input"})
                continue
            cmd = await manager.dispatch_operator_input(sandbox_id=sandbox_id, event=payload)
            await websocket.send_json({"ack": True, "dispatched": cmd})
            await asyncio.sleep(0)
    except WebSocketDisconnect:
        return


@app.delete("/sandboxes/{sandbox_id}")
async def terminate_sandbox(sandbox_id: str) -> dict[str, Any]:
    try:
        snap = await manager.hibernate_and_terminate(sandbox_id=sandbox_id)
        return {
            "terminated": True,
            "sandbox_id": sandbox_id,
            "snapshot": asdict(snap) if snap else None,
        }
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
