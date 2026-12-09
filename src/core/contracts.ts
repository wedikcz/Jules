import { z } from 'zod';

export const TriggerSourceSchema = z.enum([
  'web_workspace',
  'cli',
  'github_issue',
  'github_pr_comment',
  'github_actions_failure',
  'gitlab_mr',
  'linear_issue',
  'jira_ticket',
  'cron_schedule',
  'webhook_slack',
  'webhook_stripe',
  'webhook_email',
]);
export type TriggerSource = z.infer<typeof TriggerSourceSchema>;

export const ConcurrencyPolicySchema = z.enum(['SKIP', 'QUEUE', 'CANCEL_PREVIOUS']);
export type ConcurrencyPolicy = z.infer<typeof ConcurrencyPolicySchema>;

export const PerformanceModeSchema = z.enum(['lite', 'standard', 'max']);
export type PerformanceMode = z.infer<typeof PerformanceModeSchema>;

export const ComputeModeSchema = z.enum(['ephemeral', 'persistent']);
export type ComputeMode = z.infer<typeof ComputeModeSchema>;

export const WorkflowStateSchema = z.enum([
  'QUEUED',
  'PLANNING',
  'AWAITING_HITL',
  'EXECUTING',
  'WIDE_RESEARCH',
  'VERIFYING',
  'HIBERNATED',
  'COMPLETED',
  'FAILED',
]);
export type WorkflowState = z.infer<typeof WorkflowStateSchema>;

export const StepCategorySchema = z.enum([
  'planning',
  'thinking',
  'bash',
  'browser',
  'sub_agents',
  'critic',
  'media',
]);
export type StepCategory = z.infer<typeof StepCategorySchema>;

export const StepStatusSchema = z.enum([
  'pending',
  'running',
  'awaiting_approval',
  'completed',
  'failed',
  'circuit_broken',
]);
export type StepStatus = z.infer<typeof StepStatusSchema>;

export const TaskTriggerEventSchema = z.object({
  eventId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  source: TriggerSourceSchema,
  workspaceId: z.string().min(1),
  actor: z.string().min(1),
  repository: z.string().optional(),
  branch: z.string().optional(),
  externalRefId: z.string().optional(),
  title: z.string().min(1),
  prompt: z.string().min(1),
  performanceMode: PerformanceModeSchema.default('standard'),
  computeMode: ComputeModeSchema.default('ephemeral'),
  concurrencyPolicy: ConcurrencyPolicySchema.default('QUEUE'),
  receivedAt: z.string(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});
export type TaskTriggerEvent = z.infer<typeof TaskTriggerEventSchema>;

export const TodoItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(['pending', 'in_progress', 'done', 'blocked']),
  ownerRole: z.enum(['architect', 'codeact', 'sub_agent', 'critic', 'media']),
});
export type TodoItem = z.infer<typeof TodoItemSchema>;

export const RiskTriggerSchema = z.object({
  id: z.string(),
  reason: z.string(),
  severity: z.enum(['medium', 'high', 'critical']),
  requiresHitl: z.boolean(),
});
export type RiskTrigger = z.infer<typeof RiskTriggerSchema>;

export const PlanDocumentSchema = z.object({
  planMarkdown: z.string(),
  todoItems: z.array(TodoItemSchema),
  riskTriggers: z.array(RiskTriggerSchema),
  estimatedCostUsd: z.number().nonnegative(),
  hitlRequired: z.boolean(),
  hitlDecision: z.enum(['pending', 'approved', 'edited', 'rejected']).default('pending'),
  hitlComment: z.string().optional(),
});
export type PlanDocument = z.infer<typeof PlanDocumentSchema>;

export const ExecutionStepSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  category: StepCategorySchema,
  title: z.string(),
  status: StepStatusSchema,
  modelUsed: z.string(),
  tier: PerformanceModeSchema,
  startedAt: z.string(),
  durationMs: z.number().nonnegative(),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  cachedTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  logFilePath: z.string().optional(),
  logTail: z.string(),
  errorSignature: z.string().optional(),
  subAgentCount: z.number().int().nonnegative().optional(),
  artifactRef: z.string().optional(),
});
export type ExecutionStep = z.infer<typeof ExecutionStepSchema>;

export const WorkspaceFileSchema = z.object({
  path: z.string(),
  language: z.string(),
  content: z.string(),
  updatedAt: z.string(),
  isAgentInternal: z.boolean().default(false),
});
export type WorkspaceFile = z.infer<typeof WorkspaceFileSchema>;

export const FileDiffSchema = z.object({
  path: z.string(),
  changeType: z.enum(['added', 'modified', 'deleted']),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  unifiedDiff: z.string(),
  originalContent: z.string(),
  modifiedContent: z.string(),
});
export type FileDiff = z.infer<typeof FileDiffSchema>;

export const MediaArtifactSchema = z.object({
  id: z.string(),
  kind: z.enum(['video', 'pdf', 'slides', 'image', 'web_preview']),
  title: z.string(),
  tooling: z.string(),
  outputPath: z.string(),
  previewUrl: z.string().optional(),
  durationSeconds: z.number().optional(),
  resolution: z.string().optional(),
  summary: z.string(),
  slides: z
    .array(
      z.object({
        index: z.number(),
        title: z.string(),
        bullets: z.array(z.string()),
        speakerNote: z.string(),
        imageUrl: z.string().optional(),
      })
    )
    .optional(),
  pdfSections: z
    .array(
      z.object({
        heading: z.string(),
        body: z.string(),
        metricLabel: z.string().optional(),
        metricValue: z.string().optional(),
      })
    )
    .optional(),
});
export type MediaArtifact = z.infer<typeof MediaArtifactSchema>;

export const McpServerConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  transport: z.enum(['stdio', 'sse', 'streamable_http']),
  endpoint: z.string(),
  readEnabled: z.boolean(),
  writeEnabled: z.boolean(),
  writeRequiresHitl: z.boolean(),
  connected: z.boolean(),
  scopes: z.array(z.string()),
  lastInvokedAt: z.string().optional(),
});
export type McpServerConfig = z.infer<typeof McpServerConfigSchema>;

export const BillingLedgerEntrySchema = z.object({
  id: z.string(),
  taskId: z.string(),
  timestamp: z.string(),
  chargeType: z.enum(['llm_tokens', 'vm_ephemeral', 'vm_persistent', 'media_gateway']),
  modelOrResource: z.string(),
  promptTokens: z.number().int().nonnegative().default(0),
  completionTokens: z.number().int().nonnegative().default(0),
  cachedTokens: z.number().int().nonnegative().default(0),
  computeSeconds: z.number().nonnegative().default(0),
  amountUsd: z.number().nonnegative(),
});
export type BillingLedgerEntry = z.infer<typeof BillingLedgerEntrySchema>;

export const CronJobConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  cronExpression: z.string(),
  timezone: z.string(),
  concurrencyPolicy: ConcurrencyPolicySchema,
  performanceMode: PerformanceModeSchema,
  computeMode: ComputeModeSchema,
  prompt: z.string(),
  enabled: z.boolean(),
  lastRunAt: z.string(),
  nextRunAt: z.string(),
});
export type CronJobConfig = z.infer<typeof CronJobConfigSchema>;

export const AgentEnginePresetSchema = z.enum([
  'google_ship_all_in_one',
  'openhands_codeact',
  'aider_repo_map',
  'cline_hitl_shell',
  'swe_agent_repair',
  'browser_media_studio',
]);
export type AgentEnginePreset = z.infer<typeof AgentEnginePresetSchema>;

export const ChatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  createdAt: z.string(),
  agentPreset: AgentEnginePresetSchema.optional(),
  relatedStepIds: z.array(z.string()).default([]),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const BrowserSessionStateSchema = z.object({
  vmId: z.string(),
  mode: ComputeModeSchema,
  displayResolution: z.string(),
  streamProtocol: z.enum(['webrtc', 'novnc']).default('webrtc'),
  currentUrl: z.string(),
  pageTitle: z.string(),
  takeoverActive: z.boolean(),
  profileEncrypted: z.boolean(),
  lastSnapshotId: z.string(),
  lastSnapshotAt: z.string(),
  domInspectors: z.array(
    z.object({
      id: z.string(),
      selector: z.string(),
      label: z.string(),
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
  ),
});
export type BrowserSessionState = z.infer<typeof BrowserSessionStateSchema>;

export const AgentTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  trigger: TaskTriggerEventSchema,
  state: WorkflowStateSchema,
  performanceMode: PerformanceModeSchema,
  computeMode: ComputeModeSchema,
  agentPreset: AgentEnginePresetSchema.default('google_ship_all_in_one'),
  createdAt: z.string(),
  updatedAt: z.string(),
  elapsedSeconds: z.number().nonnegative(),
  totalCostUsd: z.number().nonnegative(),
  budgetCapUsd: z.number().positive(),
  loopStrikeCount: z.number().int().nonnegative(),
  prUrl: z.string().optional(),
  plan: PlanDocumentSchema,
  steps: z.array(ExecutionStepSchema),
  chatMessages: z.array(ChatMessageSchema).default([]),
  files: z.array(WorkspaceFileSchema),
  diffs: z.array(FileDiffSchema),
  mediaArtifacts: z.array(MediaArtifactSchema),
  browserSession: BrowserSessionStateSchema,
  criticVerdict: z
    .object({
      passed: z.boolean(),
      summary: z.string(),
      checksRun: z.number().int().nonnegative(),
      checksPassed: z.number().int().nonnegative(),
      reproductionSteps: z.array(z.string()),
    })
    .optional(),
});
export type AgentTask = z.infer<typeof AgentTaskSchema>;
