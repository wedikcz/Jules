import React from 'react';
import { Plus, SlidersHorizontal, Terminal } from 'lucide-react';

export type ActiveNavSection =
  | 'workspace'
  | 'triggers'
  | 'security'
  | 'architecture'
  | 'swarm'
  | 'memory'
  | 'webhooks';

interface TopBarProps {
  activeSection: ActiveNavSection;
  onSelectSection: (section: ActiveNavSection) => void;
  onOpenNewTask: () => void;
  onOpenAiStudioConfig?: () => void;
  onOpenGetCode?: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveNavSection; label: string }> = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'triggers', label: 'Triggers & Cron' },
  { id: 'swarm', label: 'Agent Swarm' },
  { id: 'memory', label: 'Memory Fabric' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'security', label: 'MCP & Security' },
  { id: 'architecture', label: 'Architecture' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onOpenNewTask,
  onOpenAiStudioConfig,
  onOpenGetCode,
}) => {
  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8 shrink-0">
      <a
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          onSelectSection('workspace');
        }}
        className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
      >
        Manus × Jules × Studio
      </a>

      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                isActive
                  ? 'text-slate-900 border-blue-600'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 shrink-0">
        {onOpenAiStudioConfig && (
          <button
            type="button"
            onClick={onOpenAiStudioConfig}
            title="Google AI Studio Model & System Settings"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
            <span className="hidden sm:inline">AI Studio Config</span>
          </button>
        )}

        {onOpenGetCode && (
          <button
            type="button"
            onClick={onOpenGetCode}
            title="Export Code (Google AI Studio SDK & REST)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Terminal className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span className="hidden sm:inline">Get Code</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenNewTask}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden xs:inline">New Task</span>
        </button>
      </div>
    </header>
  );
};
