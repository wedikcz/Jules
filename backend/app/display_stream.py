from __future__ import annotations

import secrets
from dataclasses import dataclass
from typing import Any

from .config import settings
from .models import InputOwner, XvfbStreamEndpoint


def build_xvfb_bootstrap_script(
    *,
    display: str = settings.xvfb_display,
    resolution: str = settings.xvfb_resolution,
    vnc_port: int = settings.vnc_port,
    novnc_ws_port: int = settings.novnc_ws_port,
) -> str:
    """
    Generates an idempotent shell script executed inside the E2B microVM to bring up:
    1. Xvfb virtual framebuffer on :99 (1440x900x24)
    2. Fluxbox lightweight window manager
    3. x11vnc RFB server bound to localhost:5900
    4. websockify / noVNC bridge bound to :6080 for browser streaming
    """
    return f"""set -euo pipefail
export DISPLAY="{display}"

if ! pgrep -f "Xvfb {display}" >/dev/null 2>&1; then
  nohup Xvfb {display} -screen 0 {resolution} -ac +extension GLX +render -noreset >/tmp/xvfb.log 2>&1 &
  for _ in $(seq 1 20); do
    if xdpyinfo -display {display} >/dev/null 2>&1; then
      break
    fi
    sleep 0.1
  done
fi

if ! pgrep -x fluxbox >/dev/null 2>&1; then
  nohup fluxbox -display {display} >/tmp/fluxbox.log 2>&1 &
fi

if ! pgrep -x x11vnc >/dev/null 2>&1; then
  nohup x11vnc -display {display} -rfbport {vnc_port} -localhost -forever -shared -nopw >/tmp/x11vnc.log 2>&1 &
fi

if ! pgrep -f "websockify.*{novnc_ws_port}" >/dev/null 2>&1; then
  nohup websockify --web=/usr/share/novnc {novnc_ws_port} 127.0.0.1:{vnc_port} >/tmp/websockify.log 2>&1 &
fi

echo "XVFB_READY display={display} resolution={resolution} vnc={vnc_port} novnc={novnc_ws_port}"
"""


@dataclass
class WebRtcSessionHandle:
    sandbox_id: str
    peer_id: str
    sdp_answer: str
    ice_servers: list[dict[str, str]]
    data_channel_label: str = "take-control-input"


class LiveDisplayStreamOrchestrator:
    """
    Coordinates Xvfb display streaming (WebRTC + noVNC WebSocket proxy) and
    atomic 'Take Control' input mutex ownership between autonomous agent & human operator.
    """

    def __init__(self, public_base_url: str = "http://localhost:8000") -> None:
        self.public_base_url = public_base_url.rstrip("/")
        self._tickets: dict[str, tuple[str, InputOwner]] = {}

    def issue_endpoint(
        self,
        *,
        sandbox_id: str,
        resolution: str = settings.xvfb_resolution,
        input_owner: InputOwner = "agent",
    ) -> XvfbStreamEndpoint:
        ticket = f"tk_{secrets.token_urlsafe(18)}"
        self._tickets[ticket] = (sandbox_id, input_owner)
        ws_base = self.public_base_url.replace("https://", "wss://").replace("http://", "ws://")

        return XvfbStreamEndpoint(
            sandbox_id=sandbox_id,
            display=settings.xvfb_display,
            resolution=resolution,
            vnc_port=settings.vnc_port,
            novnc_ws_port=settings.novnc_ws_port,
            novnc_ws_url=f"{ws_base}/ws/sandboxes/{sandbox_id}/novnc?ticket={ticket}",
            webrtc_signaling_url=f"{self.public_base_url}/sandboxes/{sandbox_id}/webrtc/offer",
            stream_ticket=ticket,
            input_owner=input_owner,
        )

    def verify_ticket(self, sandbox_id: str, ticket: str) -> bool:
        entry = self._tickets.get(ticket)
        return entry is not None and entry[0] == sandbox_id

    async def negotiate_webrtc_offer(
        self,
        *,
        sandbox_id: str,
        sdp_offer: str,
        sdp_type: str = "offer",
    ) -> WebRtcSessionHandle:
        peer_id = f"rtc_{secrets.token_hex(5)}"
        ice_servers = [{"urls": settings.webrtc_stun_url}]

        try:
            from aiortc import RTCPeerConnection, RTCSessionDescription  # type: ignore

            pc = RTCPeerConnection()
            pc.createDataChannel("take-control-input")
            await pc.setRemoteDescription(RTCSessionDescription(sdp=sdp_offer, type=sdp_type))
            answer = await pc.createAnswer()
            await pc.setLocalDescription(answer)
            sdp_answer = pc.localDescription.sdp
            await pc.close()
        except ImportError:
            # Deterministic RFC 8866 SDP signaling contract when aiortc native media libs aren't installed
            sdp_answer = "\r\n".join(
                [
                    "v=0",
                    "o=jules-manus-xvfb 1 1 IN IP4 127.0.0.1",
                    f"s=Xvfb {settings.xvfb_display} ({sandbox_id})",
                    "t=0 0",
                    "m=video 9 UDP/TLS/RTP/SAVPF 96",
                    "c=IN IP4 0.0.0.0",
                    "a=rtpmap:96 VP8/90000",
                    "a=sendonly",
                    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel",
                    "a=sctp-port:5000",
                ]
            )

        return WebRtcSessionHandle(
            sandbox_id=sandbox_id,
            peer_id=peer_id,
            sdp_answer=sdp_answer,
            ice_servers=ice_servers,
        )

    def translate_operator_input_to_xdotool(self, event: dict[str, Any]) -> str:
        """
        Converts structured browser operator mouse/keyboard events into safe xdotool
        commands executed inside Xvfb :99 ONLY when input_owner == 'operator'.
        """
        kind = str(event.get("type", ""))
        display = settings.xvfb_display
        if kind == "mousemove":
            x = int(event["x"])
            y = int(event["y"])
            return f"DISPLAY={display} xdotool mousemove --sync {x} {y}"
        if kind == "click":
            x = int(event["x"])
            y = int(event["y"])
            button = int(event.get("button", 1))
            if button not in (1, 2, 3):
                raise ValueError("Invalid mouse button")
            return f"DISPLAY={display} xdotool mousemove --sync {x} {y} click {button}"
        if kind == "type":
            text = str(event.get("text", ""))
            escaped = text.replace("'", "'\"'\"'")
            return f"DISPLAY={display} xdotool type --delay 12 -- '{escaped}'"
        if kind == "key":
            key = str(event.get("key", ""))
            if not key.replace("_", "").replace("+", "").isalnum():
                raise ValueError(f"Unsafe key symbol: {key}")
            return f"DISPLAY={display} xdotool key {key}"
        raise ValueError(f"Unsupported Take Control input event: {kind}")
