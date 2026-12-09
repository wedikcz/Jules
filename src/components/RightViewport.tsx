import React, { useState } from 'react';
import { Code2, Film, Monitor } from 'lucide-react';
import { AgentTask } from '../core/contracts';
import { CodeDiffsTab } from './CodeDiffsTab';
import { LiveComputerTab } from './LiveComputerTab';
import { PreviewMediaTab } from './PreviewMediaTab';

export type ViewportTab = 'computer' | 'code' | 'preview';

interface RightViewportProps {
  task: AgentTask;
  onToggleTakeControl: (
    taskId: string,
    active: boolean,
    streamProtocol?: 'webrtc' | 'novnc'
  ) => Promise<void>;
  onNavigateBrowser: (taskId: string, url: string) => Promise<void>;
  onSnapshot: (taskId: string) => Promise<void>;
  onSubmitReview?: (taskId: string, comment: string) => Promise<void>;
}

export const RightViewport: React.FC<RightViewportProps> = ({
  task,
  onToggleTakeControl,
  onNavigateBrowser,
  onSnapshot,
  onSubmitReview,
}) => {
  const [activeTab, setActiveTab] = useState<ViewportTab>(
    task.mediaArtifacts.length > 0 ? 'preview' : task.diffs.length > 0 ? 'code' : 'computer'
  );

  return (
    <section
      aria-label="Developer and Multimedia Viewport"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden lg:h-[calc(100vh-5.5rem)]"
    >
      <div
        role="tablist"
        aria-label="Workspace viewport tabs"
        className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center gap-2 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'computer'}
          onClick={() => setActiveTab('computer')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'computer'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
          Live Computer
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'code'}
          onClick={() => setActiveTab('code')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'code'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
          Code & Diffs ({task.diffs.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'preview'}
          onClick={() => setActiveTab('preview')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'preview'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Film className="w-3.5 h-3.5" aria-hidden="true" />
          Preview & Media ({task.mediaArtifacts.length})
        </button>
      </div>

      <div className="flex-1 overflow-hidden">
        {activeTab === 'computer' && (
          <LiveComputerTab
            task={task}
            onToggleTakeControl={onToggleTakeControl}
            onNavigate={onNavigateBrowser}
            onSnapshot={onSnapshot}
          />
        )}
        {activeTab === 'code' && (
          <CodeDiffsTab
            task={task}
            onSubmitReview={onSubmitReview ? (comment) => onSubmitReview(task.id, comment) : undefined}
          />
        )}
        {activeTab === 'preview' && <PreviewMediaTab task={task} />}
      </div>
    </section>
  );
};
