import React, { useState } from 'react';
import { ArrowRight, CalendarClock, Send, Webhook } from 'lucide-react';
import { CronJobConfig, TaskTriggerEvent, TriggerSource } from '../core/contracts';

interface TriggersCronViewProps {
  crons: CronJobConfig[];
  onToggleCron: (id: string) => Promise<void>;
  onIngestTrigger: (payload: {
    source: TriggerSource;
    repository: string;
    branch: string;
    externalRefId: string;
    idempotencyKey: string;
    title: string;
    prompt: string;
    performanceMode: 'lite' | 'standard' | 'max';
    computeMode: 'ephemeral' | 'persistent';
  }) => Promise<{ accepted: boolean; duplicate: boolean; event: TaskTriggerEvent; taskId?: string }>;
  onOpenTaskInWorkspace: (taskId: string) => void;
}

export const TriggersCronView: React.FC<TriggersCronViewProps> = ({
  crons,
  onToggleCron,
  onIngestTrigger,
  onOpenTaskInWorkspace,
}) => {
  const [source, setSource] = useState<TriggerSource>('github_actions_failure');
  const [repository, setRepository] = useState('acme-corp/api-gateway');
  const [branch, setBranch] = useState('fix/rate-limiter-burst');
  const [externalRefId, setExternalRefId] = useState('Actions #9104');
  const [idempotencyKey, setIdempotencyKey] = useState(
    `gh_actions:9104:${new Date().toISOString().slice(0, 10)}`
  );
  const [title, setTitle] = useState('Remediate Token Bucket Burst Test Failure in CI #9104');
  const [prompt, setPrompt] = useState(
    'Analyze failing burst limit test in src/ratelimit/bucket.ts, patch off-by-one window calculation, run Critic test verification, and prepare PR.'
  );
  const [mode, setMode] = useState<'lite' | 'standard' | 'max'>('standard');
  const [computeMode, setComputeMode] = useState<'ephemeral' | 'persistent'>('ephemeral');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    accepted: boolean;
    duplicate: boolean;
    event: TaskTriggerEvent;
    taskId?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onIngestTrigger({
        source,
        repository,
        branch,
        externalRefId,
        idempotencyKey,
        title,
        prompt,
        performanceMode: mode,
        computeMode,
      });
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Trigger ingestion failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto p-6 space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Universal Trigger Gateway & Cron Scheduler
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Every external event (GitHub App, Linear, Jira, Cron, Slack, Stripe) is normalized into a canonical TaskTriggerEvent with idempotency-key deduplication before provisioning compute.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Simulator Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Webhook className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Trigger Event Normalization Simulator
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="trig-source" className="block text-xs font-medium text-slate-700 mb-1">
                Trigger Source
              </label>
              <select
                id="trig-source"
                value={source}
                onChange={(e) => setSource(e.target.value as TriggerSource)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              >
                <option value="github_actions_failure">GitHub Actions Failure</option>
                <option value="github_issue">GitHub Issue (agent:fix)</option>
                <option value="github_pr_comment">GitHub PR Review Comment</option>
                <option value="linear_issue">Linear Webhook</option>
                <option value="jira_ticket">Jira Webhook</option>
                <option value="webhook_stripe">Stripe Event Webhook</option>
                <option value="webhook_slack">Slack App Mention</option>
                <option value="cli">Developer CLI (agent-cli run)</option>
              </select>
            </div>

            <div>
              <label htmlFor="trig-idemp" className="block text-xs font-medium text-slate-700 mb-1">
                Idempotency Key
              </label>
              <input
                id="trig-idemp"
                type="text"
                value={idempotencyKey}
                onChange={(e) => setIdempotencyKey(e.target.value)}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="trig-repo" className="block text-xs font-medium text-slate-700 mb-1">
                Repository
              </label>
              <input
                id="trig-repo"
                type="text"
                value={repository}
                onChange={(e) => setRepository(e.target.value)}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="trig-branch" className="block text-xs font-medium text-slate-700 mb-1">
                Target Branch
              </label>
              <input
                id="trig-branch"
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="trig-title" className="block text-xs font-medium text-slate-700 mb-1">
              Task Title
            </label>
            <input
              id="trig-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="trig-prompt" className="block text-xs font-medium text-slate-700 mb-1">
              Normalized Objective Prompt
            </label>
            <textarea
              id="trig-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 text-xs">
              <select
                aria-label="Trigger performance tier"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'lite' | 'standard' | 'max')}
                className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800"
              >
                <option value="lite">Lite Tier</option>
                <option value="standard">Standard Tier</option>
                <option value="max">Max Tier</option>
              </select>
              <select
                aria-label="Trigger compute mode"
                value={computeMode}
                onChange={(e) => setComputeMode(e.target.value as 'ephemeral' | 'persistent')}
                className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800"
              >
                <option value="ephemeral">Ephemeral (&lt;1s)</option>
                <option value="persistent">Persistent Cloud PC</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? 'Ingesting & Planning...' : 'Ingest Trigger Event'}
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              {errorMsg}
            </div>
          )}
        </form>

        {/* Canonical Output Inspector */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Canonical TaskTriggerEvent Output
            </h2>
            {result && (
              <span
                className={`text-xs font-semibold ${
                  result.duplicate ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {result.duplicate ? 'Deduplicated (Duplicate Key)' : 'Accepted & Dispatched'}
              </span>
            )}
          </div>

          {result ? (
            <div className="space-y-3">
              <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-3.5 overflow-x-auto leading-relaxed">
                {JSON.stringify(result.event, null, 2)}
              </pre>
              {result.taskId && (
                <button
                  type="button"
                  onClick={() => onOpenTaskInWorkspace(result.taskId!)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                >
                  Inspect Live Task in Workspace
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Submit the simulator form to test canonical schema validation, Gemini AST planning dispatch, and idempotency key deduplication (submit twice with the same key to verify replay protection).
            </p>
          )}
        </div>
      </div>

      {/* Cron Scheduler Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-blue-600" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Scheduled Autonomous Cron Jobs
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-2.5 px-4 font-semibold">Job Name</th>
                <th className="py-2.5 px-4 font-semibold">Cron & Timezone</th>
                <th className="py-2.5 px-4 font-semibold">Overlap Policy</th>
                <th className="py-2.5 px-4 font-semibold">Tier / Compute</th>
                <th className="py-2.5 px-4 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {crons.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{job.name}</div>
                    <div className="text-slate-500 truncate max-w-md">{job.prompt}</div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                    {job.cronExpression} · {job.timezone}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-700">{job.concurrencyPolicy}</td>
                  <td className="py-3 px-4 capitalize text-slate-700">
                    {job.performanceMode} · {job.computeMode}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleCron(job.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border ${
                        job.enabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {job.enabled ? 'Enabled' : 'Paused'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
