from __future__ import annotations

import ipaddress
from dataclasses import dataclass
from urllib.parse import urlparse


PRIVATE_AND_METADATA_NETS = (
    ipaddress.ip_network("169.254.0.0/16"),  # AWS/GCP/Cloud metadata + link-local
    ipaddress.ip_network("127.0.0.0/8"),     # Loopback
    ipaddress.ip_network("10.0.0.0/8"),      # RFC1918
    ipaddress.ip_network("172.16.0.0/12"),   # RFC1918
    ipaddress.ip_network("192.168.0.0/16"),  # RFC1918
    ipaddress.ip_network("::1/128"),         # IPv6 loopback
    ipaddress.ip_network("fe80::/10"),       # IPv6 link-local
    ipaddress.ip_network("fc00::/7"),        # IPv6 ULA
)


@dataclass(frozen=True)
class EgressVerdict:
    allowed: bool
    rule_matched: str
    reason: str
    normalized_host: str


def evaluate_egress_target(
    target_url: str,
    allowlist_domains: tuple[str, ...] = (),
) -> EgressVerdict:
    raw = target_url.strip()
    if not raw:
        return EgressVerdict(
            allowed=False,
            rule_matched="EMPTY_TARGET",
            reason="Egress target URL or host must not be empty.",
            normalized_host="",
        )

    parsed = urlparse(raw if "://" in raw else f"https://{raw}")
    host = (parsed.hostname or "").strip().lower()
    if not host:
        return EgressVerdict(
            allowed=False,
            rule_matched="INVALID_HOST",
            reason="Unable to resolve hostname from target URL.",
            normalized_host="",
        )

    if host in {"localhost", "metadata.google.internal", "metadata"}:
        return EgressVerdict(
            allowed=False,
            rule_matched="DENY_CONTROL_PLANE_HOST",
            reason=f"Blocked SSRF attempt to restricted host ({host}).",
            normalized_host=host,
        )

    try:
        ip_obj = ipaddress.ip_address(host)
        for net in PRIVATE_AND_METADATA_NETS:
            if ip_obj in net:
                return EgressVerdict(
                    allowed=False,
                    rule_matched="DENY_PRIVATE_OR_METADATA_CIDR",
                    reason=f"Blocked SSRF attempt to private/metadata CIDR {net} ({host}).",
                    normalized_host=host,
                )
    except ValueError:
        pass

    if allowlist_domains:
        matched = any(
            host == dom.lower() or host.endswith(f".{dom.lower()}")
            for dom in allowlist_domains
        )
        if not matched:
            return EgressVerdict(
                allowed=False,
                rule_matched="DENY_NOT_IN_ALLOWLIST",
                reason=f"Host {host} is not in workspace egress allowlist.",
                normalized_host=host,
            )
        return EgressVerdict(
            allowed=True,
            rule_matched=f"ALLOWLIST:{host}",
            reason=f"Permitted via workspace egress allowlist ({host}).",
            normalized_host=host,
        )

    return EgressVerdict(
        allowed=True,
        rule_matched="ALLOW_PUBLIC_NETWORK",
        reason=f"Public destination {host} passed SSRF inspection.",
        normalized_host=host,
    )
