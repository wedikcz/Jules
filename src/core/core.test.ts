import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionState,
  evaluateHitlRequirement,
  LoopBreakerTracker,
  transitionWorkflowState,
  TriggerNormalizer,
} from './stateMachine';
import {
  buildKvCacheFriendlyPrompt,
  buildProgressiveSkillIndex,
  loadSkillOnDemand,
  offloadVerboseLog,
} from './contextEngine';
import { escalatePerformanceMode, estimateStepTokenCostUsd, routeModel } from './modelRouter';
import { computeVmChargeUsd, DualBillingLedger } from './billingLedger';
import { checkMcpPermission, evaluateEgressRequest } from './securityPolicy';

test('workflow state machine enforces valid transitions and rejects invalid jumps', () => {
  assert.equal(canTransitionState('PLANNING', 'AWAITING_HITL'), true);
  assert.equal(transitionWorkflowState('AWAITING_HITL', 'EXECUTING'), 'EXECUTING');
  assert.equal(canTransitionState('QUEUED', 'COMPLETED'), false);
  assert.throws(() => transitionWorkflowState('QUEUED', 'COMPLETED'), /Invalid workflow transition/);
});

test('HITL gate triggers on protected branches, schema changes, or external writes', () => {
  const safe = evaluateHitlRequirement({
    prompt: 'Add unit tests for date formatting utility',
    branch: 'feature/date-tests',
  });
  assert.equal(safe.hitlRequired, false);

  const risky = evaluateHitlRequirement({
    prompt: 'Migrate Postgres billing schema and notify Slack channel',
    branch: 'main',
    usesMcpWrite: true,
  });
  assert.equal(risky.hitlRequired, true);
  assert.ok(risky.riskTriggers.length >= 2);
});

test('3-strike loop breaker escalates from standard to max and then pauses for HITL', () => {
  const tracker = new LoopBreakerTracker(3);
  const sig = 'ERR_MODULE_NOT_FOUND: @acme/sdk';

  const s1 = tracker.recordOutcome(sig, 'standard');
  assert.equal(s1.tripped, false);
  assert.equal(s1.action, 'continue');

  const s2 = tracker.recordOutcome(sig, 'standard');
  assert.equal(s2.tripped, false);

  const s3 = tracker.recordOutcome(sig, 'standard');
  assert.equal(s3.tripped, true);
  assert.equal(s3.action, 'escalate_to_max');

  const trackerMax = new LoopBreakerTracker(3);
  trackerMax.recordOutcome(sig, 'max');
  trackerMax.recordOutcome(sig, 'max');
  const sMax3 = trackerMax.recordOutcome(sig, 'max');
  assert.equal(sMax3.tripped, true);
  assert.equal(sMax3.action, 'require_hitl');
});

test('trigger normalizer deduplicates identical idempotency keys', () => {
  const normalizer = new TriggerNormalizer();
  const first = normalizer.normalize({
    source: 'github_actions_failure',
    externalRefId: 'run-9912',
    repository: 'acme/core-api',
    branch: 'fix/webhook-retry',
    title: 'CI failure in checkout tests',
    prompt: 'Fix flaky stripe webhook signature test',
  });
  assert.equal(first.accepted, true);
  assert.equal(first.duplicate, false);

  const dup = normalizer.normalize({
    source: 'github_actions_failure',
    externalRefId: 'run-9912',
    repository: 'acme/core-api',
    branch: 'fix/webhook-retry',
    title: 'CI failure in checkout tests',
    prompt: 'Fix flaky stripe webhook signature test',
  });
  assert.equal(dup.accepted, false);
  assert.equal(dup.duplicate, true);
});

test('context engine offloads verbose logs and preserves byte-stable static prefix hash', () => {
  const raw = Array.from({ length: 80 }, (_, i) => `line ${i + 1}: npm install ok`).join('\n') +
    '\nERROR: ECONNREFUSED 127.0.0.1:5432';
  const offloaded = offloadVerboseLog('step_42', raw, 10);
  assert.equal(offloaded.logFilePath, '/workspace/.agent/logs/step_42.log');
  assert.equal(offloaded.totalLines, 81);
  assert.match(offloaded.errorSummary ?? '', /ECONNREFUSED/);
  assert.ok(offloaded.savedTokensEstimate > 0);

  const skillIndex = buildProgressiveSkillIndex();
  const skill = loadSkillOnDemand('remotion-video-studio');
  assert.ok(skill !== null);

  const p1 = buildKvCacheFriendlyPrompt({
    skillIndex,
    activeSkills: [],
    recentTail: 'ok',
    userObjective: 'Task A',
  });
  const p2 = buildKvCacheFriendlyPrompt({
    skillIndex,
    activeSkills: [skill!.fullInstructions],
    recentTail: 'err',
    userObjective: 'Task B',
  });
  assert.equal(p1.staticPrefixHash, p2.staticPrefixHash);
});

test('model router escalates modes and computes cached vs uncached token costs', () => {
  assert.equal(escalatePerformanceMode('lite'), 'standard');
  assert.equal(escalatePerformanceMode('standard'), 'max');

  const maxCritic = routeModel('max', 'critic');
  const cost = estimateStepTokenCostUsd(maxCritic, {
    promptTokens: 20_000,
    cachedTokens: 15_000,
    completionTokens: 2_000,
  });
  // Uncached: 5k * 5/1M = 0.025, Cached: 15k * 1.25/1M = 0.01875, Output: 2k * 20/1M = 0.04 => 0.08375
  assert.equal(cost, 0.08375);
});

test('dual billing ledger tracks atomic reservations, LLM tokens, and VM compute', () => {
  const ledger = new DualBillingLedger(10);
  assert.equal(ledger.reserveCredits(15), false);
  assert.equal(ledger.reserveCredits(2), true);

  const vmCost = computeVmChargeUsd('persistent', 100);
  assert.equal(vmCost, 0.042);

  ledger.recordEntry({
    id: 'b_1',
    taskId: 't_1',
    timestamp: new Date().toISOString(),
    chargeType: 'vm_persistent',
    modelOrResource: 'cloud-pc-node-1',
    promptTokens: 0,
    completionTokens: 0,
    cachedTokens: 0,
    computeSeconds: 100,
    amountUsd: vmCost,
  });

  const summary = ledger.getSummary('t_1');
  assert.equal(summary.vmUsd, 0.042);
  assert.equal(summary.totalUsd, 0.042);
  assert.equal(summary.availableCreditsUsd, 9.958);
});

test('security policy blocks SSRF metadata IPs and enforces MCP write HITL gate', () => {
  const imds = evaluateEgressRequest('http://169.254.169.254/latest/meta-data/');
  assert.equal(imds.allowed, false);
  assert.equal(imds.ruleMatched, 'DENY_METADATA_AND_CONTROL_PLANE');

  const rfc1918 = evaluateEgressRequest('http://10.24.0.5:8080/internal');
  assert.equal(rfc1918.allowed, false);
  assert.equal(rfc1918.ruleMatched, 'DENY_RFC1918_PRIVATE_CIDR');

  const github = evaluateEgressRequest('https://api.github.com/repos/acme/app');
  assert.equal(github.allowed, true);

  const mcpCheck = checkMcpPermission(
    {
      id: 'mcp-gh',
      name: 'GitHub',
      transport: 'streamable_http',
      endpoint: 'https://mcp.github.internal/sse',
      readEnabled: true,
      writeEnabled: true,
      writeRequiresHitl: true,
      connected: true,
      scopes: ['repo:read', 'pull_requests:write'],
    },
    'WRITE'
  );
  assert.equal(mcpCheck.permitted, true);
  assert.equal(mcpCheck.requiresHitl, true);
});

test('primary Temporal workflow pauses for HITL, escalates on 3-strike loop, and completes', async () => {
  const { executeAutonomousTaskWorkflow } = await import('./temporalWorkflow');
  const observedStates: string[] = [];

  const result = await executeAutonomousTaskWorkflow({
    taskId: 'wf-test-1',
    trigger: {
      eventId: 'evt_wf_1',
      idempotencyKey: 'wf:1',
      source: 'linear_issue',
      workspaceId: 'ws_1',
      actor: 'dev@acme.dev',
      repository: 'acme/core',
      branch: 'main',
      title: 'Migrate schema on main',
      prompt: 'Run schema migration on main and post Slack summary',
      performanceMode: 'standard',
      computeMode: 'persistent',
      concurrencyPolicy: 'QUEUE',
      receivedAt: new Date().toISOString(),
      metadata: {},
    },
    activities: {
      async provisionComputeSandbox() {
        return { vmId: 'vm-pc-1', bootMs: 650 };
      },
      async runPlanningAgent() {
        return {
          planMarkdown: '# Plan\n1. Patch schema',
          todoItems: [
            { id: 't1', title: 'Patch SQL', status: 'pending', ownerRole: 'codeact' },
            { id: 't2', title: 'Audit consumers', status: 'pending', ownerRole: 'sub_agent' },
            { id: 't3', title: 'Verify', status: 'pending', ownerRole: 'critic' },
          ],
          estimatedCostUsd: 0.4,
        };
      },
      async executeCodeActStep({ attempt }) {
        if (attempt <= 3) {
          return {
            ok: false,
            errorSignature: 'PG_LOCK_TIMEOUT',
            logTail: 'lock timeout',
            costUsd: 0.01,
          };
        }
        return { ok: true, logTail: 'migration applied', costUsd: 0.02 };
      },
      async runWideResearchFanOut() {
        return { findingsSummary: '8/8 clean', costUsd: 0.02 };
      },
      async runCriticVerifier() {
        return {
          passed: true,
          summary: 'All checks pass',
          prUrl: 'https://github.com/acme/core/pull/99',
        };
      },
      async hibernateSandbox() {
        return { snapshotId: 'snap_1' };
      },
    },
    signals: {
      async waitForHitlDecision() {
        return { decision: 'approved', actor: 'lead@acme.dev', comment: 'LGTM' };
      },
    },
    onStateChange(snap) {
      observedStates.push(snap.state);
    },
  });

  assert.equal(result.state, 'COMPLETED');
  assert.equal(result.performanceMode, 'max'); // Escalated after 3rd strike
  assert.equal(result.loopStrikes, 3);
  assert.equal(result.prUrl, 'https://github.com/acme/core/pull/99');
  assert.ok(observedStates.includes('AWAITING_HITL'));
  assert.ok(observedStates.includes('WIDE_RESEARCH'));
  assert.ok(observedStates.includes('VERIFYING'));
});

test('compensation saga snapshots persistent VM and releases unused credits on rejection', async () => {
  const { executeAutonomousTaskWorkflow } = await import('./temporalWorkflow');
  const {
    DEFAULT_EPHEMERAL_VM_SPEC,
    DEFAULT_PERSISTENT_CLOUD_PC_SPEC,
    MicroVmSpecSchema,
    OPEN_SOURCE_AGENT_PROFILES,
  } = await import('./platformArchitecture');

  assert.equal(MicroVmSpecSchema.parse(DEFAULT_EPHEMERAL_VM_SPEC).nonRootUid, 1000);
  assert.equal(MicroVmSpecSchema.parse(DEFAULT_PERSISTENT_CLOUD_PC_SPEC).vcpu, 8);
  assert.equal(OPEN_SOURCE_AGENT_PROFILES.length, 6);

  let releasedAmount = 0;
  let hibernated = false;

  const res = await executeAutonomousTaskWorkflow({
    taskId: 'wf-reject-1',
    budgetCapUsd: 25,
    trigger: {
      eventId: 'evt_wf_reject',
      idempotencyKey: 'wf:reject:1',
      source: 'web_workspace',
      workspaceId: 'ws_1',
      actor: 'op@acme.dev',
      repository: 'acme/core',
      branch: 'main',
      title: 'Risky main deploy',
      prompt: 'Deploy schema change on main',
      performanceMode: 'standard',
      computeMode: 'persistent',
      concurrencyPolicy: 'QUEUE',
      receivedAt: new Date().toISOString(),
      metadata: {},
    },
    activities: {
      async provisionComputeSandbox() {
        return { vmId: 'vm-pc-reject', bootMs: 520 };
      },
      async runPlanningAgent() {
        return {
          planMarkdown: '# Plan',
          todoItems: [{ id: 't1', title: 'Deploy', status: 'pending', ownerRole: 'codeact' }],
          estimatedCostUsd: 0.5,
        };
      },
      async executeCodeActStep() {
        throw new Error('Should not execute after HITL rejection');
      },
      async runWideResearchFanOut() {
        throw new Error('Should not fan out after HITL rejection');
      },
      async runCriticVerifier() {
        throw new Error('Should not verify after HITL rejection');
      },
      async hibernateSandbox() {
        hibernated = true;
        return { snapshotId: 'snap_recovery_1' };
      },
      async releaseCreditsAndCleanup({ unusedReservedUsd }) {
        releasedAmount = unusedReservedUsd;
        return { releasedUsd: unusedReservedUsd, terminated: true };
      },
    },
    signals: {
      async waitForHitlDecision() {
        return { decision: 'rejected', actor: 'lead@acme.dev', comment: 'Hold for freeze window' };
      },
    },
  });

  assert.equal(res.state, 'FAILED');
  assert.equal(hibernated, true);
  assert.equal(res.snapshotId, 'snap_recovery_1');
  assert.equal(releasedAmount, 24.5);
  assert.equal(res.compensationLog.length, 4);
  assert.ok(res.compensationLog.every((c) => c.ok));
});


