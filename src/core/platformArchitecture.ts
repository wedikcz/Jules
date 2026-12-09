import { z } from 'zod';
import {
  AgentEnginePreset,
  ComputeMode,
  PerformanceMode,
  TaskTriggerEvent,
  TodoItem,
  WorkflowState,
} from './contracts';

// ============================================================================
// 1. Open-Source Coding Agent & Google AI Inspiration Profiles
// ============================================================================

export interface OpenSourceAgentProfile {
  id: AgentEnginePreset;
  name: string;
  inspiredBy: string;
  primaryPattern: string;
  defaultPerformanceMode: PerformanceMode;
  defaultComputeMode: ComputeMode;
  capabilities: string[];
}

export const OPEN_SOURCE_AGENT_PROFILES: OpenSourceAgentProfile[] = [
  {
    id: 'google_ship_all_in_one',
    name: 'All-in-One Google AI Ship',
    inspiredBy: 'Google AI (Jules + Antigravity) & Manus 2.0',
    primaryPattern: 'Event-driven Plan -> HITL Gate -> CodeAct -> Critic Ship PR',
    defaultPerformanceMode: 'standard',
    defaultComputeMode: 'persistent',
    capabilities: [
      'Cascade /workspace/.agent/plan.md & todo.md state persistence',
      'Gemini multimodal reasoning + tool grounding',
      'Independent Critic diff + headless browser audit before PR',
    ],
  },
  {
    id: 'openhands_codeact',
    name: 'CodeAct Sandbox Loop',
    inspiredBy: 'OpenHands (OpenDevin) CodeActAgent',
    primaryPattern: 'Unified Bash + Python IPython kernel inside Firecracker E2B',
    defaultPerformanceMode: 'standard',
    defaultComputeMode: 'ephemeral',
    capabilities: [
      'Sub-second E2B microVM execution with non-root isolation',
      'Log offloading with 20-line sliding tails for 100+ step runs',
      'Deterministic 3-strike error loop breaker',
    ],
  },
  {
    id: 'aider_repo_map',
    name: 'AST Repo-Map Architect',
    inspiredBy: 'Aider Tree-sitter RepoMap',
    primaryPattern: 'Symbol graph ranking + surgical unified search/replace diffs',
    defaultPerformanceMode: 'max',
    defaultComputeMode: 'ephemeral',
    capabilities: [
      'Tree-sitter AST symbol index across multi-package monorepos',
      'Minimal unified diffs with zero unrelated churn',
      'Automatic git commit + test-suite validation gate',
    ],
  },
  {
    id: 'cline_hitl_shell',
    name: 'Zero-Trust HITL Operator',
    inspiredBy: 'Cline / RooCode Approval Gate',
    primaryPattern: 'Explicit operator checkpoint for shell, DB schema & MCP writes',
    defaultPerformanceMode: 'max',
    defaultComputeMode: 'persistent',
    capabilities: [
      'Risk-classified approval gate (Approve / Edit Plan / Reject)',
      'MCP READ vs WRITE scope separation with audit trail',
      'Egress proxy denying RFC1918 & cloud metadata endpoints',
    ],
  },
  {
    id: 'swe_agent_repair',
    name: 'Issue-to-PR Autonomous Repair',
    inspiredBy: 'SWE-agent + ACI Linter Loop',
    primaryPattern: 'Reproduce failure -> isolate root cause -> patch -> regression test',
    defaultPerformanceMode: 'standard',
    defaultComputeMode: 'ephemeral',
    capabilities: [
      'Deterministic failing reproduction script before patching',
      'ACI syntax-checked file editor & AST diagnostics',
      'Wide Research parallel sub-agent blast-radius sweep',
    ],
  },
  {
    id: 'browser_media_studio',
    name: 'Cloud PC & Multimedia Studio',
    inspiredBy: 'Manus Cloud Computer + Goose MCP + Remotion',
    primaryPattern: 'Persistent Xvfb (:99) browser + WebRTC/noVNC Take Control + Media',
    defaultPerformanceMode: 'standard',
    defaultComputeMode: 'persistent',
    capabilities: [
      'Live Xvfb + WebRTC / noVNC stream with Take Control handoff',
      'Encrypted AES-256-GCM browser profile snapshots to S3/R2',
      'Programmatic Remotion video, WeasyPrint PDF & Marp slide artifacts',
    ],
  },
];

// ============================================================================
// 2. Infrastructure & Compute Plane Definitions (E2B, Xvfb, WebRTC/noVNC, R2)
// ============================================================================

export const MicroVmSpecSchema = z.object({
  provider: z.enum(['e2b_firecracker', 'fly_machines', 'gvisor_pod']),
  templateId: z.string().min(1),
  vcpu: z.number().int().min(1).max(32),
  memoryMb: z.number().int().min(512).max(65536),
  diskMb: z.number().int().min(2048).max(204800),
  nonRootUid: z.literal(1000),
  hardTimeoutSeconds: z.number().int().min(60).max(86400),
  idleHibernationSeconds: z.number().int().min(60).max(7200),
  egressPolicy: z.object({
    mode: z.enum(['allowlist', 'deny_private_cidrs']),
    allowlistDomains: z.array(z.string()),
    blockedCidrs: z.array(z.string()),
  }),
});
export type MicroVmSpec = z.infer<typeof MicroVmSpecSchema>;

export const XvfbStreamConfigSchema = z.object({
  display: z.string().default(':99'),
  resolution: z.string().default('1440x900x24'),
  vncPort: z.number().int().default(5900),
  noVncWsPort: z.number().int().default(6080),
  webrtcSignalingPath: z.string(),
  fps: z.number().int().min(10).max(60).default(30),
  inputMutexOwner: z.enum(['agent', 'operator']).default('agent'),
});
export type XvfbStreamConfig = z.infer<typeof XvfbStreamConfigSchema>;

export const PersistentDiskSnapshotSchema = z.object({
  snapshotId: z.string().min(1),
  sandboxId: z.string().min(1),
  workspaceId: z.string().min(1),
  taskId: z.string().min(1),
  storageUri: z.string().min(1),
  parentSnapshotId: z.string().optional(),
  compression: z.enum(['zstd', 'gzip']).default('zstd'),
  checksumSha256: z.string().length(64),
  sizeBytes: z.number().int().nonnegative(),
  browserProfileEncrypted: z.boolean(),
  kmsKeyId: z.string().min(1),
  createdAt: z.string(),
});
export type PersistentDiskSnapshot = z.infer<typeof PersistentDiskSnapshotSchema>;

export const DEFAULT_EPHEMERAL_VM_SPEC: MicroVmSpec = {
  provider: 'e2b_firecracker',
  templateId: 'jules-manus-codeact-v2',
  vcpu: 4,
  memoryMb: 4096,
  diskMb: 20480,
  nonRootUid: 1000,
  hardTimeoutSeconds: 3600,
  idleHibernationSeconds: 300,
  egressPolicy: {
    mode: 'allowlist',
    allowlistDomains: [
      'api.github.com',
      'registry.npmjs.org',
      'pypi.org',
      'generativelanguage.googleapis.com',
    ],
    blockedCidrs: ['169.254.169.254/32', '127.0.0.0/8', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'],
  },
};

export const DEFAULT_PERSISTENT_CLOUD_PC_SPEC: MicroVmSpec = {
  provider: 'e2b_firecracker',
  templateId: 'jules-manus-cloud-pc-xvfb-v2',
  vcpu: 8,
  memoryMb: 8192,
  diskMb: 51200,
  nonRootUid: 1000,
  hardTimeoutSeconds: 86400,
  idleHibernationSeconds: 900,
  egressPolicy: {
    mode: 'allowlist',
    allowlistDomains: [
      'api.github.com',
      'github.com',
      'registry.npmjs.org',
      'pypi.org',
      'api.stripe.com',
      'slack.com',
    ],
    blockedCidrs: ['169.254.169.254/32', '127.0.0.0/8', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'],
  },
};

// ============================================================================
// 3. Error Classification, Retry Policies & Compensation Saga Contracts
// ============================================================================

export type PlatformErrorClass =
  | 'transient_network'
  | 'rate_limit'
  | 'loop_breaker_tripped'
  | 'sandbox_oom'
  | 'egress_blocked'
  | 'hitl_timeout'
  | 'hitl_rejected'
  | 'budget_exhausted';

export interface ActivityRetryPolicy {
  initialIntervalMs: number;
  backoffCoefficient: number;
  maxIntervalMs: number;
  maximumAttempts: number;
  nonRetryableErrorClasses: PlatformErrorClass[];
}

export const ACTIVITY_RETRY_POLICIES: Record<
  'compute' | 'llm' | 'codeact' | 'snapshot' | 'external_publish',
  ActivityRetryPolicy
> = {
  compute: {
    initialIntervalMs: 1000,
    backoffCoefficient: 2,
    maxIntervalMs: 15000,
    maximumAttempts: 4,
    nonRetryableErrorClasses: ['budget_exhausted', 'egress_blocked'],
  },
  llm: {
    initialIntervalMs: 1500,
    backoffCoefficient: 2,
    maxIntervalMs: 30000,
    maximumAttempts: 5,
    nonRetryableErrorClasses: ['budget_exhausted'],
  },
  codeact: {
    initialIntervalMs: 500,
    backoffCoefficient: 1.5,
    maxIntervalMs: 5000,
    maximumAttempts: 3,
    nonRetryableErrorClasses: ['egress_blocked', 'sandbox_oom'],
  },
  snapshot: {
    initialIntervalMs: 2000,
    backoffCoefficient: 2,
    maxIntervalMs: 20000,
    maximumAttempts: 4,
    nonRetryableErrorClasses: [],
  },
  external_publish: {
    initialIntervalMs: 2000,
    backoffCoefficient: 2,
    maxIntervalMs: 30000,
    maximumAttempts: 3,
    nonRetryableErrorClasses: ['hitl_rejected', 'egress_blocked'],
  },
};

export interface CompensationSagaContext {
  taskId: string;
  workspaceId: string;
  sandboxId?: string;
  reservedCreditsUsd: number;
  lastSnapshotId?: string;
  reason: string;
}

export interface CompensationStepResult {
  action: 'snapshot_persisted' | 'sandbox_terminated' | 'credits_released' | 'audit_logged';
  ok: boolean;
  detail: string;
}

export interface PlatformInfrastructureActivities {
  acquireE2BMicroVm(input: {
    taskId: string;
    workspaceId: string;
    computeMode: ComputeMode;
    spec: MicroVmSpec;
    restoreSnapshotId?: string;
    startXvfbStream: boolean;
  }): Promise<{
    sandboxId: string;
    bootMs: number;
    xvfbStream?: XvfbStreamConfig;
  }>;

  hydrateWorkspaceAndRepoMap(input: {
    taskId: string;
    sandboxId: string;
    repository?: string;
    branch?: string;
  }): Promise<{
    filesIndexed: number;
    repoMapSummary: string;
  }>;

  runPlanningAgent(input: {
    taskId: string;
    trigger: TaskTriggerEvent;
    mode: PerformanceMode;
    repoMapSummary: string;
    kvPrefixHash: string;
  }): Promise<{
    planMarkdown: string;
    todoItems: TodoItem[];
    estimatedCostUsd: number;
    promptTokens: number;
    completionTokens: number;
    cachedTokens: number;
  }>;

  executeCodeActStep(input: {
    taskId: string;
    sandboxId: string;
    todoId: string;
    todoTitle: string;
    mode: PerformanceMode;
    attempt: number;
    operatorGuidance?: string;
  }): Promise<{
    ok: boolean;
    errorClass?: PlatformErrorClass;
    errorSignature?: string;
    logFilePath: string;
    logTail: string;
    costUsd: number;
  }>;

  runWideResearchWorkers(input: {
    taskId: string;
    sandboxId: string;
    workerCount: number;
    mode: PerformanceMode;
    scopes: string[];
  }): Promise<{
    findingsSummary: string;
    costUsd: number;
  }>;

  setTakeControlInputOwner(input: {
    taskId: string;
    sandboxId: string;
    owner: 'agent' | 'operator';
  }): Promise<{
    owner: 'agent' | 'operator';
    streamProtocol: 'webrtc' | 'novnc';
    signalingUrl: string;
  }>;

  runCriticAndVerifier(input: {
    taskId: string;
    sandboxId: string;
    mode: PerformanceMode;
  }): Promise<{
    passed: boolean;
    summary: string;
    checksRun: number;
    checksPassed: number;
    prUrl?: string;
  }>;

  persistSnapshotAndHibernate(input: {
    taskId: string;
    workspaceId: string;
    sandboxId: string;
    parentSnapshotId?: string;
  }): Promise<PersistentDiskSnapshot>;

  releaseCreditsAndTerminateVm(input: {
    taskId: string;
    workspaceId: string;
    sandboxId?: string;
    unusedReservedUsd: number;
    finalState: WorkflowState;
    reason: string;
  }): Promise<{ releasedUsd: number; terminated: boolean }>;
}

/**
 * Deterministic Saga compensation handler invoked when a long-running workflow
 * encounters a fatal error, budget exhaustion, HITL rejection, or operator cancellation.
 */
export async function executeCompensationSaga(
  ctx: CompensationSagaContext,
  activities: Pick<
    PlatformInfrastructureActivities,
    'persistSnapshotAndHibernate' | 'releaseCreditsAndTerminateVm'
  >
): Promise<CompensationStepResult[]> {
  const results: CompensationStepResult[] = [];

  if (ctx.sandboxId) {
    try {
      const snap = await activities.persistSnapshotAndHibernate({
        taskId: ctx.taskId,
        workspaceId: ctx.workspaceId,
        sandboxId: ctx.sandboxId,
        parentSnapshotId: ctx.lastSnapshotId,
      });
      results.push({
        action: 'snapshot_persisted',
        ok: true,
        detail: `Persisted recovery snapshot ${snap.snapshotId} (${snap.sizeBytes} bytes)`,
      });
    } catch (err) {
      results.push({
        action: 'snapshot_persisted',
        ok: false,
        detail: err instanceof Error ? err.message : 'Snapshot persistence failed during saga',
      });
    }
  }

  const cleanup = await activities.releaseCreditsAndTerminateVm({
    taskId: ctx.taskId,
    workspaceId: ctx.workspaceId,
    sandboxId: ctx.sandboxId,
    unusedReservedUsd: ctx.reservedCreditsUsd,
    finalState: 'FAILED',
    reason: ctx.reason,
  });

  results.push({
    action: 'credits_released',
    ok: true,
    detail: `Released $${cleanup.releasedUsd.toFixed(4)} unused credit reservation`,
  });
  results.push({
    action: 'sandbox_terminated',
    ok: cleanup.terminated,
    detail: cleanup.terminated
      ? `Terminated sandbox ${ctx.sandboxId ?? 'none'}`
      : 'No active sandbox required termination',
  });
  results.push({
    action: 'audit_logged',
    ok: true,
    detail: `Compensation saga completed for task ${ctx.taskId}: ${ctx.reason}`,
  });

  return results;
}

export const PLATFORM_ARCHITECTURE_BLUEPRINT_TS = `// Complete Temporal + E2B MicroVM + Saga Error Recovery Topology
import {
  DEFAULT_EPHEMERAL_VM_SPEC,
  DEFAULT_PERSISTENT_CLOUD_PC_SPEC,
  ACTIVITY_RETRY_POLICIES,
  executeCompensationSaga,
  type PlatformInfrastructureActivities,
} from './platformArchitecture';

export const INFRASTRUCTURE_DEPLOYMENT_CONTRACT = {
  controlPlane: {
    orchestrator: 'Temporal.io (Cluster >= 1.24, PostgreSQL 16 visibility store)',
    apiGateway: 'FastAPI + Express Control Plane (SSE + WebSocket noVNC + WebRTC SDP)',
    cacheAndStream: 'Redis 7 Streams (task:<id>:events + 24h webhook idempotency)',
    database: 'PostgreSQL 16 with Row-Level Security (workspace_id isolation)',
  },
  computePlane: {
    ephemeralSpec: DEFAULT_EPHEMERAL_VM_SPEC,
    persistentCloudPcSpec: DEFAULT_PERSISTENT_CLOUD_PC_SPEC,
    liveGuiDisplay: 'Xvfb :99 (1440x900x24) -> Fluxbox -> x11vnc/websockify + aiortc WebRTC',
    snapshotStore: 'Cloudflare R2 / S3 zstd incremental tarballs + AES-256-GCM KMS cookies',
  },
  reliability: {
    retryPolicies: ACTIVITY_RETRY_POLICIES,
    loopBreakerMaxStrikes: 3,
    compensationSaga: executeCompensationSaga.name,
  },
} as const;

export type PlatformActivitiesContract = PlatformInfrastructureActivities;`;
