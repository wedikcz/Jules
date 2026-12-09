import React, { useState } from 'react';
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  Download,
  Layers,
  MessageSquarePlus,
  Search,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  Webhook,
} from 'lucide-react';
import { AgentEnginePreset, AgentTask, PerformanceMode } from '../core/contracts';
import { OPEN_SOURCE_AGENT_PROFILES } from '../core/platformArchitecture';
import { ActiveNavSection } from './TopBar';

export type TaskSortBy = 'createdAt' | 'status' | 'performanceMode';

interface ManusMenuSidebarProps {
  tasks: AgentTask[];
  activeTaskId: string;
  activeSection: ActiveNavSection;
  onSelectSection: (section: ActiveNavSection) => void;
  onSelectTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => Promise<void>;
  onOpenNewTask: () => void;
  onSelectPreset: (preset: AgentEnginePreset) => Promise<void>;
  activePreset: AgentEnginePreset;
}

const STATE_LABELS: Record<AgentTask['state'], { text: string; tone: string }> = {
  QUEUED: { text: 'Queued', tone: 'text-slate-600' },
  PLANNING: { text: 'Planning', tone: 'text-blue-700' },
  AWAITING_HITL: { text: 'Needs Approval', tone: 'text-amber-700' },
  EXECUTING: { text: 'Running', tone: 'text-blue-700' },
  WIDE_RESEARCH: { text: 'Wide Research', tone: 'text-blue-700' },
  VERIFYING: { text: 'Verifying', tone: 'text-amber-700' },
  HIBERNATED: { text: 'Hibernated', tone: 'text-slate-600' },
  COMPLETED: { text: 'Completed', tone: 'text-emerald-700' },
  FAILED: { text: 'Failed', tone: 'text-red-700' },
};

const MODE_RANK: Record<PerformanceMode, number> = {
  max: 3,
  standard: 2,
  lite: 1,
};

export const ManusMenuSidebar: React.FC<ManusMenuSidebarProps> = ({
  tasks,
  activeTaskId,
  activeSection,
  onSelectSection,
  onSelectTask,
  onDeleteTask,
  onOpenNewTask,
  onSelectPreset,
  activePreset,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<TaskSortBy>('createdAt');
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const activeTask = tasks.find((t) => t.id === activeTaskId) || tasks[0];

  const handleCopySummary = async () => {
    if (!activeTask) return;
    const summary = `# ${activeTask.title}\nState: ${activeTask.state}\nBranch: ${activeTask.trigger.repository}@${activeTask.trigger.branch}\nCost: $${activeTask.totalCostUsd.toFixed(4)}\n\nPrompt:\n${activeTask.trigger.prompt}\n\nPlan:\n${activeTask.plan.planMarkdown}`;
    await navigator.clipboard.writeText(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleTasks = tasks
    .filter((t) => {
      if (!normalizedQuery) return true;
      const inTitle = t.title.toLowerCase().includes(normalizedQuery);
      const inRepo = (t.trigger.repository || '').toLowerCase().includes(normalizedQuery);
      return inTitle || inRepo;
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === 'status') {
        return a.state.localeCompare(b.state);
      }
      if (sortBy === 'performanceMode') {
        return MODE_RANK[b.performanceMode] - MODE_RANK[a.performanceMode];
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  if (collapsed) {
    return (
      <aside
        aria-label="Task menu"
        className="hidden lg:flex flex-col items-center py-3 gap-3 w-13 bg-white border border-slate-200 rounded-xl shrink-0"
      >
        <button
          type="button"
          aria-label="Expand menu"
          title="Expand menu"
          onClick={() => setCollapsed(false)}
          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="New task from menu"
          title="New task"
          onClick={onOpenNewTask}
          className="p-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
        >
          <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Task menu"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden lg:w-[272px] lg:h-[calc(100vh-5.5rem)] shrink-0"
    >
      {/* Zero-Key Free Engine Badge */}
      <div className="px-3 py-1.5 border-b border-emerald-100 bg-emerald-50/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span>Manus Zero-Key Free Mode</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-700 font-medium bg-emerald-100/70 px-1.5 py-0.2 rounded">
          $0.00
        </span>
      </div>

      {/* Top Action Bar */}
      <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenNewTask}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
          New Agent Chat
        </button>
        <button
          type="button"
          aria-label="Collapse menu"
          title="Collapse menu"
          onClick={() => setCollapsed(true)}
          className="hidden lg:inline-flex p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Search & Sort Controls */}
      <div className="p-3 border-b border-slate-200 space-y-2">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Filter tasks by title or repository"
            placeholder="Search title or repo..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="task-sort-select" className="text-[11px] font-medium text-slate-500 shrink-0">
            Sort by
          </label>
          <select
            id="task-sort-select"
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSortBy)}
            className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="createdAt">Created At</option>
            <option value="status">Status</option>
            <option value="performanceMode">Performance Mode</option>
          </select>
        </div>
      </div>

      {/* Tasks History List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        <div className="p-2">
          <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Sessions ({visibleTasks.length})</span>
            {activeTask && (
              <button
                type="button"
                onClick={handleCopySummary}
                title="Copy active task summary"
                className="inline-flex items-center gap-1 text-[10px] font-normal text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3" aria-hidden="true" />
                    Share
                  </>
                )}
              </button>
            )}
          </div>
          <div
            role="region"
            aria-label="Tasks list"
            className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/40"
          >
            {visibleTasks.length === 0 ? (
              <div className="p-3 text-xs text-slate-500 flex items-center justify-between gap-2">
                <span>No matching tasks found.</span>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-blue-600 font-medium hover:underline"
                  >
                    Clear filter
                  </button>
                )}
              </div>
            ) : (
              visibleTasks.map((t) => {
                const isSelected = t.id === activeTaskId;
                const tMeta = STATE_LABELS[t.state];
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-2 transition-colors ${
                      isSelected ? 'bg-blue-50/90' : 'hover:bg-slate-100/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSection('workspace');
                        onSelectTask(t.id);
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div
                        className={`text-xs truncate ${
                          isSelected ? 'font-semibold text-blue-950' : 'font-medium text-slate-800'
                        }`}
                      >
                        {t.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate mt-0.5">
                        <span className={tMeta.tone}>{tMeta.text}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{t.performanceMode}</span>
                        {t.trigger.repository && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono truncate">{t.trigger.repository}</span>
                          </>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Delete Task '${t.title}'`}
                      title="Delete Task"
                      disabled={deletingTaskId === t.id}
                      onClick={async () => {
                        setDeletingTaskId(t.id);
                        try {
                          await onDeleteTask(t.id);
                        } finally {
                          setDeletingTaskId(null);
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-40 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Open-Source AI Agent & Google AI Modes */}
        <div className="p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Bot className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            Agent Engines (OSS + Google AI)
          </div>
          <div className="space-y-1" role="group" aria-label="Agent engine presets">
            {OPEN_SOURCE_AGENT_PROFILES.map((profile) => {
              const selected = activePreset === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectPreset(profile.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition-colors ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-medium truncate">{profile.name}</div>
                  <div
                    className={`text-[10px] truncate ${
                      selected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {profile.inspiredBy}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Quick Menu Shortcuts */}
      <div className="p-2.5 border-t border-slate-200 bg-slate-50/60 space-y-1">
        {(
          [
            { id: 'triggers', label: 'Triggers & Cron', icon: Webhook },
            { id: 'security', label: 'MCP & Egress', icon: Shield },
            { id: 'architecture', label: 'Workflow & E2B Specs', icon: Layers },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              <Cpu className="w-3 h-3 ml-auto opacity-0" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </aside>
  );
};
