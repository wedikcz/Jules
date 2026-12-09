import { McpServerConfig } from './contracts';

export interface EgressCheckResult {
  allowed: boolean;
  targetHost: string;
  ruleMatched: string;
  reason: string;
}

const BLOCKED_HOSTS_EXACT = new Set([
  '169.254.169.254', // AWS/GCP/Azure IMDS metadata endpoint
  'metadata.google.internal',
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
]);

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT / internal mesh
  return false;
}

export function evaluateEgressRequest(
  rawUrlOrHost: string,
  allowlist: string[] = ['api.github.com', 'registry.npmjs.org', 'pypi.org', 'fal.run', 'api.linear.app']
): EgressCheckResult {
  let targetHost = rawUrlOrHost.trim().toLowerCase();
  try {
    if (targetHost.includes('://')) {
      targetHost = new URL(targetHost).hostname.toLowerCase();
    } else {
      targetHost = targetHost.split('/')[0].split(':')[0];
    }
  } catch {
    return {
      allowed: false,
      targetHost: rawUrlOrHost,
      ruleMatched: 'MALFORMED_TARGET',
      reason: 'Blocked invalid or malformed egress target URL.',
    };
  }

  if (!targetHost) {
    return {
      allowed: false,
      targetHost,
      ruleMatched: 'EMPTY_TARGET',
      reason: 'Blocked empty hostname.',
    };
  }

  if (BLOCKED_HOSTS_EXACT.has(targetHost) || targetHost.endsWith('.internal') || targetHost.endsWith('.local')) {
    return {
      allowed: false,
      targetHost,
      ruleMatched: 'DENY_METADATA_AND_CONTROL_PLANE',
      reason: `Blocked SSRF attempt to restricted control-plane or metadata host (${targetHost}).`,
    };
  }

  if (isPrivateIpv4(targetHost)) {
    return {
      allowed: false,
      targetHost,
      ruleMatched: 'DENY_RFC1918_PRIVATE_CIDR',
      reason: `Blocked egress to private internal network IP (${targetHost}).`,
    };
  }

  const matched = allowlist.find(
    (allowedHost) => targetHost === allowedHost || targetHost.endsWith(`.${allowedHost}`)
  );

  if (matched) {
    return {
      allowed: true,
      targetHost,
      ruleMatched: `ALLOWLIST:${matched}`,
      reason: `Permitted via workspace egress allowlist (${matched}).`,
    };
  }

  return {
    allowed: false,
    targetHost,
    ruleMatched: 'DEFAULT_EGRESS_DENY',
    reason: `Host "${targetHost}" is not on the workspace egress allowlist.`,
  };
}

export function checkMcpPermission(
  server: McpServerConfig,
  operation: 'READ' | 'WRITE'
): {
  permitted: boolean;
  requiresHitl: boolean;
  reason: string;
} {
  if (!server.connected) {
    return {
      permitted: false,
      requiresHitl: false,
      reason: `MCP server "${server.name}" is disconnected.`,
    };
  }

  if (operation === 'READ') {
    return server.readEnabled
      ? { permitted: true, requiresHitl: false, reason: 'Read scope granted.' }
      : { permitted: false, requiresHitl: false, reason: `Read scope disabled on ${server.name}.` };
  }

  if (!server.writeEnabled) {
    return {
      permitted: false,
      requiresHitl: false,
      reason: `Write scope is disabled for ${server.name}. Enable WRITE scope in MCP Hub first.`,
    };
  }

  return {
    permitted: true,
    requiresHitl: server.writeRequiresHitl,
    reason: server.writeRequiresHitl
      ? `Write operation on ${server.name} requires Human-in-the-Loop approval.`
      : `Write operation on ${server.name} permitted without HITL pause.`,
  };
}
