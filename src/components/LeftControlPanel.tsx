import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  Edit3,
  FileCode2,
  GitBranch,
  Globe,
  Layers,
  ListFilter,
  MessageSquare,
  Play,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trash2,
  Video,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AgentTask,
  ComputeMode,
  ExecutionStep,
  PerformanceMode,
  StepCategory,
} from '../core/contracts';
import { OPEN_SOURCE_AGENT_PROFILES } from '../core/platformArchitecture';

export type TaskSortBy = 'createdAt' | 'status' | 'performanceMode';

interface LeftControlPanelProps {
  activeTask: AgentTask;
  tasks?: AgentTask[];
  onSelectTask?: (taskId: string) => void;
  onDeleteTask?: (taskId: string) => Promise<void>;
  onOpenNewTask?: () => void;
  onHitlDecision: (
    taskId: string,
    decision: 'approved' | 'edited' | 'rejected',
    updatedPlanMarkdown?: string,
    comment?: string
  ) => Promise<void>;
  onChangeMode: (
    taskId: string,
    patch: { performanceMode?: PerformanceMode; computeMode?: ComputeMode }
  ) => Promise<void>;
  onSendChat: (taskId: string, content: string) => Promise<void>;
  isSubmittingHitl: boolean;
  isSendingChat: boolean;
}

const MODE_RANK: Record<PerformanceMode, number> = {
  max: 3,
  standard: 2,
  lite: 1,
};

const STATE_LABELS: Record<AgentTask['state'], { text: string; tone: string }> = {
  QUEUED: { text: 'Queued', tone: 'text-slate-600' },
  PLANNING: { text: 'Planning AST', tone: 'text-blue-700' },
  AWAITING_HITL: { text: 'Awaiting Approval', tone: 'text-amber-700' },
  EXECUTING: { text: 'Executing CodeAct', tone: 'text-blue-700' },
  WIDE_RESEARCH: { text: 'Wide Research', tone: 'text-blue-700' },
  VERIFYING: { text: 'Critic Verifying', tone: 'text-amber-700' },
  HIBERNATED: { text: 'Hibernated', tone: 'text-slate-600' },
  COMPLETED: { text: 'Completed', tone: 'text-emerald-700' },
  FAILED: { text: 'Failed', tone: 'text-red-700' },
};

function getCategoryIcon(category: StepCategory) {
  switch (category) {
    case 'planning':
      return FileCode2;
    case 'thinking':
      return ShieldAlert;
    case 'bash':
      return Terminal;
    case 'browser':
      return Globe;
    case 'sub_agents':
      return Layers;
    case 'critic':
      return CheckCircle2;
    case 'media':
      return Video;
  }
}

function getStepStatusLabel(status: ExecutionStep['status']) {
  switch (status) {
    case 'completed':
      return { text: 'Passed', color: 'text-emerald-700' };
    case 'running':
      return { text: 'Running', color: 'text-blue-700' };
    case 'awaiting_approval':
      return { text: 'Paused', color: 'text-amber-700' };
    case 'failed':
      return { text: 'Failed', color: 'text-red-700' };
    case 'circuit_broken':
      return { text: 'Circuit Broken', color: 'text-red-700' };
    default:
      return { text: 'Pending', color: 'text-slate-500' };
  }
}

const QUICK_PROMPTS = [
  'Run Critic tests',
  'Summarize PR diff',
  'Check live browser',
];

export const LeftControlPanel: React.FC<LeftControlPanelProps> = ({
  activeTask,
  tasks,
  onSelectTask,
  onDeleteTask,
  onOpenNewTask,
  onHitlDecision,
  onChangeMode,
  onSendChat,
  isSubmittingHitl,
  isSendingChat,
}) => {
  const [panelTab, setPanelTab] = useState<'chat' | 'taskList'>('chat');
  const [taskSearch, setTaskSearch] = useState('');
  const [taskSortBy, setTaskSortBy] = useState<TaskSortBy>('createdAt');
  const [statusFilter, setStatusFilter] = useState<'all' | AgentTask['state']>('all');
  const [localTasks, setLocalTasks] = useState<AgentTask[]>(
    tasks && tasks.length > 0 ? tasks : [activeTask]
  );
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (tasks && tasks.length > 0) {
      setLocalTasks(tasks);
    }
  }, [tasks]);

  const handleDeleteTask = async (taskId: string) => {
    setDeletingTaskId(taskId);
    try {
      await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    } catch {
      // Ignore network errors
    }
    setLocalTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (onDeleteTask) {
      await onDeleteTask(taskId);
    }
    setDeletingTaskId(null);
  };

  const normalizedSearch = taskSearch.trim().toLowerCase();
  const filteredSortedTasks = localTasks
    .filter((t) => {
      if (statusFilter !== 'all' && t.state !== statusFilter) return false;
      if (!normalizedSearch) return true;
      const inTitle = t.title.toLowerCase().includes(normalizedSearch);
      const inRepo = (t.trigger.repository || '').toLowerCase().includes(normalizedSearch);
      return inTitle || inRepo;
    })
    .sort((a, b) => {
      if (taskSortBy === 'status') {
        return a.state.localeCompare(b.state);
      }
      if (taskSortBy === 'performanceMode') {
        return MODE_RANK[b.performanceMode] - MODE_RANK[a.performanceMode];
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (activeTask.steps[0]) initial[activeTask.steps[0].id] = true;
    return initial;
  });
  const [editingPlan, setEditingPlan] = useState(false);
  const [planDraft, setPlanDraft] = useState(activeTask.plan.planMarkdown);
  const [hitlComment, setHitlComment] = useState('');
  const [stepFilter, setStepFilter] = useState<'all' | StepCategory>('all');
  const [chatInput, setChatInput] = useState('');

  const toggleStep = (id: string) => {
    setExpandedStepIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const stateMeta = STATE_LABELS[activeTask.state];
  const filteredSteps =
    stepFilter === 'all'
      ? activeTask.steps
      : activeTask.steps.filter((s) => s.category === stepFilter);

  const activeProfile =
    OPEN_SOURCE_AGENT_PROFILES.find((p) => p.id === activeTask.agentPreset) ||
    OPEN_SOURCE_AGENT_PROFILES[0];

  const messages =
    activeTask.chatMessages && activeTask.chatMessages.length > 0
      ? activeTask.chatMessages
      : [
          {
            id: `${activeTask.id}-prompt`,
            role: 'user' as const,
            content: activeTask.trigger.prompt,
            createdAt: activeTask.createdAt,
            relatedStepIds: [],
          },
        ];

  const handleOpenEdit = () => {
    setPlanDraft(activeTask.plan.planMarkdown);
    setEditingPlan(true);
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || isSendingChat) return;
    setChatInput('');
    await onSendChat(activeTask.id, trimmed);
  };

  return (
    <section
      aria-label="Manus Chat and Execution Stream"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden lg:h-[calc(100vh-5.5rem)]"
    >
      {/* Top Segmented Navigation: Chat vs Tasks List */}
      <div className="px-4 py-2 border-b border-slate-200 bg-white flex items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setPanelTab('chat')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              panelTab === 'chat'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            Chat & Stream
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('taskList')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              panelTab === 'taskList'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5" aria-hidden="true" />
            Tasks List ({localTasks.length})
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 rounded-md">
            <Sparkles className="w-3 h-3 text-emerald-600" aria-hidden="true" />
            Zero-Key Free
          </span>
          {onOpenNewTask && (
            <button
              type="button"
              onClick={onOpenNewTask}
              title="New Task"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New
            </button>
          )}
        </div>
      </div>

      {panelTab === 'taskList' ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Search, Sort Dropdown & Filter Bar */}
          <div className="p-3 border-b border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Filter tasks by title or repository"
                  placeholder="Filter tasks by title or repository..."
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  className="w-full text-xs bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <label htmlFor="left-panel-sort" className="text-xs text-slate-500 font-medium whitespace-nowrap">
                  Sort by
                </label>
                <select
                  id="left-panel-sort"
                  aria-label="Sort tasks"
                  value={taskSortBy}
                  onChange={(e) => setTaskSortBy(e.target.value as TaskSortBy)}
                  className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
                >
                  <option value="createdAt">Created At</option>
                  <option value="status">Status</option>
                  <option value="performanceMode">Performance Mode</option>
                </select>
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {[
                { id: 'all', label: `All (${localTasks.length})` },
                {
                  id: 'AWAITING_HITL',
                  label: `Needs Approval (${localTasks.filter((t) => t.state === 'AWAITING_HITL').length})`,
                },
                {
                  id: 'EXECUTING',
                  label: `Running (${localTasks.filter((t) => t.state === 'EXECUTING' || t.state === 'PLANNING').length})`,
                },
                {
                  id: 'COMPLETED',
                  label: `Completed (${localTasks.filter((t) => t.state === 'COMPLETED').length})`,
                },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id as typeof statusFilter)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md whitespace-nowrap transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Task List Items */}
          <div role="region" aria-label="Tasks list" className="flex-1 overflow-y-auto p-3 space-y-2">
            {filteredSortedTasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <p>No tasks matching current filter.</p>
                {taskSearch && (
                  <button
                    type="button"
                    onClick={() => setTaskSearch('')}
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Clear search filter
                  </button>
                )}
              </div>
            ) : (
              filteredSortedTasks.map((t) => {
                const isActive = t.id === activeTask.id;
                const status = STATE_LABELS[t.state] || { text: t.state, tone: 'text-slate-600' };
                const isDeleting = deletingTaskId === t.id;

                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      onSelectTask?.(t.id);
                      setPanelTab('chat');
                    }}
                    className={`group flex items-start justify-between gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-50/60 border-blue-500 shadow-xs ring-1 ring-blue-500/20'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-semibold ${status.tone}`}>
                          {status.text}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-600">
                          {t.performanceMode}
                        </span>
                        {t.computeMode === 'persistent' && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded font-medium">
                            Cloud PC
                          </span>
                        )}
                        {isActive && (
                          <span className="ml-auto text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                            ACTIVE
                          </span>
                        )}
                      </div>

                      <div className="font-semibold text-xs text-slate-900 leading-snug line-clamp-2">
                        {t.title}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 font-mono">
                        {t.trigger.repository && (
                          <span className="flex items-center gap-1 text-slate-700">
                            <GitBranch className="w-3 h-3 text-slate-400" aria-hidden="true" />
                            {t.trigger.repository}
                            {t.trigger.branch ? `@${t.trigger.branch}` : ''}
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{t.elapsedSeconds.toFixed(1)}s</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-800">${t.totalCostUsd.toFixed(4)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        aria-label={`Delete Task '${t.title}'`}
                        title="Delete Task"
                        disabled={isDeleting}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteTask(t.id);
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Zero-Key Free Engine Explanation Card */}
          <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                <strong>Zero-Key Engine:</strong> 100% Free · No Paid API Keys · Local MicroVM Sandboxes
              </span>
            </div>
            {onOpenNewTask && (
              <button
                type="button"
                onClick={onOpenNewTask}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                New Task
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Conversation Header */}
          <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5 shrink-0">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-base font-bold text-slate-900 leading-snug">
                    {activeTask.title}
                  </h1>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {activeProfile.name} · {activeProfile.inspiredBy}
                  </div>
                </div>

                {/* Quick Task Switcher Dropdown */}
                {localTasks.length > 1 && (
                  <div className="shrink-0 flex items-center gap-1.5">
                    <label htmlFor="quick-task-select" className="sr-only">
                      Switch task
                    </label>
                    <select
                      id="quick-task-select"
                      aria-label="Switch task"
                      value={activeTask.id}
                      onChange={(e) => onSelectTask?.(e.target.value)}
                      className="text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-600 max-w-[140px] sm:max-w-[180px] truncate cursor-pointer"
                    >
                      {localTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Model performance tier"
                  className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
                >
              {(['lite', 'standard', 'max'] as PerformanceMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeMode(activeTask.id, { performanceMode: mode })}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    activeTask.performanceMode === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Compute sandbox mode"
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
            >
              {(['ephemeral', 'persistent'] as ComputeMode[]).map((cm) => (
                <button
                  key={cm}
                  type="button"
                  onClick={() => onChangeMode(activeTask.id, { computeMode: cm })}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    activeTask.computeMode === cm
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Cpu className="w-3 h-3" aria-hidden="true" />
                  {cm === 'ephemeral' ? 'Ephemeral' : 'Cloud PC'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Metadata Row */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className={`font-semibold ${stateMeta.tone}`}>{stateMeta.text}</span>
          <span aria-hidden="true">·</span>
          <span>{activeTask.trigger.source.replace(/_/g, ' ')}</span>
          {activeTask.trigger.repository && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                <GitBranch className="w-3 h-3" aria-hidden="true" />
                {activeTask.trigger.repository}
                {activeTask.trigger.branch ? `@${activeTask.trigger.branch}` : ''}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700">
            <Clock className="w-3 h-3" aria-hidden="true" />
            {activeTask.elapsedSeconds.toFixed(1)}s
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            ${activeTask.totalCostUsd.toFixed(4)}
          </span>
        </div>
      </div>

      {/* Scrollable Manus Chat Thread + Plan + Execution Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Conversation Messages */}
        <div className="space-y-3" aria-label="Agent conversation history">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-800 border border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1 text-[10px] opacity-75">
                  <span className="font-semibold">
                    {msg.role === 'user' ? 'You' : activeProfile.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Cascade Plan & HITL Gate */}
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Execution Plan & Checklist
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Est. ${activeTask.plan.estimatedCostUsd.toFixed(2)}
            </span>
          </div>

          {activeTask.plan.riskTriggers.length > 0 && (
            <div className="space-y-1.5 border border-amber-200 bg-amber-50 rounded-md p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                Human-in-the-Loop Risk Triggers
              </div>
              {activeTask.plan.riskTriggers.map((risk) => (
                <p key={risk.id} className="text-xs text-amber-800">
                  <span className="font-mono font-semibold uppercase">{risk.severity}</span> ·{' '}
                  {risk.reason}
                </p>
              ))}
            </div>
          )}

          {editingPlan ? (
            <div className="space-y-2">
              <label htmlFor="plan-editor" className="block text-xs font-medium text-slate-700">
                Edit plan.md before resuming execution
              </label>
              <textarea
                id="plan-editor"
                value={planDraft}
                onChange={(e) => setPlanDraft(e.target.value)}
                rows={6}
                className="w-full font-mono text-xs bg-white border border-slate-300 rounded-md p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSubmittingHitl}
                  onClick={async () => {
                    await onHitlDecision(activeTask.id, 'edited', planDraft, 'Plan edited by operator');
                    setEditingPlan(false);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  Save & Approve Plan
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPlan(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {activeTask.plan.todoItems.map((todo) => (
                <li key={todo.id} className="flex items-start gap-2 text-xs">
                  {todo.status === 'done' ? (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : todo.status === 'blocked' ? (
                    <XCircle
                      className="w-3.5 h-3.5 text-red-600 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-slate-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={
                      todo.status === 'done' ? 'text-slate-500 line-through' : 'text-slate-800'
                    }
                  >
                    {todo.title}
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-slate-400 shrink-0">
                    {todo.ownerRole}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {activeTask.state === 'AWAITING_HITL' && !editingPlan && (
            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              <input
                type="text"
                aria-label="Approval note or rejection reason"
                placeholder="Optional operator note for audit log..."
                value={hitlComment}
                onChange={(e) => setHitlComment(e.target.value)}
                className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSubmittingHitl}
                  onClick={() => onHitlDecision(activeTask.id, 'approved', undefined, hitlComment)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-md hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3 h-3" aria-hidden="true" />
                  Approve
                </button>
                <button
                  type="button"
                  disabled={isSubmittingHitl}
                  onClick={handleOpenEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Edit3 className="w-3 h-3" aria-hidden="true" />
                  Edit Plan
                </button>
                <button
                  type="button"
                  disabled={isSubmittingHitl}
                  onClick={() =>
                    onHitlDecision(
                      activeTask.id,
                      'rejected',
                      undefined,
                      hitlComment || 'Rejected by operator'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <XCircle className="w-3 h-3" aria-hidden="true" />
                  Reject
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Autonomous Action Tree */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Execution Stream ({filteredSteps.length})
            </h2>
            <select
              aria-label="Filter execution steps"
              value={stepFilter}
              onChange={(e) => setStepFilter(e.target.value as 'all' | StepCategory)}
              className="text-xs bg-white border border-slate-200 rounded-md px-2 py-1 text-slate-700"
            >
              <option value="all">All steps</option>
              <option value="planning">Planning</option>
              <option value="bash">CodeAct / Bash</option>
              <option value="sub_agents">Wide Research</option>
              <option value="media">Media Studio</option>
              <option value="critic">Critic Verifier</option>
            </select>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
            {filteredSteps.map((step) => {
              const Icon = getCategoryIcon(step.category);
              const isOpen = Boolean(expandedStepIds[step.id]);
              const statusLabel = getStepStatusLabel(step.status);

              return (
                <div key={step.id} className="p-3">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleStep(step.id)}
                    className="w-full flex items-start justify-between gap-2 text-left"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <Icon className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 leading-snug">
                          {step.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
                          <span className={`font-medium ${statusLabel.color}`}>
                            {statusLabel.text}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{step.modelUsed}</span>
                          {step.subAgentCount ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {step.subAgentCount} workers
                              </span>
                            </>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {(step.durationMs / 1000).toFixed(2)}s
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">${step.costUsd.toFixed(4)}</span>
                        </div>
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-2.5 pl-6 space-y-1.5">
                      {step.logFilePath && (
                        <div className="text-[11px] font-mono text-slate-500">
                          Offloaded log: {step.logFilePath}
                        </div>
                      )}
                      <pre className="text-[11px] font-mono bg-slate-900 text-slate-100 rounded-md p-2.5 overflow-x-auto leading-relaxed">
                        {step.logTail}
                      </pre>
                      {(step.promptTokens > 0 || step.completionTokens > 0) && (
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          Tokens: {step.promptTokens.toLocaleString()} prompt ({step.cachedTokens.toLocaleString()} cached) · {step.completionTokens.toLocaleString()} completion
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Manus-Style Bottom Chat Composer */}
      <form
        onSubmit={handleChatSubmit}
        className="p-3 border-t border-slate-200 bg-slate-50/80 space-y-2 shrink-0"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setChatInput(q)}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Chat with autonomous agent"
            placeholder="Message agent to steer CodeAct, inspect files, or verify browser..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            disabled={isSendingChat}
            className="flex-1 text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isSendingChat || !chatInput.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            {isSendingChat ? 'Sending...' : 'Send'}
          </button>
        </div>
      </form>
    </>
  )}
</section>
  );
};
