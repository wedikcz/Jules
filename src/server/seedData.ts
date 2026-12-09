import {
  AgentTask,
  BillingLedgerEntry,
  CronJobConfig,
  McpServerConfig,
} from '../core/contracts';

export const SEED_TASKS: AgentTask[] = [
  {
    id: 'task-hitl-migration',
    title: 'Migrate Tenant Billing Ledger & Post Release Summary',
    trigger: {
      eventId: 'evt_lin_412',
      idempotencyKey: 'linear_issue:ENG-412:v1',
      source: 'linear_issue',
      workspaceId: 'ws_acme_prod',
      actor: 'elena.rostova@acme.dev',
      repository: 'acme-corp/billing-core',
      branch: 'main',
      externalRefId: 'ENG-412',
      title: 'Migrate Tenant Billing Ledger & Post Release Summary',
      prompt:
        'Add atomic credit_reserved_usd column migration to PostgreSQL billing schema on main, update DualBillingLedger reservation check, and post release summary to #ops-billing via Slack MCP.',
      performanceMode: 'max',
      computeMode: 'persistent',
      concurrencyPolicy: 'QUEUE',
      receivedAt: '2026-11-26T12:18:00.000Z',
      metadata: {
        linearPriority: 'Urgent',
        team: 'Core Infra',
      },
    },
    state: 'AWAITING_HITL',
    performanceMode: 'max',
    computeMode: 'persistent',
    agentPreset: 'cline_hitl_shell',
    createdAt: '2026-11-26T12:18:00.000Z',
    updatedAt: '2026-11-26T12:19:42.000Z',
    elapsedSeconds: 48.2,
    totalCostUsd: 0.1482,
    budgetCapUsd: 25.0,
    loopStrikeCount: 0,
    chatMessages: [
      {
        id: 'msg-hitl-u1',
        role: 'user',
        content:
          'Add atomic credit_reserved_usd column migration to PostgreSQL billing schema on main, update DualBillingLedger reservation check, and post release summary to #ops-billing via Slack MCP.',
        createdAt: '2026-11-26T12:18:00.000Z',
        agentPreset: 'cline_hitl_shell',
        relatedStepIds: [],
      },
      {
        id: 'msg-hitl-a1',
        role: 'assistant',
        content:
          'I inspected acme-corp/billing-core with Tree-sitter AST and staged SQL migration 0015_add_credit_reserved.sql. Because this targets protected branch main and requests Slack MCP WRITE access, execution is paused for your approval.',
        createdAt: '2026-11-26T12:18:07.000Z',
        agentPreset: 'cline_hitl_shell',
        relatedStepIds: ['step-hitl-1', 'step-hitl-2'],
      },
    ],
    plan: {
      planMarkdown: [
        '# Execution Plan: Tenant Billing Reservation Migration',
        '',
        '## AST & Codebase Findings (Tree-sitter)',
        '- Located `billing_ledger` DDL in `src/db/migrations/0014_billing.sql` and reservation lock in `src/billing/ledger.ts`.',
        '- Detected protected target branch `main` and external Slack MCP WRITE invocation.',
        '',
        '## Proposed Changes',
        '1. Create non-blocking migration `0015_add_credit_reserved.sql` with `DEFAULT 0` and concurrent index.',
        '2. Update `DualBillingLedger.reserveCredits()` to enforce `SELECT ... FOR UPDATE` row lock.',
        '3. Run pgTAP + Playwright billing checkout regression suite.',
        '4. Post verified deployment summary to `#ops-billing` via Slack MCP.',
      ].join('\n'),
      todoItems: [
        {
          id: 'todo-1',
          title: 'Inspect billing schema & lock contention hotspots via Tree-sitter',
          status: 'done',
          ownerRole: 'architect',
        },
        {
          id: 'todo-2',
          title: 'Generate SQL migration 0015_add_credit_reserved.sql & rollback script',
          status: 'pending',
          ownerRole: 'codeact',
        },
        {
          id: 'todo-3',
          title: 'Run Wide Research audit across 8 billing consumer services',
          status: 'pending',
          ownerRole: 'sub_agent',
        },
        {
          id: 'todo-4',
          title: 'Verify atomic reservation invariants with Critic & post Slack summary',
          status: 'pending',
          ownerRole: 'critic',
        },
      ],
      riskTriggers: [
        {
          id: 'risk-protected-branch-or-schema',
          reason: 'Modifies PostgreSQL schema and targets protected branch (main)',
          severity: 'high',
          requiresHitl: true,
        },
        {
          id: 'risk-external-write-or-payment',
          reason: 'Invokes Slack MCP WRITE scope to #ops-billing',
          severity: 'critical',
          requiresHitl: true,
        },
      ],
      estimatedCostUsd: 0.68,
      hitlRequired: true,
      hitlDecision: 'pending',
    },
    steps: [
      {
        id: 'step-hitl-1',
        taskId: 'task-hitl-migration',
        category: 'planning',
        title: 'Tree-sitter AST symbol graph & Cascade plan generation',
        status: 'completed',
        modelUsed: 'gemini-4-neon (Frontier)',
        tier: 'max',
        startedAt: '2026-11-26T12:18:02.000Z',
        durationMs: 4210,
        promptTokens: 14200,
        completionTokens: 1180,
        cachedTokens: 9600,
        costUsd: 0.0393,
        logFilePath: '/workspace/.agent/logs/step-hitl-1.log',
        logTail:
          '[tree-sitter] Indexed 142 TS/SQL files in 380ms\n[cascade] Wrote /workspace/.agent/plan.md & /workspace/.agent/todo.md\n[hitl-gate] Paused: 2 risk triggers require operator approval',
      },
      {
        id: 'step-hitl-2',
        taskId: 'task-hitl-migration',
        category: 'thinking',
        title: 'Human-in-the-Loop Checkpoint (Awaiting Approval)',
        status: 'awaiting_approval',
        modelUsed: 'policy-engine',
        tier: 'max',
        startedAt: '2026-11-26T12:18:07.000Z',
        durationMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        cachedTokens: 0,
        costUsd: 0,
        logTail: 'Execution paused cleanly. Approve, Edit Plan, or Reject to continue.',
      },
    ],
    files: [
      {
        path: '/workspace/.agent/plan.md',
        language: 'markdown',
        isAgentInternal: true,
        updatedAt: '2026-11-26T12:18:06.000Z',
        content:
          '# Execution Plan: Tenant Billing Reservation Migration\n\n- Target: acme-corp/billing-core (main)\n- Risk Gate: Schema Migration + Slack WRITE\n- Next: Await operator approval before mutating SQL migrations.',
      },
      {
        path: '/workspace/.agent/todo.md',
        language: 'markdown',
        isAgentInternal: true,
        updatedAt: '2026-11-26T12:18:06.000Z',
        content:
          '- [x] Inspect billing schema & lock contention hotspots\n- [ ] Generate SQL migration 0015_add_credit_reserved.sql\n- [ ] Wide Research audit across 8 consumer services\n- [ ] Critic verification & Slack summary',
      },
      {
        path: '/workspace/src/billing/ledger.ts',
        language: 'typescript',
        isAgentInternal: false,
        updatedAt: '2026-11-26T12:18:05.000Z',
        content: `export async function reserveCredits(db: DbClient, workspaceId: string, amountUsd: number) {
  const row = await db.query(
    'SELECT credit_balance_usd FROM workspaces WHERE id = $1',
    [workspaceId]
  );
  if (!row || Number(row.credit_balance_usd) < amountUsd) {
    return { reserved: false };
  }
  return { reserved: true };
}`,
      },
    ],
    diffs: [
      {
        path: 'src/db/migrations/0015_add_credit_reserved.sql',
        changeType: 'added',
        additions: 7,
        deletions: 0,
        originalContent: '',
        modifiedContent: `ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS credit_reserved_usd NUMERIC(12, 6) NOT NULL DEFAULT 0.000000;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_billing_workspace_created
  ON billing_ledger(workspace_id, created_at DESC);`,
        unifiedDiff: `@@ -0,0 +1,6 @@
+ALTER TABLE workspaces
+  ADD COLUMN IF NOT EXISTS credit_reserved_usd NUMERIC(12, 6) NOT NULL DEFAULT 0.000000;
+
+CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_billing_workspace_created
+  ON billing_ledger(workspace_id, created_at DESC);`,
      },
    ],
    mediaArtifacts: [],
    browserSession: {
      vmId: 'vm-pc-8821',
      mode: 'persistent',
      displayResolution: '1440×900 (Xvfb :99)',
      streamProtocol: 'webrtc',
      currentUrl: 'https://linear.app/acme/issue/ENG-412',
      pageTitle: 'ENG-412 · Atomic Billing Reservation Migration',
      takeoverActive: false,
      profileEncrypted: true,
      lastSnapshotId: 'snap_r2_9041c',
      lastSnapshotAt: '2026-11-26T12:18:09.000Z',
      domInspectors: [
        { id: 'dom-1', selector: '[data-testid="issue-status"]', label: 'Status: In Progress', x: 18, y: 16, width: 22, height: 8 },
        { id: 'dom-2', selector: '[data-testid="approve-migration"]', label: 'HITL Gate Hook', x: 64, y: 42, width: 26, height: 11 },
      ],
    },
  },
  {
    id: 'task-manus-studio',
    title: 'Competitive Audit, Remotion Launch Video & Executive PDF Brief',
    trigger: {
      eventId: 'evt_cron_weekly_04',
      idempotencyKey: 'cron_schedule:weekly-product-pulse:2026-W48',
      source: 'cron_schedule',
      workspaceId: 'ws_acme_prod',
      actor: 'cron-scheduler',
      repository: 'acme-corp/launch-studio',
      branch: 'agent/weekly-launch-w48',
      externalRefId: 'CRON-W48',
      title: 'Competitive Audit, Remotion Launch Video & Executive PDF Brief',
      prompt:
        'Audit 12 competitor landing pages in parallel via Wide Research, compile findings.md, render a 1080p Remotion product showcase video, and export an executive WeasyPrint PDF + Marp slide deck.',
      performanceMode: 'standard',
      computeMode: 'persistent',
      concurrencyPolicy: 'SKIP',
      receivedAt: '2026-11-26T11:40:00.000Z',
      metadata: {
        cron: '0 9 * * 1',
        timezone: 'America/Los_Angeles',
      },
    },
    state: 'COMPLETED',
    performanceMode: 'standard',
    computeMode: 'persistent',
    agentPreset: 'browser_media_studio',
    createdAt: '2026-11-26T11:40:00.000Z',
    updatedAt: '2026-11-26T11:46:18.000Z',
    elapsedSeconds: 194.5,
    totalCostUsd: 0.4126,
    budgetCapUsd: 15.0,
    loopStrikeCount: 0,
    prUrl: 'https://github.com/acme-corp/launch-studio/pull/184',
    chatMessages: [
      {
        id: 'msg-ms-u1',
        role: 'user',
        content:
          'Audit 12 competitor landing pages in parallel via Wide Research, compile findings.md, render a 1080p Remotion product showcase video, and export an executive WeasyPrint PDF + Marp slide deck.',
        createdAt: '2026-11-26T11:40:00.000Z',
        agentPreset: 'browser_media_studio',
        relatedStepIds: [],
      },
      {
        id: 'msg-ms-a1',
        role: 'assistant',
        content:
          'Completed 12-worker Wide Research audit, rendered the 32s Remotion showcase MP4, compiled the 6-page WeasyPrint PDF brief and 3-slide Marp deck, and verified layout quality on desktop and mobile.',
        createdAt: '2026-11-26T11:46:18.000Z',
        agentPreset: 'browser_media_studio',
        relatedStepIds: ['step-ms-1', 'step-ms-2', 'step-ms-3'],
      },
    ],
    plan: {
      planMarkdown: [
        '# Execution Plan: Weekly Product Pulse & Multimedia Deliverables',
        '',
        '1. Spawn 12 parallel Wide Research browser sub-agents with encrypted session profiles.',
        '2. Synthesize pricing & positioning matrix into `/workspace/.agent/findings.md`.',
        '3. Render 32-second 1080p product showcase via `Remotion` + `FFmpeg` (-14 LUFS).',
        '4. Compile A4 executive report via `WeasyPrint` and 4-slide `Marp` deck.',
      ].join('\n'),
      todoItems: [
        { id: 'm-1', title: 'Wide Research fan-out across 12 competitor sites', status: 'done', ownerRole: 'sub_agent' },
        { id: 'm-2', title: 'Synthesize findings.md & architecture hero visuals', status: 'done', ownerRole: 'codeact' },
        { id: 'm-3', title: 'Render Remotion MP4 + WeasyPrint PDF + Marp slides', status: 'done', ownerRole: 'media' },
        { id: 'm-4', title: 'Critic visual verification on Desktop & Mobile viewports', status: 'done', ownerRole: 'critic' },
      ],
      riskTriggers: [],
      estimatedCostUsd: 0.45,
      hitlRequired: false,
      hitlDecision: 'approved',
    },
    steps: [
      {
        id: 'step-ms-1',
        taskId: 'task-manus-studio',
        category: 'sub_agents',
        title: 'Wide Research: 12 parallel browser workers auditing competitor pricing',
        status: 'completed',
        modelUsed: 'gemini-4-hydrogen',
        tier: 'standard',
        startedAt: '2026-11-26T11:40:12.000Z',
        durationMs: 18400,
        promptTokens: 36800,
        completionTokens: 4900,
        cachedTokens: 21000,
        costUsd: 0.0112,
        subAgentCount: 12,
        logFilePath: '/workspace/.agent/logs/step-ms-1.log',
        logTail:
          '[sub-agent 1..12] 12/12 pages captured in 18.4s (Egress allowlist verified)\n[cascade] Merged structured pricing matrix into /workspace/.agent/findings.md',
      },
      {
        id: 'step-ms-2',
        taskId: 'task-manus-studio',
        category: 'media',
        title: 'Manus Studio: Remotion 1080p render + WeasyPrint PDF + Marp Deck',
        status: 'completed',
        modelUsed: 'claude-sonnet-4.5',
        tier: 'standard',
        startedAt: '2026-11-26T11:41:05.000Z',
        durationMs: 41200,
        promptTokens: 11200,
        completionTokens: 2800,
        cachedTokens: 6400,
        costUsd: 0.1483,
        artifactRef: 'media-remotion-01',
        logFilePath: '/workspace/.agent/logs/step-ms-2.log',
        logTail:
          '[remotion] Rendered 960 frames @ 30fps (1920x1080) -> /workspace/out/launch_showcase.mp4\n[ffmpeg] Loudness normalized to -14.0 LUFS\n[weasyprint] Compiled 6-page executive brief -> /workspace/out/q4_audit.pdf',
      },
      {
        id: 'step-ms-3',
        taskId: 'task-manus-studio',
        category: 'critic',
        title: 'Critic Verifier: Visual layout, PDF pagination & web preview audit',
        status: 'completed',
        modelUsed: 'claude-sonnet-4.5',
        tier: 'standard',
        startedAt: '2026-11-26T11:45:40.000Z',
        durationMs: 9300,
        promptTokens: 8900,
        completionTokens: 940,
        cachedTokens: 5100,
        costUsd: 0.027,
        logFilePath: '/workspace/.agent/logs/step-ms-3.log',
        logTail:
          '[playwright-critic] 1440x900 & 390x844 checks passed (0 console errors)\n[critic] Verdict: PASS (6/6 assertions satisfied)',
      },
    ],
    files: [
      {
        path: '/workspace/.agent/findings.md',
        language: 'markdown',
        isAgentInternal: true,
        updatedAt: '2026-11-26T11:41:00.000Z',
        content: `# Competitive Pricing & Runtime Findings (W48)\n\n- 9 of 12 platforms now meter both LLM tokens and sandbox runtime.\n- Sub-second Firecracker warm start (<1s) outperforms cold container pulls by 14x.\n- Hybrid DOM + visual coordinate grounding reduces SPA selector flakiness by 68%.`,
      },
      {
        path: '/workspace/media/remotion/Showcase.tsx',
        language: 'tsx',
        isAgentInternal: false,
        updatedAt: '2026-11-26T11:41:40.000Z',
        content: `import { AbsoluteFill, Img, interpolate, useCurrentFrame } from 'remotion';

export const ShowcaseComposition = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 24], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#0F172A', opacity }}>
      <Img src="/src/assets/images/media_product_showcase_1795725454887.jpg" />
    </AbsoluteFill>
  );
};`,
      },
    ],
    diffs: [
      {
        path: 'src/pages/launch-brief.tsx',
        changeType: 'modified',
        additions: 14,
        deletions: 3,
        originalContent: `export const LaunchHero = () => <section><h1>Q4 Compute Node</h1></section>;`,
        modifiedContent: `export const LaunchHero = () => (
  <section className="grid grid-cols-2 gap-8 items-center">
    <div>
      <h1>CN-4100 Industrial Compute Node</h1>
      <p>Sub-second Firecracker sandboxes with 24/7 R2 disk snapshots.</p>
    </div>
    <img src="/src/assets/images/media_product_showcase_1795725454887.jpg" alt="CN-4100 Node" />
  </section>
);`,
        unifiedDiff: `@@ -1 +1,10 @@
-export const LaunchHero = () => <section><h1>Q4 Compute Node</h1></section>;
+export const LaunchHero = () => (
+  <section className="grid grid-cols-2 gap-8 items-center">
+    <div>
+      <h1>CN-4100 Industrial Compute Node</h1>
+      <p>Sub-second Firecracker sandboxes with 24/7 R2 disk snapshots.</p>
+    </div>
+    <img src="/src/assets/images/media_product_showcase_1795725454887.jpg" alt="CN-4100 Node" />
+  </section>
+);`,
      },
    ],
    mediaArtifacts: [
      {
        id: 'media-remotion-01',
        kind: 'video',
        title: 'CN-4100 Autonomous Compute Node Showcase',
        tooling: 'Remotion 4.0 + FFmpeg (-14 LUFS)',
        outputPath: '/workspace/out/launch_showcase.mp4',
        previewUrl: '/src/assets/images/media_product_showcase_1795725454887.jpg',
        durationSeconds: 32,
        resolution: '1920×1080 · 30fps',
        summary: 'Programmatic 4-scene React video composition featuring hardware telemetry overlays and voiceover.',
      },
      {
        id: 'media-weasyprint-02',
        kind: 'pdf',
        title: 'Q4 Autonomous Runtime Benchmark & Pricing Brief',
        tooling: 'WeasyPrint 62.3 (A4 Paged CSS)',
        outputPath: '/workspace/out/q4_audit.pdf',
        previewUrl: '/src/assets/images/studio_architecture_hero_1795725454469.jpg',
        summary: '6-page formatted executive report comparing Firecracker warm pools, KV-cache savings, and competitor pricing.',
        pdfSections: [
          {
            heading: 'Executive Summary',
            body: 'File-based state externalization in /workspace/.agent/ reduced rolling context token consumption by 64.2% across 100-step engineering runs.',
            metricLabel: 'KV-Cache Hit Rate',
            metricValue: '87.4%',
          },
          {
            heading: 'Compute Isolation & Cold Start',
            body: 'Pre-warmed Firecracker microVMs achieve 680ms median boot latency while maintaining strict seccomp and egress allowlist boundaries.',
            metricLabel: 'Sandbox Cold Start',
            metricValue: '680 ms',
          },
          {
            heading: 'Browser Automation Reliability',
            body: 'Combining DOM accessibility snapshots with visual coordinate grounding lifted SPA checkout test pass rates from 71% to 98.5%.',
            metricLabel: 'E2E Pass Rate',
            metricValue: '98.5%',
          },
        ],
      },
      {
        id: 'media-marp-03',
        kind: 'slides',
        title: 'Jules × Manus 2.0 Architecture Deck (Marp)',
        tooling: 'Marp CLI + python-pptx',
        outputPath: '/workspace/out/architecture_deck.pptx',
        summary: '3-slide executive briefing generated directly from findings.md and rendered assets.',
        slides: [
          {
            index: 1,
            title: 'Event-Driven Autonomy Meets Persistent Cloud PCs',
            bullets: [
              'Canonical TaskTriggerEvent normalization across GitHub, Linear, Cron, and Webhooks',
              'Sub-second ephemeral sandboxes + 24/7 R2-snapshotted Cloud Computers',
              'Human-in-the-Loop approval checkpoints & live WebRTC Take Control',
            ],
            speakerNote: 'Open with the convergence of asynchronous CI workers and stateful desktop automation.',
            imageUrl: '/src/assets/images/studio_architecture_hero_1795725454469.jpg',
          },
          {
            index: 2,
            title: 'Cascade Context Engine & 3-Strike Loop Breaker',
            bullets: [
              'Externalized working memory in /workspace/.agent/{plan,todo,findings}.md',
              'On-demand SKILL.md progressive loading + bounded 20-line log tails',
              'Automatic Lite -> Standard -> Max model escalation on repeated error signatures',
            ],
            speakerNote: 'Highlight how static prompt prefixes protect KV-cache hit rates past 100 steps.',
            imageUrl: '/src/assets/images/media_product_showcase_1795725454887.jpg',
          },
          {
            index: 3,
            title: 'Defense-in-Depth Security & Dual Billing Ledger',
            bullets: [
              'Egress firewall blocks 169.254.169.254 and RFC1918 private CIDRs',
              'MCP Hub enforces READ vs WRITE scopes with mandatory HITL gates',
              'Real-time atomic ledger meters cached/uncached LLM tokens + VM seconds',
            ],
            speakerNote: 'Close with unit-tested cost predictability and enterprise compliance.',
          },
        ],
      },
    ],
    browserSession: {
      vmId: 'vm-pc-4410',
      mode: 'persistent',
      displayResolution: '1440×900 (Xvfb :99)',
      streamProtocol: 'webrtc',
      currentUrl: 'https://preview.acme-internal.dev/launch-brief',
      pageTitle: 'CN-4100 Launch Brief · Local Tunnel :3000',
      takeoverActive: false,
      profileEncrypted: true,
      lastSnapshotId: 'snap_r2_882a',
      lastSnapshotAt: '2026-11-26T11:46:10.000Z',
      domInspectors: [
        { id: 'dom-a', selector: 'section.hero-grid h1', label: 'Hero Heading (48px)', x: 10, y: 22, width: 42, height: 14 },
        { id: 'dom-b', selector: 'img[alt="CN-4100 Node"]', label: 'Generated Showcase Asset', x: 56, y: 18, width: 34, height: 42 },
      ],
    },
    criticVerdict: {
      passed: true,
      summary: 'All 6 Playwright visual, console, and media artifact checks passed across 1440px and 390px viewports.',
      checksRun: 6,
      checksPassed: 6,
      reproductionSteps: [],
    },
  },
  {
    id: 'task-stripe-pr',
    title: 'Fix Stripe Webhook Idempotency Race in CI #8412',
    trigger: {
      eventId: 'evt_gh_8412',
      idempotencyKey: 'github_actions_failure:run-8412',
      source: 'github_actions_failure',
      workspaceId: 'ws_acme_prod',
      actor: 'github-actions[bot]',
      repository: 'acme-corp/checkout-service',
      branch: 'fix/stripe-webhook-race',
      externalRefId: 'Actions #8412',
      title: 'Fix Stripe Webhook Idempotency Race in CI #8412',
      prompt:
        'Investigate flaky checkout.test.ts failure in GitHub Actions run #8412 where concurrent invoice.paid webhooks double-credit workspaces. Implement Redis NX idempotency lock and verify.',
      performanceMode: 'standard',
      computeMode: 'ephemeral',
      concurrencyPolicy: 'CANCEL_PREVIOUS',
      receivedAt: '2026-11-26T10:15:00.000Z',
      metadata: {
        workflow: 'ci-unit-e2e.yml',
        commitSha: '9f3a21c',
      },
    },
    state: 'COMPLETED',
    performanceMode: 'standard',
    computeMode: 'ephemeral',
    agentPreset: 'swe_agent_repair',
    createdAt: '2026-11-26T10:15:00.000Z',
    updatedAt: '2026-11-26T10:17:44.000Z',
    elapsedSeconds: 64.1,
    totalCostUsd: 0.0894,
    budgetCapUsd: 10.0,
    loopStrikeCount: 1,
    prUrl: 'https://github.com/acme-corp/checkout-service/pull/519',
    chatMessages: [
      {
        id: 'msg-gh-u1',
        role: 'user',
        content:
          'Investigate flaky checkout.test.ts failure in GitHub Actions run #8412 where concurrent invoice.paid webhooks double-credit workspaces. Implement Redis NX idempotency lock and verify.',
        createdAt: '2026-11-26T10:15:00.000Z',
        agentPreset: 'swe_agent_repair',
        relatedStepIds: [],
      },
      {
        id: 'msg-gh-a1',
        role: 'assistant',
        content:
          'Reproduced the 4ms webhook race in E2B sandbox vm-eph-1093, added an atomic Redis SET NX guard in src/webhooks/stripe.ts, verified 24/24 tests pass, and opened PR #519.',
        createdAt: '2026-11-26T10:17:44.000Z',
        agentPreset: 'swe_agent_repair',
        relatedStepIds: ['step-gh-1', 'step-gh-2'],
      },
    ],
    plan: {
      planMarkdown: [
        '# Execution Plan: Stripe Webhook Idempotency Lock',
        '- Reproduce concurrent `invoice.paid` race in `tests/checkout.test.ts`.',
        '- Wrap handler in Redis `SET key 1 EX 86400 NX` guard before DB credit.',
        '- Run Critic test verification and open PR #519.',
      ].join('\n'),
      todoItems: [
        { id: 's-1', title: 'Reproduce race condition with 10x concurrent test runner', status: 'done', ownerRole: 'codeact' },
        { id: 's-2', title: 'Add atomic Redis NX deduplication guard', status: 'done', ownerRole: 'codeact' },
        { id: 's-3', title: 'Run full test suite & Critic diff inspection', status: 'done', ownerRole: 'critic' },
      ],
      riskTriggers: [],
      estimatedCostUsd: 0.12,
      hitlRequired: false,
      hitlDecision: 'approved',
    },
    steps: [
      {
        id: 'step-gh-1',
        taskId: 'task-stripe-pr',
        category: 'bash',
        title: 'Reproduce flaky Stripe invoice.paid concurrency failure',
        status: 'completed',
        modelUsed: 'claude-sonnet-4.5',
        tier: 'standard',
        startedAt: '2026-11-26T10:15:05.000Z',
        durationMs: 6820,
        promptTokens: 6400,
        completionTokens: 710,
        cachedTokens: 3200,
        costUsd: 0.0212,
        logFilePath: '/workspace/.agent/logs/step-gh-1.log',
        logTail: 'FAIL tests/checkout.test.ts > double credit when 2 webhooks arrive within 4ms (expected 100, received 200)',
        errorSignature: 'ASSERT_EQ_DOUBLE_CREDIT',
      },
      {
        id: 'step-gh-2',
        taskId: 'task-stripe-pr',
        category: 'critic',
        title: 'Critic Verifier: 24/24 unit + race stress tests pass',
        status: 'completed',
        modelUsed: 'claude-sonnet-4.5',
        tier: 'standard',
        startedAt: '2026-11-26T10:16:50.000Z',
        durationMs: 8450,
        promptTokens: 7800,
        completionTokens: 820,
        cachedTokens: 5400,
        costUsd: 0.0211,
        logFilePath: '/workspace/.agent/logs/step-gh-2.log',
        logTail: 'PASS tests/checkout.test.ts (24/24 passed, 50 concurrent replays deduplicated)',
      },
    ],
    files: [
      {
        path: '/workspace/src/webhooks/stripe.ts',
        language: 'typescript',
        isAgentInternal: false,
        updatedAt: '2026-11-26T10:16:30.000Z',
        content: `export async function handleStripeEvent(redis: RedisClient, event: StripeEvent) {
  const acquired = await redis.set(\`stripe:evt:\${event.id}\`, '1', 'EX', 86400, 'NX');
  if (!acquired) {
    return { status: 'deduplicated' };
  }
  return await creditWorkspace(event.data.workspaceId, event.data.amountUsd);
}`,
      },
    ],
    diffs: [
      {
        path: 'src/webhooks/stripe.ts',
        changeType: 'modified',
        additions: 4,
        deletions: 0,
        originalContent: `export async function handleStripeEvent(redis: RedisClient, event: StripeEvent) {\n  return await creditWorkspace(event.data.workspaceId, event.data.amountUsd);\n}`,
        modifiedContent: `export async function handleStripeEvent(redis: RedisClient, event: StripeEvent) {\n  const acquired = await redis.set(\`stripe:evt:\${event.id}\`, '1', 'EX', 86400, 'NX');\n  if (!acquired) {\n    return { status: 'deduplicated' };\n  }\n  return await creditWorkspace(event.data.workspaceId, event.data.amountUsd);\n}`,
        unifiedDiff: `@@ -1,3 +1,7 @@
 export async function handleStripeEvent(redis: RedisClient, event: StripeEvent) {
+  const acquired = await redis.set(\`stripe:evt:\${event.id}\`, '1', 'EX', 86400, 'NX');
+  if (!acquired) {
+    return { status: 'deduplicated' };
+  }
   return await creditWorkspace(event.data.workspaceId, event.data.amountUsd);
 }`,
      },
    ],
    mediaArtifacts: [],
    browserSession: {
      vmId: 'vm-eph-1093',
      mode: 'ephemeral',
      displayResolution: 'Headless Sandbox (680ms boot)',
      streamProtocol: 'novnc',
      currentUrl: 'https://github.com/acme-corp/checkout-service/pull/519',
      pageTitle: 'PR #519 · Fix Stripe Webhook Idempotency Race',
      takeoverActive: false,
      profileEncrypted: true,
      lastSnapshotId: 'ephemeral-no-persist',
      lastSnapshotAt: '2026-11-26T10:17:44.000Z',
      domInspectors: [],
    },
    criticVerdict: {
      passed: true,
      summary: 'Diff cleanly enforces atomic Redis NX guard with 24/24 tests passing.',
      checksRun: 24,
      checksPassed: 24,
      reproductionSteps: [],
    },
  },
];

export const SEED_MCP_SERVERS: McpServerConfig[] = [
  {
    id: 'mcp-github',
    name: 'GitHub App & Code',
    transport: 'streamable_http',
    endpoint: 'https://mcp.github.internal/v1',
    readEnabled: true,
    writeEnabled: true,
    writeRequiresHitl: true,
    connected: true,
    scopes: ['repo:read', 'issues:write', 'pull_requests:write', 'actions:read'],
    lastInvokedAt: '2026-11-26T10:17:30.000Z',
  },
  {
    id: 'mcp-slack',
    name: 'Slack Workspace',
    transport: 'sse',
    endpoint: 'https://mcp.slack.internal/sse',
    readEnabled: true,
    writeEnabled: true,
    writeRequiresHitl: true,
    connected: true,
    scopes: ['channels:history', 'chat:write'],
    lastInvokedAt: '2026-11-26T12:18:05.000Z',
  },
  {
    id: 'mcp-notion',
    name: 'Notion Knowledge Base',
    transport: 'streamable_http',
    endpoint: 'https://mcp.notion.internal/v1',
    readEnabled: true,
    writeEnabled: false,
    writeRequiresHitl: true,
    connected: true,
    scopes: ['pages:read', 'databases:query'],
  },
  {
    id: 'mcp-gworkspace',
    name: 'Google Workspace (Docs & Drive)',
    transport: 'streamable_http',
    endpoint: 'https://mcp.workspace.internal/v1',
    readEnabled: true,
    writeEnabled: false,
    writeRequiresHitl: true,
    connected: true,
    scopes: ['drive.readonly', 'docs.readonly'],
  },
  {
    id: 'mcp-postgres',
    name: 'PostgreSQL Read Replica',
    transport: 'stdio',
    endpoint: 'stdio://mcp-postgres-ro',
    readEnabled: true,
    writeEnabled: false,
    writeRequiresHitl: true,
    connected: true,
    scopes: ['sql:select', 'schema:introspect'],
  },
];

export const SEED_CRON_JOBS: CronJobConfig[] = [
  {
    id: 'cron-weekly-pulse',
    name: 'Weekly Competitor Audit + Launch Media',
    cronExpression: '0 9 * * 1',
    timezone: 'America/Los_Angeles',
    concurrencyPolicy: 'SKIP',
    performanceMode: 'standard',
    computeMode: 'persistent',
    prompt: 'Audit competitor pricing pages, update findings.md, render Remotion video & PDF brief.',
    enabled: true,
    lastRunAt: '2026-11-26T11:40:00.000Z',
    nextRunAt: '2026-12-03T17:00:00.000Z',
  },
  {
    id: 'cron-nightly-deps',
    name: 'Nightly Dependency & CVE Audit PR',
    cronExpression: '0 2 * * *',
    timezone: 'UTC',
    concurrencyPolicy: 'CANCEL_PREVIOUS',
    performanceMode: 'lite',
    computeMode: 'ephemeral',
    prompt: 'Scan npm/pip lockfiles for critical CVEs, patch minor versions, run Critic suite, open PR.',
    enabled: true,
    lastRunAt: '2026-11-26T02:00:00.000Z',
    nextRunAt: '2026-11-27T02:00:00.000Z',
  },
];

export const SEED_BILLING_ENTRIES: BillingLedgerEntry[] = [
  {
    id: 'bill-1',
    taskId: 'task-hitl-migration',
    timestamp: '2026-11-26T12:18:06.000Z',
    chargeType: 'llm_tokens',
    modelOrResource: 'gemini-4-neon (Frontier)',
    promptTokens: 14200,
    completionTokens: 1180,
    cachedTokens: 9600,
    computeSeconds: 0,
    amountUsd: 0.0393,
  },
  {
    id: 'bill-2',
    taskId: 'task-hitl-migration',
    timestamp: '2026-11-26T12:19:40.000Z',
    chargeType: 'vm_persistent',
    modelOrResource: 'cloud-pc-node-8821 (R2 Snapshot)',
    promptTokens: 0,
    completionTokens: 0,
    cachedTokens: 0,
    computeSeconds: 48.2,
    amountUsd: 0.020244,
  },
  {
    id: 'bill-3',
    taskId: 'task-manus-studio',
    timestamp: '2026-11-26T11:40:30.000Z',
    chargeType: 'llm_tokens',
    modelOrResource: 'claude-sonnet-4.5 + gemini-4-hydrogen',
    promptTokens: 56900,
    completionTokens: 8640,
    cachedTokens: 32500,
    computeSeconds: 0,
    amountUsd: 0.1865,
  },
  {
    id: 'bill-4',
    taskId: 'task-manus-studio',
    timestamp: '2026-11-26T11:46:15.000Z',
    chargeType: 'vm_persistent',
    modelOrResource: 'cloud-pc-node-4410 (Xvfb + R2)',
    promptTokens: 0,
    completionTokens: 0,
    cachedTokens: 0,
    computeSeconds: 194.5,
    amountUsd: 0.08169,
  },
  {
    id: 'bill-5',
    taskId: 'task-manus-studio',
    timestamp: '2026-11-26T11:44:10.000Z',
    chargeType: 'media_gateway',
    modelOrResource: 'Remotion + WeasyPrint + Media Gateway',
    promptTokens: 0,
    completionTokens: 0,
    cachedTokens: 0,
    computeSeconds: 0,
    amountUsd: 0.095,
  },
  {
    id: 'bill-6',
    taskId: 'task-stripe-pr',
    timestamp: '2026-11-26T10:17:40.000Z',
    chargeType: 'vm_ephemeral',
    modelOrResource: 'firecracker-eph-1093',
    promptTokens: 0,
    completionTokens: 0,
    cachedTokens: 0,
    computeSeconds: 64.1,
    amountUsd: 0.011538,
  },
];
