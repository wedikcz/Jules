import { useCallback, useEffect, useState } from 'react';
import {
  AgentEnginePreset,
  AgentTask,
  BillingLedgerEntry,
  ComputeMode,
  CronJobConfig,
  McpServerConfig,
  PerformanceMode,
  TaskTriggerEvent,
  TriggerSource,
} from './core/contracts';
import { ArchitectureBlueprintView } from './components/ArchitectureBlueprintView';
import { AgentSwarmManager } from './components/AgentSwarmManager';
import { MemoryFabricInspector } from './components/MemoryFabricInspector';
import { WebhookManager } from './components/WebhookManager';
import { SovereignHitlModal } from './components/SovereignHitlModal';
import { AiStudioCodeModal } from './components/AiStudioCodeModal';
import { AiStudioConfigModal } from './components/AiStudioConfigModal';
import { LeftControlPanel } from './components/LeftControlPanel';
import { ManusMenuSidebar } from './components/ManusMenuSidebar';
import { McpSecurityBillingView } from './components/McpSecurityBillingView';
import { NewTaskModal } from './components/NewTaskModal';
import { RightViewport } from './components/RightViewport';
import { ActiveNavSection, TopBar } from './components/TopBar';
import { TriggersCronView } from './components/TriggersCronView';

interface EgressAuditItem {
  id: string;
  timestamp: string;
  target: string;
  allowed: boolean;
  ruleMatched: string;
  reason: string;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveNavSection>('workspace');
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string>('');
  const [mcpServers, setMcpServers] = useState<McpServerConfig[]>([]);
  const [crons, setCrons] = useState<CronJobConfig[]>([]);
  const [egressLogs, setEgressLogs] = useState<EgressAuditItem[]>([]);
  const [billingData, setBillingData] = useState<{
    summary: {
      totalUsd: number;
      llmUsd: number;
      vmUsd: number;
      mediaUsd: number;
      totalPromptTokens: number;
      totalCompletionTokens: number;
      totalCachedTokens: number;
      totalComputeSeconds: number;
      availableCreditsUsd: number;
      reservedCreditsUsd: number;
    };
    entries: BillingLedgerEntry[];
  }>({
    summary: {
      totalUsd: 0,
      llmUsd: 0,
      vmUsd: 0,
      mediaUsd: 0,
      totalPromptTokens: 0,
      totalCompletionTokens: 0,
      totalCachedTokens: 0,
      totalComputeSeconds: 0,
      availableCreditsUsd: 100,
      reservedCreditsUsd: 0,
    },
    entries: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [submittingHitl, setSubmittingHitl] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isSovereignHitlOpen, setIsSovereignHitlOpen] = useState(false);
  const [systemInstruction, setSystemInstruction] = useState(
    'You are an autonomous engineering orchestrator operating inside an isolated E2B microVM. Output structured CodeAct execution plans, unified diffs, and verification assertions.'
  );

  const refreshBilling = useCallback(async () => {
    const res = await fetch('/api/billing');
    if (res.ok) {
      const data = await res.json();
      setBillingData(data);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [tasksRes, mcpRes, cronsRes, egressRes, billRes] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/mcp'),
        fetch('/api/crons'),
        fetch('/api/security/egress'),
        fetch('/api/billing'),
      ]);
      if (!tasksRes.ok) throw new Error('Failed to load workspace tasks');
      const tasksJson = (await tasksRes.json()) as { tasks: AgentTask[] };
      const mcpJson = (await mcpRes.json()) as { servers: McpServerConfig[] };
      const cronsJson = (await cronsRes.json()) as { crons: CronJobConfig[] };
      const egressJson = (await egressRes.json()) as { logs: EgressAuditItem[] };
      const billJson = await billRes.json();

      setTasks(tasksJson.tasks);
      setActiveTaskId((prev) => prev || tasksJson.tasks[0]?.id || '');
      setMcpServers(mcpJson.servers);
      setCrons(cronsJson.crons);
      setEgressLogs(egressJson.logs);
      setBillingData(billJson);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach orchestration server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Subscribe to SSE updates for active task
  useEffect(() => {
    if (!activeTaskId) return;
    const source = new EventSource(`/api/tasks/${activeTaskId}/stream`);
    source.onmessage = (event) => {
      try {
        const updated = JSON.parse(event.data) as AgentTask;
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        void refreshBilling();
      } catch {
        // Ignore malformed SSE keepalive frames
      }
    };
    return () => {
      source.close();
    };
  }, [activeTaskId, refreshBilling]);

  const activeTask = tasks.find((t) => t.id === activeTaskId) || tasks[0];

  const handleHitlDecision = async (
    taskId: string,
    decision: 'approved' | 'edited' | 'rejected',
    updatedPlanMarkdown?: string,
    comment?: string
  ) => {
    setSubmittingHitl(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/hitl`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, updatedPlanMarkdown, comment }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to submit HITL decision');
      }
      const { task } = (await res.json()) as { task: AgentTask };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    } finally {
      setSubmittingHitl(false);
    }
  };

  const handleChangeMode = async (
    taskId: string,
    patch: {
      performanceMode?: PerformanceMode;
      computeMode?: ComputeMode;
      agentPreset?: AgentEnginePreset;
    }
  ) => {
    const res = await fetch(`/api/tasks/${taskId}/mode`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const { task } = (await res.json()) as { task: AgentTask };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  };

  const handleSendChat = async (taskId: string, content: string) => {
    setIsSendingChat(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        const { task } = (await res.json()) as { task: AgentTask };
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
        void refreshBilling();
      }
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || 'Failed to delete task');
    }
    setTasks((prev) => {
      const remaining = prev.filter((t) => t.id !== taskId);
      setActiveTaskId((current) =>
        current === taskId ? remaining[0]?.id || '' : current
      );
      return remaining;
    });
  };

  const handleToggleTakeControl = async (
    taskId: string,
    active: boolean,
    streamProtocol?: 'webrtc' | 'novnc'
  ) => {
    const res = await fetch(`/api/tasks/${taskId}/take-control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active, streamProtocol }),
    });
    if (res.ok) {
      const { task } = (await res.json()) as { task: AgentTask };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  };

  const handleNavigateBrowser = async (taskId: string, url: string) => {
    const res = await fetch(`/api/tasks/${taskId}/browser/navigate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (res.ok) {
      const { task } = (await res.json()) as { task: AgentTask };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  };

  const handleSnapshot = async (taskId: string) => {
    const res = await fetch(`/api/tasks/${taskId}/snapshot`, { method: 'POST' });
    if (res.ok) {
      const { task } = (await res.json()) as { task: AgentTask };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  };

  const handleIngestTrigger = async (payload: {
    source: TriggerSource;
    repository: string;
    branch: string;
    externalRefId: string;
    idempotencyKey: string;
    title: string;
    prompt: string;
    performanceMode: PerformanceMode;
    computeMode: ComputeMode;
  }) => {
    const res = await fetch('/api/triggers/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      accepted: boolean;
      duplicate: boolean;
      event: TaskTriggerEvent;
      task?: AgentTask;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Trigger ingestion error');
    }
    if (data.task) {
      setTasks((prev) => [data.task!, ...prev]);
      setActiveTaskId(data.task.id);
      void refreshBilling();
    }
    return {
      accepted: data.accepted,
      duplicate: data.duplicate,
      event: data.event,
      taskId: data.task?.id,
    };
  };

  const handleCreateTaskFromModal = async (input: {
    title: string;
    prompt: string;
    repository: string;
    branch: string;
    performanceMode: PerformanceMode;
    computeMode: ComputeMode;
  }) => {
    const res = await handleIngestTrigger({
      source: 'web_workspace',
      repository: input.repository,
      branch: input.branch,
      externalRefId: `WEB-${Date.now().toString(36)}`,
      idempotencyKey: `web_workspace:${Date.now()}`,
      title: input.title,
      prompt: input.prompt,
      performanceMode: input.performanceMode,
      computeMode: input.computeMode,
    });
    if (res.taskId) {
      setActiveTaskId(res.taskId);
      setActiveSection('workspace');
    }
  };

  const handleUpdateMcp = async (
    id: string,
    patch: Partial<Pick<McpServerConfig, 'readEnabled' | 'writeEnabled' | 'writeRequiresHitl'>>
  ) => {
    const res = await fetch(`/api/mcp/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const { server } = (await res.json()) as { server: McpServerConfig };
      setMcpServers((prev) => prev.map((s) => (s.id === server.id ? server : s)));
    }
  };

  const handleToggleCron = async (id: string) => {
    const res = await fetch(`/api/crons/${id}/toggle`, { method: 'POST' });
    if (res.ok) {
      const { cron } = (await res.json()) as { cron: CronJobConfig };
      setCrons((prev) => prev.map((c) => (c.id === cron.id ? cron : c)));
    }
  };

  const handleTestEgress = async (target: string) => {
    const res = await fetch('/api/security/egress-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
    if (res.ok) {
      const { audit } = (await res.json()) as { audit: EgressAuditItem };
      setEgressLogs((prev) => [audit, ...prev]);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenNewTask={() => setNewTaskOpen(true)}
        onOpenAiStudioConfig={() => setIsConfigModalOpen(true)}
        onOpenGetCode={() => setIsCodeModalOpen(true)}
      />

      {/* Mobile Secondary Navigation Strip */}
      <nav
        aria-label="Mobile section navigation"
        className="md:hidden grid grid-cols-4 gap-1 px-3 py-2 bg-white border-b border-slate-200"
      >
        {(
          [
            { id: 'workspace', label: 'Workspace' },
            { id: 'triggers', label: 'Triggers' },
            { id: 'security', label: 'Security' },
            { id: 'architecture', label: 'Blueprint' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveSection(item.id)}
            className={`px-2 py-1.5 text-xs font-medium rounded-md text-center truncate ${
              activeSection === item.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="flex-1">
        {loading ? (
          <div className="p-6 max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-4">
            <div className="h-[600px] bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-[600px] bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : loadError ? (
          <div className="p-8 max-w-lg mx-auto mt-12 bg-white border border-red-200 rounded-xl space-y-3">
            <h1 className="font-display text-base font-bold text-slate-900">
              Orchestrator Connection Failed
            </h1>
            <p className="text-xs text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
            >
              Retry Connection
            </button>
          </div>
        ) : activeSection === 'workspace' && activeTask ? (
          <div className="p-3 lg:p-4 max-w-[1680px] mx-auto flex flex-col lg:flex-row gap-3 lg:gap-4 items-stretch">
            <ManusMenuSidebar
              tasks={tasks}
              activeTaskId={activeTask.id}
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              onSelectTask={setActiveTaskId}
              onDeleteTask={handleDeleteTask}
              onOpenNewTask={() => setNewTaskOpen(true)}
              activePreset={activeTask.agentPreset || 'google_ship_all_in_one'}
              onSelectPreset={(preset) => handleChangeMode(activeTask.id, { agentPreset: preset })}
            />
            <div className="flex-1 min-w-0 grid grid-cols-1 xl:grid-cols-2 gap-3 lg:gap-4 items-stretch">
              <LeftControlPanel
                key={activeTask.id}
                activeTask={activeTask}
                tasks={tasks}
                onSelectTask={setActiveTaskId}
                onDeleteTask={handleDeleteTask}
                onOpenNewTask={() => setNewTaskOpen(true)}
                onHitlDecision={handleHitlDecision}
                onChangeMode={handleChangeMode}
                onSendChat={handleSendChat}
                isSubmittingHitl={submittingHitl}
                isSendingChat={isSendingChat}
              />
              <RightViewport
                key={`vp-${activeTask.id}`}
                task={activeTask}
                onToggleTakeControl={handleToggleTakeControl}
                onNavigateBrowser={handleNavigateBrowser}
                onSnapshot={handleSnapshot}
                onSubmitReview={handleSendChat}
              />
            </div>
          </div>
        ) : activeSection === 'workspace' ? (
          <div className="p-8 max-w-lg mx-auto mt-12 bg-white border border-slate-200 rounded-xl text-center space-y-3">
            <h1 className="font-display text-base font-bold text-slate-900">
              No Active Tasks in Workspace
            </h1>
            <p className="text-xs text-slate-600">
              Dispatch a new autonomous engineering or multimedia task to provision an isolated sandbox.
            </p>
            <button
              type="button"
              onClick={() => setNewTaskOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Create First Task
            </button>
          </div>
        ) : activeSection === 'swarm' && activeTask ? (
          <div className="p-4 max-w-[1440px] mx-auto">
            <AgentSwarmManager
              activeTask={activeTask}
              tasks={tasks}
              onDispatchSwarm={async (cfg) => {
                await handleIngestTrigger({
                  source: 'web_workspace',
                  repository: activeTask.trigger.repository || 'acme-corp/swarm-orchestrator',
                  branch: activeTask.trigger.branch || 'main',
                  externalRefId: `SWARM-${Date.now().toString(36)}`,
                  idempotencyKey: `swarm:${Date.now()}`,
                  title: `Swarm: ${cfg.topic}`,
                  prompt: `Dispatching ${cfg.agentCount}-agent swarm using ${cfg.topology} topology for objective: ${cfg.topic}`,
                  performanceMode: cfg.performanceMode,
                  computeMode: activeTask.computeMode,
                });
              }}
            />
          </div>
        ) : activeSection === 'memory' ? (
          <div className="p-4 max-w-[1440px] mx-auto">
            <MemoryFabricInspector />
          </div>
        ) : activeSection === 'webhooks' ? (
          <div className="p-4 max-w-[1440px] mx-auto">
            <WebhookManager
              onTriggerTestWebhook={async (whId) => {
                await handleIngestTrigger({
                  source: 'webhook_slack',
                  repository: 'acme-corp/webhook-integration',
                  branch: 'main',
                  externalRefId: `WH-${whId}-${Date.now().toString(36)}`,
                  idempotencyKey: `wh_test:${Date.now()}`,
                  title: `Webhook Test Run (${whId})`,
                  prompt: 'Simulated inbound webhook trigger verified via HMAC SHA-256 signature.',
                  performanceMode: 'standard',
                  computeMode: 'ephemeral',
                });
              }}
            />
          </div>
        ) : activeSection === 'triggers' ? (
          <TriggersCronView
            crons={crons}
            onToggleCron={handleToggleCron}
            onIngestTrigger={handleIngestTrigger}
            onOpenTaskInWorkspace={(id) => {
              setActiveTaskId(id);
              setActiveSection('workspace');
            }}
          />
        ) : activeSection === 'security' ? (
          <McpSecurityBillingView
            mcpServers={mcpServers}
            onUpdateMcp={handleUpdateMcp}
            egressLogs={egressLogs}
            onTestEgress={handleTestEgress}
            billingSummary={billingData.summary}
            billingEntries={billingData.entries}
          />
        ) : (
          <ArchitectureBlueprintView />
        )}
      </main>

      <NewTaskModal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        onCreateTask={handleCreateTaskFromModal}
      />

      {activeTask && (
        <>
          <AiStudioCodeModal
            open={isCodeModalOpen}
            onClose={() => setIsCodeModalOpen(false)}
            task={activeTask}
          />
          <AiStudioConfigModal
            open={isConfigModalOpen}
            onClose={() => setIsConfigModalOpen(false)}
            performanceMode={activeTask.performanceMode}
            onChangeMode={(mode) => handleChangeMode(activeTask.id, { performanceMode: mode })}
            systemInstruction={systemInstruction}
            onSaveSystemInstruction={setSystemInstruction}
          />
          <SovereignHitlModal
            open={isSovereignHitlOpen}
            onClose={() => setIsSovereignHitlOpen(false)}
            task={activeTask}
            onAuthorize={async (taskId, note) => {
              await handleHitlDecision(taskId, 'approved', undefined, note);
            }}
            onReject={async (taskId, reason) => {
              await handleHitlDecision(taskId, 'rejected', undefined, reason);
            }}
          />
        </>
      )}
    </div>
  );
}
