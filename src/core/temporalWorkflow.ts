import {
  PerformanceMode,
  PlanDocument,
  TaskTriggerEvent,
  WorkflowState,
} from './contracts';
import {
  evaluateHitlRequirement,
  LoopBreakerTracker,
  transitionWorkflowState,
} from './stateMachine';
import { escalatePerformanceMode } from './modelRouter';
import {
  CompensationStepResult,
  executeCompensationSaga,
} from './platformArchitecture';

export interface HitlSignalPayload {
  decision: 'approved' | 'edited' | 'rejected';
  updatedPlanMarkdown?: string;
  comment?: string;
  actor: string;
}

export interface TakeControlSignalPayload {
  owner: 'agent' | 'operator';
  actor: string;
}

export interface UserChatSignalPayload {
  messageId: string;
  content: string;
  actor: string;
}

export interface TemporalWorkflowStateSnapshot {
  taskId: string;
  state: WorkflowState;
  performanceMode: PerformanceMode;
  sandboxId?: string;
  snapshotId?: string;
  inputOwner: 'agent' | 'operator';
  plan: PlanDocument | null;
  hitlReceived: HitlSignalPayload | null;
  operatorGuidanceQueue: string[];
  stepsCompleted: number;
  loopStrikes: number;
  compensationLog: CompensationStepResult[];
  prUrl?: string;
  error?: string;
}

export interface WorkflowActivities {
  provisionComputeSandbox(input: {
    taskId: string;
    computeMode: 'ephemeral' | 'persistent';
  }): Promise<{ vmId: string; bootMs: number }>;

  runPlanningAgent(input: {
    taskId: string;
    trigger: TaskTriggerEvent;
    mode: PerformanceMode;
  }): Promise<{
    planMarkdown: string;
    todoItems: PlanDocument['todoItems'];
    estimatedCostUsd: number;
  }>;

  executeCodeActStep(input: {
    taskId: string;
    todoId: string;
    todoTitle: string;
    mode: PerformanceMode;
    attempt: number;
    operatorGuidance?: string;
  }): Promise<{
    ok: boolean;
    errorSignature?: string;
    logTail: string;
    costUsd: number;
  }>;

  runWideResearchFanOut(input: {
    taskId: string;
    workerCount: number;
    mode: PerformanceMode;
  }): Promise<{ findingsSummary: string; costUsd: number }>;

  runCriticVerifier(input: {
    taskId: string;
    mode: PerformanceMode;
  }): Promise<{ passed: boolean; summary: string; prUrl?: string }>;

  hibernateSandbox(input: { taskId: string; vmId: string }): Promise<{ snapshotId: string }>;

  releaseCreditsAndCleanup?(input: {
    taskId: string;
    workspaceId: string;
    sandboxId?: string;
    unusedReservedUsd: number;
    reason: string;
  }): Promise<{ releasedUsd: number; terminated: boolean }>;
}

export interface TemporalSignalChannel {
  waitForHitlDecision(timeoutMs: number): Promise<HitlSignalPayload | null>;
  waitForOperatorRelease?(timeoutMs: number): Promise<TakeControlSignalPayload | null>;
  consumePendingChatGuidance?(): string[];
  isTakeControlActive?(): boolean;
}

/**
 * Primary Temporal Workflow (deterministic orchestrator) handling:
 * 1. Canonical TaskTriggerEvent ingestion & E2B microVM / Cloud PC provisioning
 * 2. Planning Agent AST inspection & plan.md / todo.md generation
 * 3. Risk-aware Human-in-the-Loop (HITL) pause via Temporal Signal + R2 hibernation timeout
 * 4. Long-running CodeAct execution loop with Take Control pause/resume, live chat steering,
 *    and 3-strike Loop Breaker escalation (Lite/Standard -> Max)
 * 5. Wide Research parallel sub-agent fan-out, Critic verification & Saga compensation on failure
 */
export async function executeAutonomousTaskWorkflow(params: {
  taskId: string;
  trigger: TaskTriggerEvent;
  activities: WorkflowActivities;
  signals: TemporalSignalChannel;
  hitlTimeoutMs?: number;
  budgetCapUsd?: number;
  onStateChange?: (snapshot: TemporalWorkflowStateSnapshot) => void;
}): Promise<TemporalWorkflowStateSnapshot> {
  const {
    taskId,
    trigger,
    activities,
    signals,
    hitlTimeoutMs = 86_400_000,
    budgetCapUsd = 25,
    onStateChange,
  } = params;

  const snapshot: TemporalWorkflowStateSnapshot = {
    taskId,
    state: 'QUEUED',
    performanceMode: trigger.performanceMode,
    inputOwner: 'agent',
    plan: null,
    hitlReceived: null,
    operatorGuidanceQueue: [],
    stepsCompleted: 0,
    loopStrikes: 0,
    compensationLog: [],
  };

  let spentUsd = 0;
  const emit = () => onStateChange?.(structuredClone(snapshot));
  const loopBreaker = new LoopBreakerTracker(3);

  const runSagaCleanup = async (reason: string) => {
    snapshot.compensationLog = await executeCompensationSaga(
      {
        taskId,
        workspaceId: trigger.workspaceId,
        sandboxId: snapshot.sandboxId,
        reservedCreditsUsd: Math.max(0, Number((budgetCapUsd - spentUsd).toFixed(6))),
        lastSnapshotId: snapshot.snapshotId,
        reason,
      },
      {
        persistSnapshotAndHibernate: async ({ sandboxId }) => {
          const hib = await activities.hibernateSandbox({ taskId, vmId: sandboxId });
          snapshot.snapshotId = hib.snapshotId;
          return {
            snapshotId: hib.snapshotId,
            sandboxId,
            workspaceId: trigger.workspaceId,
            taskId,
            storageUri: `r2://snapshots/${trigger.workspaceId}/${taskId}/${hib.snapshotId}.tar.zst`,
            compression: 'zstd',
            checksumSha256: '0'.repeat(64),
            sizeBytes: 0,
            browserProfileEncrypted: true,
            kmsKeyId: 'kms-tenant-default',
            createdAt: new Date().toISOString(),
          };
        },
        releaseCreditsAndTerminateVm: async (input) => {
          if (activities.releaseCreditsAndCleanup) {
            return activities.releaseCreditsAndCleanup(input);
          }
          return { releasedUsd: input.unusedReservedUsd, terminated: Boolean(input.sandboxId) };
        },
      }
    );
  };

  try {
    // 1. Provision isolated Ephemeral Sandbox (<1s) or Persistent Cloud PC
    const sandbox = await activities.provisionComputeSandbox({
      taskId,
      computeMode: trigger.computeMode,
    });
    snapshot.sandboxId = sandbox.vmId;
    snapshot.stepsCompleted += 1;

    // 2. Planning Agent (Architect)
    snapshot.state = transitionWorkflowState(snapshot.state, 'PLANNING');
    emit();

    const planResult = await activities.runPlanningAgent({
      taskId,
      trigger,
      mode: snapshot.performanceMode,
    });
    spentUsd += Math.min(planResult.estimatedCostUsd, 0.5);

    const hitlEval = evaluateHitlRequirement({
      prompt: trigger.prompt,
      branch: trigger.branch,
      usesMcpWrite: /\b(slack|email|issue|pr|comment|notion)\b/i.test(trigger.prompt),
      estimatedCostUsd: planResult.estimatedCostUsd,
    });

    snapshot.plan = {
      planMarkdown: planResult.planMarkdown,
      todoItems: planResult.todoItems,
      riskTriggers: hitlEval.riskTriggers,
      estimatedCostUsd: planResult.estimatedCostUsd,
      hitlRequired: hitlEval.hitlRequired,
      hitlDecision: hitlEval.hitlRequired ? 'pending' : 'approved',
    };
    snapshot.stepsCompleted += 1;

    // 3. Human-in-the-Loop (HITL) Durable Pause
    if (hitlEval.hitlRequired) {
      snapshot.state = transitionWorkflowState(snapshot.state, 'AWAITING_HITL');
      emit();

      const decision = await signals.waitForHitlDecision(hitlTimeoutMs);
      if (!decision) {
        const hib = await activities.hibernateSandbox({ taskId, vmId: sandbox.vmId });
        snapshot.snapshotId = hib.snapshotId;
        snapshot.state = transitionWorkflowState(snapshot.state, 'HIBERNATED');
        emit();
        return snapshot;
      }

      snapshot.hitlReceived = decision;
      snapshot.plan.hitlDecision = decision.decision;
      snapshot.plan.hitlComment = decision.comment;

      if (decision.decision === 'edited' && decision.updatedPlanMarkdown) {
        snapshot.plan.planMarkdown = decision.updatedPlanMarkdown;
      }

      if (decision.decision === 'rejected') {
        snapshot.state = transitionWorkflowState(snapshot.state, 'FAILED');
        snapshot.error = decision.comment || 'Plan rejected at HITL checkpoint';
        await runSagaCleanup(snapshot.error);
        emit();
        return snapshot;
      }
    }

    // 4. CodeAct Execution Loop with Take-Control Handoff & 3-Strike Loop Breaker
    snapshot.state = transitionWorkflowState(snapshot.state, 'EXECUTING');
    emit();

    for (const todo of snapshot.plan.todoItems) {
      // Respect live operator Take Control lock on Cloud Computer before driving step
      if (signals.isTakeControlActive?.()) {
        snapshot.inputOwner = 'operator';
        emit();
        await signals.waitForOperatorRelease?.(1_800_000);
        snapshot.inputOwner = 'agent';
        emit();
      }

      const pendingChat = signals.consumePendingChatGuidance?.() ?? [];
      if (pendingChat.length > 0) {
        snapshot.operatorGuidanceQueue.push(...pendingChat);
      }

      if (todo.ownerRole === 'sub_agent') {
        snapshot.state = transitionWorkflowState(snapshot.state, 'WIDE_RESEARCH');
        emit();
        const wr = await activities.runWideResearchFanOut({
          taskId,
          workerCount: 8,
          mode: snapshot.performanceMode,
        });
        spentUsd += wr.costUsd;
        snapshot.stepsCompleted += 1;
        snapshot.state = transitionWorkflowState(snapshot.state, 'EXECUTING');
        emit();
        continue;
      }

      if (todo.ownerRole === 'critic') {
        continue;
      }

      let resolved = false;
      let attempt = 1;
      while (!resolved) {
        const latestGuidance = snapshot.operatorGuidanceQueue.at(-1);
        const execRes = await activities.executeCodeActStep({
          taskId,
          todoId: todo.id,
          todoTitle: todo.title,
          mode: snapshot.performanceMode,
          attempt,
          operatorGuidance: latestGuidance,
        });
        spentUsd += execRes.costUsd;
        snapshot.stepsCompleted += 1;

        if (execRes.ok) {
          todo.status = 'done';
          resolved = true;
          break;
        }

        const sig = execRes.errorSignature || 'CODEACT_UNKNOWN_FAILURE';
        const breaker = loopBreaker.recordOutcome(sig, snapshot.performanceMode);
        snapshot.loopStrikes = breaker.strikeCount;

        if (breaker.action === 'escalate_to_max') {
          snapshot.performanceMode = escalatePerformanceMode(snapshot.performanceMode);
          attempt += 1;
          emit();
        } else if (breaker.action === 'require_hitl') {
          snapshot.state = transitionWorkflowState(snapshot.state, 'AWAITING_HITL');
          snapshot.error = breaker.reason;
          emit();
          const recoveryDecision = await signals.waitForHitlDecision(hitlTimeoutMs);
          if (!recoveryDecision || recoveryDecision.decision === 'rejected') {
            snapshot.state = transitionWorkflowState(snapshot.state, 'FAILED');
            snapshot.error = recoveryDecision?.comment || breaker.reason || 'HITL recovery aborted';
            await runSagaCleanup(snapshot.error);
            emit();
            return snapshot;
          }
          if (recoveryDecision.comment) {
            snapshot.operatorGuidanceQueue.push(recoveryDecision.comment);
          }
          loopBreaker.reset(sig);
          snapshot.state = transitionWorkflowState(snapshot.state, 'EXECUTING');
          attempt += 1;
          emit();
        } else {
          attempt += 1;
        }
      }
    }

    // 5. Independent Critic & Verifier Pass
    snapshot.state = transitionWorkflowState(snapshot.state, 'VERIFYING');
    emit();

    const critic = await activities.runCriticVerifier({
      taskId,
      mode: snapshot.performanceMode,
    });
    snapshot.stepsCompleted += 1;

    if (!critic.passed) {
      snapshot.state = transitionWorkflowState(snapshot.state, 'FAILED');
      snapshot.error = critic.summary;
      await runSagaCleanup(critic.summary);
      emit();
      return snapshot;
    }

    snapshot.prUrl = critic.prUrl;
    snapshot.state = transitionWorkflowState(snapshot.state, 'COMPLETED');
    emit();
    return snapshot;
  } catch (err) {
    snapshot.state = 'FAILED';
    snapshot.error = err instanceof Error ? err.message : 'Temporal workflow failure';
    await runSagaCleanup(snapshot.error);
    emit();
    return snapshot;
  }
}

export const TEMPORAL_WORKER_BLUEPRINT = `// Temporal.io Production Worker Entry (@temporalio/workflow)
import { proxyActivities, defineSignal, defineQuery, setHandler, condition } from '@temporalio/workflow';
import type {
  WorkflowActivities,
  HitlSignalPayload,
  TakeControlSignalPayload,
  UserChatSignalPayload,
  TemporalWorkflowStateSnapshot,
} from './temporalWorkflow';

export const hitlDecisionSignal = defineSignal<[HitlSignalPayload]>('hitlDecision');
export const takeControlSignal = defineSignal<[TakeControlSignalPayload]>('takeControl');
export const userChatFollowUpSignal = defineSignal<[UserChatSignalPayload]>('userChatFollowUp');
export const taskStateQuery = defineQuery<TemporalWorkflowStateSnapshot>('taskState');

const activities = proxyActivities<WorkflowActivities>({
  startToCloseTimeout: '15 minutes',
  heartbeatTimeout: '60 seconds',
  retry: { initialInterval: '2s', backoffCoefficient: 2, maximumAttempts: 4 },
});

export async function primaryAgentTaskWorkflow(taskId: string, trigger: TaskTriggerEvent) {
  let latestDecision: HitlSignalPayload | null = null;
  let takeControlActive = false;
  const chatGuidanceQueue: string[] = [];
  let currentSnapshot: TemporalWorkflowStateSnapshot;

  setHandler(hitlDecisionSignal, (payload) => { latestDecision = payload; });
  setHandler(takeControlSignal, (payload) => { takeControlActive = payload.owner === 'operator'; });
  setHandler(userChatFollowUpSignal, (payload) => { chatGuidanceQueue.push(payload.content); });
  setHandler(taskStateQuery, () => currentSnapshot);

  return await executeAutonomousTaskWorkflow({
    taskId,
    trigger,
    activities,
    signals: {
      async waitForHitlDecision(timeoutMs: number) {
        latestDecision = null;
        const signaled = await condition(() => latestDecision !== null, timeoutMs);
        return signaled ? latestDecision : null;
      },
      async waitForOperatorRelease(timeoutMs: number) {
        const released = await condition(() => !takeControlActive, timeoutMs);
        return released ? { owner: 'agent', actor: 'operator' } : null;
      },
      consumePendingChatGuidance: () => chatGuidanceQueue.splice(0, chatGuidanceQueue.length),
      isTakeControlActive: () => takeControlActive,
    },
    onStateChange: (snap) => { currentSnapshot = snap; },
  });
}`;
