import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Webhook,
} from 'lucide-react';
import { TaskTriggerEvent } from '../core/contracts';

interface WebhookEndpoint {
  id: string;
  name: string;
  direction: 'inbound' | 'outbound';
  url: string;
  secret: string;
  events: string[];
  status: 'active' | 'paused' | 'failing';
  lastTriggeredAt: string;
}

interface WebhookManagerProps {
  onTriggerTestWebhook: (webhookId: string) => Promise<void>;
}

export const WebhookManager: React.FC<WebhookManagerProps> = ({ onTriggerTestWebhook }) => {
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([
    {
      id: 'wh-in-1',
      name: 'GitHub App PR & Actions Webhook',
      direction: 'inbound',
      url: 'https://ais-dev-7uqn6naasdssdw6mtpng65-463513415421.europe-west2.run.app/api/webhooks/github',
      secret: 'whsec_************************81a4',
      events: ['pull_request', 'issues', 'workflow_run', 'issue_comment'],
      status: 'active',
      lastTriggeredAt: '2 mins ago',
    },
    {
      id: 'wh-in-2',
      name: 'Linear Issue Created / Updated Webhook',
      direction: 'inbound',
      url: 'https://ais-dev-7uqn6naasdssdw6mtpng65-463513415421.europe-west2.run.app/api/webhooks/linear',
      secret: 'whsec_************************49f2',
      events: ['Issue.create', 'Issue.update', 'Comment.create'],
      status: 'active',
      lastTriggeredAt: '14 mins ago',
    },
    {
      id: 'wh-out-1',
      name: 'Slack #ops-deployments Notification Relay',
      direction: 'outbound',
      url: 'https://hooks.slack.com/services/T000/B000/XXXXXXXXXXXXXXXXXXXX',
      secret: 'not_applicable',
      events: ['task.completed', 'task.needs_hitl', 'critic.failed'],
      status: 'active',
      lastTriggeredAt: '12 mins ago',
    },
  ]);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newWhName, setNewWhName] = useState('');
  const [newWhUrl, setNewWhUrl] = useState('');
  const [newWhDirection, setNewWhDirection] = useState<'inbound' | 'outbound'>('inbound');

  const handleCopyUrl = async (id: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhName.trim() || !newWhUrl.trim()) return;
    const wh: WebhookEndpoint = {
      id: `wh-${Date.now()}`,
      name: newWhName.trim(),
      direction: newWhDirection,
      url: newWhUrl.trim(),
      secret: `whsec_${Math.random().toString(36).substring(2)}${Math.random().toString(36).substring(2)}`,
      events: ['task.*', 'workflow.*'],
      status: 'active',
      lastTriggeredAt: 'Never',
    };
    setEndpoints((prev) => [wh, ...prev]);
    setNewWhName('');
    setNewWhUrl('');
  };

  const handleDelete = (id: string) => {
    setEndpoints((prev) => prev.filter((w) => w.id !== id));
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <Webhook className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Sovereign Inbound & Outbound Webhook Management
          </h2>
          <p className="text-xs text-slate-600">
            Configure secure webhook endpoints with HMAC signature verification to trigger automated agent runs from external CI/CD pipelines, GitHub, Linear, and Slack.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-800 bg-blue-50 rounded-lg border border-blue-200">
            <Shield className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            HMAC-SHA256 Signed
          </span>
        </div>
      </div>

      {/* Create Webhook Form */}
      <form onSubmit={handleCreateWebhook} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
        <div className="text-xs font-semibold text-slate-900">Register New Webhook Endpoint</div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_140px_auto] gap-3">
          <input
            type="text"
            aria-label="Webhook name"
            placeholder="Webhook Name (e.g. GitLab CI Pipeline)"
            value={newWhName}
            onChange={(e) => setNewWhName(e.target.value)}
            className="text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <input
            type="url"
            aria-label="Webhook target URL"
            placeholder="https://your-domain.com/api/webhook"
            value={newWhUrl}
            onChange={(e) => setNewWhUrl(e.target.value)}
            className="text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono"
          />

          <select
            aria-label="Webhook direction"
            value={newWhDirection}
            onChange={(e) => setNewWhDirection(e.target.value as 'inbound' | 'outbound')}
            className="text-xs bg-white border border-slate-300 rounded-lg px-2 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 capitalize"
          >
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
          </select>

          <button
            type="submit"
            disabled={!newWhName.trim() || !newWhUrl.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Webhook
          </button>
        </div>
      </form>

      {/* Endpoints List */}
      <div className="space-y-3">
        <div className="text-xs font-semibold text-slate-700">Configured Endpoints ({endpoints.length})</div>
        <div className="space-y-3">
          {endpoints.map((wh) => {
            const isCopied = copiedId === wh.id;
            return (
              <div
                key={wh.id}
                className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-xs hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded font-bold ${
                        wh.direction === 'inbound' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
                      }`}
                    >
                      {wh.direction}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{wh.name}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full font-medium border border-emerald-200">
                      {wh.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onTriggerTestWebhook(wh.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      <RefreshCw className="w-3 h-3 text-slate-500" aria-hidden="true" />
                      Test Ping
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete webhook '${wh.name}'`}
                      onClick={() => handleDelete(wh.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-lg font-mono text-xs">
                  <span className="text-slate-700 truncate">{wh.url}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(wh.id, wh.url)}
                    className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 shrink-0 font-sans font-medium"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                        Copied URL
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Copy URL
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span>Secret: <strong className="font-mono text-slate-700">{wh.secret}</strong></span>
                  <span>·</span>
                  <span>Events: <strong className="font-mono text-slate-700">{wh.events.join(', ')}</strong></span>
                  <span>·</span>
                  <span>Last Triggered: <strong className="text-slate-700">{wh.lastTriggeredAt}</strong></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
