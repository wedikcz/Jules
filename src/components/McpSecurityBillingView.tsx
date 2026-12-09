import React, { useState } from 'react';
import { Lock, Plug, ShieldCheck, Wallet } from 'lucide-react';
import { BillingLedgerEntry, McpServerConfig } from '../core/contracts';

interface EgressAuditItem {
  id: string;
  timestamp: string;
  target: string;
  allowed: boolean;
  ruleMatched: string;
  reason: string;
}

interface McpSecurityBillingViewProps {
  mcpServers: McpServerConfig[];
  onUpdateMcp: (
    id: string,
    patch: Partial<Pick<McpServerConfig, 'readEnabled' | 'writeEnabled' | 'writeRequiresHitl'>>
  ) => Promise<void>;
  egressLogs: EgressAuditItem[];
  onTestEgress: (target: string) => Promise<void>;
  billingSummary: {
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
  billingEntries: BillingLedgerEntry[];
}

export const McpSecurityBillingView: React.FC<McpSecurityBillingViewProps> = ({
  mcpServers,
  onUpdateMcp,
  egressLogs,
  onTestEgress,
  billingSummary,
  billingEntries,
}) => {
  const [egressTarget, setEgressTarget] = useState('http://169.254.169.254/latest/meta-data/');
  const [testingEgress, setTestingEgress] = useState(false);

  const handleRunEgressCheck = async (target: string) => {
    setTestingEgress(true);
    try {
      await onTestEgress(target);
    } finally {
      setTestingEgress(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto p-6 space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          MCP Hub, Egress Isolation & Dual Billing Ledger
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Enforce granular READ vs WRITE scopes with Human-in-the-Loop gates, block SSRF/metadata egress from untrusted sandboxes, and meter LLM tokens alongside Firecracker/Cloud PC compute seconds.
        </p>
      </div>

      {/* Dual Billing Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Total Platform Spend</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            ${billingSummary.totalUsd.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Credits left: ${billingSummary.availableCreditsUsd.toFixed(2)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">LLM Token Cost (Cached Aware)</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-blue-700">
            ${billingSummary.llmUsd.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {billingSummary.totalCachedTokens.toLocaleString()} cached /{' '}
            {billingSummary.totalPromptTokens.toLocaleString()} prompt
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">VM Compute Runtime</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            ${billingSummary.vmUsd.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {billingSummary.totalComputeSeconds.toFixed(1)}s metered
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Media Studio Gateway</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            ${billingSummary.mediaUsd.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500">Remotion + WeasyPrint + fal.ai</div>
        </div>
      </div>

      {/* MCP Hub Registry */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Plug className="w-4 h-4 text-blue-600" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Model Context Protocol (MCP) Hub
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-2.5 px-4 font-semibold">Connector</th>
                <th className="py-2.5 px-4 font-semibold">Transport & Endpoint</th>
                <th className="py-2.5 px-4 font-semibold">READ Scope</th>
                <th className="py-2.5 px-4 font-semibold">WRITE Scope</th>
                <th className="py-2.5 px-4 font-semibold">WRITE HITL Gate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {mcpServers.map((srv) => (
                <tr key={srv.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{srv.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {srv.scopes.join(', ')}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">
                    {srv.transport} · {srv.endpoint}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onUpdateMcp(srv.id, { readEnabled: !srv.readEnabled })}
                      className={`px-2.5 py-1 rounded-md border font-medium ${
                        srv.readEnabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {srv.readEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onUpdateMcp(srv.id, { writeEnabled: !srv.writeEnabled })}
                      className={`px-2.5 py-1 rounded-md border font-medium ${
                        srv.writeEnabled
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {srv.writeEnabled ? 'Write Allowed' : 'Read-Only'}
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMcp(srv.id, { writeRequiresHitl: !srv.writeRequiresHitl })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-medium ${
                        srv.writeRequiresHitl
                          ? 'bg-blue-50 border-blue-200 text-blue-800'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      {srv.writeRequiresHitl ? 'HITL Required' : 'Auto-Approve'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Egress Firewall + Billing Ledger Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Sandbox Egress Firewall & SSRF Policy Tester
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Test egress target URL"
              value={egressTarget}
              onChange={(e) => setEgressTarget(e.target.value)}
              className="flex-1 font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
            />
            <button
              type="button"
              disabled={testingEgress}
              onClick={() => handleRunEgressCheck(egressTarget)}
              className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Verify Egress
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Presets:</span>
            <button
              type="button"
              onClick={() => {
                const u = 'http://169.254.169.254/latest/meta-data/';
                setEgressTarget(u);
                void handleRunEgressCheck(u);
              }}
              className="font-mono text-[11px] px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
            >
              IMDS 169.254.169.254
            </button>
            <button
              type="button"
              onClick={() => {
                const u = 'http://10.0.14.8:5432/postgres';
                setEgressTarget(u);
                void handleRunEgressCheck(u);
              }}
              className="font-mono text-[11px] px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
            >
              RFC1918 10.0.14.8
            </button>
            <button
              type="button"
              onClick={() => {
                const u = 'https://api.github.com/repos/acme-corp/core';
                setEgressTarget(u);
                void handleRunEgressCheck(u);
              }}
              className="font-mono text-[11px] px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
            >
              api.github.com
            </button>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {egressLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-slate-900 truncate">{log.target}</span>
                  <span
                    className={`font-semibold shrink-0 ${
                      log.allowed ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {log.allowed ? 'ALLOWED' : 'BLOCKED'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  <span className="font-mono">{log.ruleMatched}</span> · {log.reason}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Itemized Billing Ledger */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Itemized Dual Billing Ledger
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-4 font-semibold">Resource / Model</th>
                  <th className="py-2.5 px-4 font-semibold">Metered Units</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {billingEntries.slice(0, 8).map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{entry.modelOrResource}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {entry.chargeType} · {entry.taskId}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                      {entry.promptTokens > 0
                        ? `${entry.promptTokens.toLocaleString()} in / ${entry.completionTokens.toLocaleString()} out`
                        : entry.computeSeconds > 0
                          ? `${entry.computeSeconds.toFixed(1)}s VM`
                          : 'Media Artifact'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                      ${entry.amountUsd.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
