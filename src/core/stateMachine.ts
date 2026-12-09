import {
  ConcurrencyPolicy,
  PerformanceMode,
  RiskTrigger,
  TaskTriggerEvent,
  TaskTriggerEventSchema,
  TriggerSource,
  WorkflowState,
} from './contracts';

const ALLOWED_TRANSITIONS: Record<WorkflowState, WorkflowState[]> = {
  QUEUED: ['PLANNING', 'FAILED'],
  PLANNING: ['AWAITING_HITL', 'EXECUTING', 'FAILED'],
  AWAITING_HITL: ['EXECUTING', 'PLANNING', 'HIBERNATED', 'FAILED'],
  EXECUTING: ['WIDE_RESEARCH', 'VERIFYING', 'AWAITING_HITL', 'HIBERNATED', 'FAILED'],
  WIDE_RESEARCH: ['EXECUTING', 'VERIFYING', 'AWAITING_HITL', 'FAILED'],
  VERIFYING: ['COMPLETED', 'EXECUTING', 'AWAITING_HITL', 'FAILED'],
  HIBERNATED: ['EXECUTING', 'PLANNING', 'FAILED'],
  COMPLETED: ['EXECUTING'], // Can wake up on PR review comment or CI failure
  FAILED: ['PLANNING', 'EXECUTING'],
};

export function canTransitionState(from: WorkflowState, to: WorkflowState): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionWorkflowState(from: WorkflowState, to: WorkflowState): WorkflowState {
  if (!canTransitionState(from, to)) {
    throw new Error(`Invalid workflow transition: ${from} -> ${to}`);
  }
  return to;
}

export interface HitlEvaluationInput {
  prompt: string;
  branch?: string;
  usesMcpWrite?: boolean;
  plannedSubAgents?: number;
  estimatedCostUsd?: number;
}

export function evaluateHitlRequirement(input: HitlEvaluationInput): {
  hitlRequired: boolean;
  riskTriggers: RiskTrigger[];
} {
  const triggers: RiskTrigger[] = [];
  const lower = input.prompt.toLowerCase();

  if (
    input.branch === 'main' ||
    input.branch === 'production' ||
    /\b(deploy|production|release|drop table|migrate|schema)\b/i.test(lower)
  ) {
    triggers.push({
      id: 'risk-protected-branch-or-schema',
      reason: 'Touches protected branch, production release, or database schema migration',
      severity: 'high',
      requiresHitl: true,
    });
  }

  if (
    input.usesMcpWrite ||
    /\b(slack|email|send message|stripe|refund|invoice|payment|publish)\b/i.test(lower)
  ) {
    triggers.push({
      id: 'risk-external-write-or-payment',
      reason: 'External communication, payment action, or MCP WRITE capability detected',
      severity: 'critical',
      requiresHitl: true,
    });
  }

  if ((input.plannedSubAgents ?? 0) >= 8 || (input.estimatedCostUsd ?? 0) >= 5) {
    triggers.push({
      id: 'risk-high-fanout-cost',
      reason: 'High-cost parallel Wide Research fan-out requires budget confirmation',
      severity: 'medium',
      requiresHitl: true,
    });
  }

  return {
    hitlRequired: triggers.some((t) => t.requiresHitl),
    riskTriggers: triggers,
  };
}

export interface LoopBreakerResult {
  tripped: boolean;
  strikeCount: number;
  action: 'continue' | 'escalate_to_max' | 'require_hitl';
  reason?: string;
}

export class LoopBreakerTracker {
  private readonly signatureCounts = new Map<string, number>();
  private readonly maxStrikes: number;

  constructor(maxStrikes = 3) {
    this.maxStrikes = maxStrikes;
  }

  recordOutcome(signature: string, currentMode: PerformanceMode): LoopBreakerResult {
    const normalized = signature.trim().toLowerCase();
    const nextCount = (this.signatureCounts.get(normalized) ?? 0) + 1;
    this.signatureCounts.set(normalized, nextCount);

    if (nextCount < this.maxStrikes) {
      return {
        tripped: false,
        strikeCount: nextCount,
        action: 'continue',
      };
    }

    if (currentMode !== 'max') {
      return {
        tripped: true,
        strikeCount: nextCount,
        action: 'escalate_to_max',
        reason: `3-strike loop breaker triggered on "${signature}". Escalating model tier to Max and shifting strategy.`,
      };
    }

    return {
      tripped: true,
      strikeCount: nextCount,
      action: 'require_hitl',
      reason: `3-strike loop breaker triggered on "${signature}" even in Max mode. Halting loop for Human-in-the-Loop review.`,
    };
  }

  reset(signature?: string): void {
    if (signature) {
      this.signatureCounts.delete(signature.trim().toLowerCase());
    } else {
      this.signatureCounts.clear();
    }
  }
}

export interface RawTriggerPayload {
  source: TriggerSource;
  workspaceId?: string;
  actor?: string;
  repository?: string;
  branch?: string;
  externalRefId?: string;
  title?: string;
  prompt?: string;
  idempotencyKey?: string;
  performanceMode?: PerformanceMode;
  computeMode?: 'ephemeral' | 'persistent';
  concurrencyPolicy?: ConcurrencyPolicy;
  metadata?: Record<string, string | number | boolean>;
}

export class TriggerNormalizer {
  private readonly seenKeys = new Set<string>();

  constructor(initialKeys: string[] = []) {
    for (const key of initialKeys) {
      this.seenKeys.add(key);
    }
  }

  normalize(raw: RawTriggerPayload): {
    accepted: boolean;
    duplicate: boolean;
    event: TaskTriggerEvent;
  } {
    const key =
      raw.idempotencyKey?.trim() ||
      `${raw.source}:${raw.externalRefId ?? 'adhoc'}:${raw.title ?? raw.prompt ?? 'event'}`;

    const event = TaskTriggerEventSchema.parse({
      eventId: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey: key,
      source: raw.source,
      workspaceId: raw.workspaceId || 'ws_acme_prod',
      actor: raw.actor || 'automation-gateway',
      repository: raw.repository,
      branch: raw.branch,
      externalRefId: raw.externalRefId,
      title: raw.title || `Automated task from ${raw.source}`,
      prompt: raw.prompt || 'Inspect incoming trigger payload and execute remediation plan.',
      performanceMode: raw.performanceMode ?? 'standard',
      computeMode: raw.computeMode ?? (raw.source === 'cron_schedule' ? 'persistent' : 'ephemeral'),
      concurrencyPolicy: raw.concurrencyPolicy ?? 'QUEUE',
      receivedAt: new Date().toISOString(),
      metadata: raw.metadata ?? {},
    });

    if (this.seenKeys.has(key)) {
      return { accepted: false, duplicate: true, event };
    }

    this.seenKeys.add(key);
    return { accepted: true, duplicate: false, event };
  }
}
