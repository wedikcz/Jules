import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ComputeMode, PerformanceMode } from '../core/contracts';

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  onCreateTask: (input: {
    title: string;
    prompt: string;
    repository: string;
    branch: string;
    performanceMode: PerformanceMode;
    computeMode: ComputeMode;
  }) => Promise<void>;
}

export const NewTaskModal: React.FC<NewTaskModalProps> = ({ open, onClose, onCreateTask }) => {
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [repository, setRepository] = useState('acme-corp/platform-core');
  const [branch, setBranch] = useState('agent/feature-patch');
  const [performanceMode, setPerformanceMode] = useState<PerformanceMode>('standard');
  const [computeMode, setComputeMode] = useState<ComputeMode>('ephemeral');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim()) {
      setErrorMsg('Task title and objective prompt are required.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onCreateTask({
        title: title.trim(),
        prompt: prompt.trim(),
        repository: repository.trim(),
        branch: branch.trim(),
        performanceMode,
        computeMode,
      });
      setTitle('');
      setPrompt('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="new-task-heading" className="font-display text-base font-bold text-slate-900">
            Dispatch Autonomous Task
          </h2>
          <button
            type="button"
            aria-label="Close new task modal"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label htmlFor="new-task-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Task Title
            </label>
            <input
              id="new-task-title"
              type="text"
              placeholder="e.g., Add Redis rate limiter to checkout endpoint"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="new-task-prompt" className="block text-xs font-semibold text-slate-700 mb-1">
              Objective Prompt
            </label>
            <textarea
              id="new-task-prompt"
              rows={4}
              placeholder="Describe the engineering, browser automation, or multimedia studio goal. Mention 'main' or 'slack' to trigger an HITL approval gate."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-task-repo" className="block text-xs font-medium text-slate-700 mb-1">
                Repository
              </label>
              <input
                id="new-task-repo"
                type="text"
                value={repository}
                onChange={(e) => setRepository(e.target.value)}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="new-task-branch" className="block text-xs font-medium text-slate-700 mb-1">
                Branch
              </label>
              <input
                id="new-task-branch"
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="new-task-tier" className="block text-xs font-medium text-slate-700 mb-1">
                Model Router Tier
              </label>
              <select
                id="new-task-tier"
                value={performanceMode}
                onChange={(e) => setPerformanceMode(e.target.value as PerformanceMode)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              >
                <option value="lite">Lite (Fast / Low Cost)</option>
                <option value="standard">Standard (Balanced)</option>
                <option value="max">Max (Frontier + Adversarial Critic)</option>
              </select>
            </div>

            <div>
              <label htmlFor="new-task-compute" className="block text-xs font-medium text-slate-700 mb-1">
                Compute Environment
              </label>
              <select
                id="new-task-compute"
                value={computeMode}
                onChange={(e) => setComputeMode(e.target.value as ComputeMode)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              >
                <option value="ephemeral">Ephemeral Sandbox (&lt;1s)</option>
                <option value="persistent">Persistent Cloud PC (24/7 R2)</option>
              </select>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Planning with Gemini...' : 'Run Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
