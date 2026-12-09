import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
   ShieldAlert,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { AgentTask } from '../core/contracts';

interface SovereignHitlModalProps {
  open: boolean;
  onClose: () => void;
  task: AgentTask;
  onAuthorize: (taskId: string, note: string) => Promise<void>;
  onReject: (taskId: string, reason: string) => Promise<void>;
}

export const SovereignHitlModal: React.FC<SovereignHitlModalProps> = ({
  open,
  onClose,
  task,
  onAuthorize,
  onReject,
}) => {
  const [operatorNote, setOperatorNote] = useState('');
  const [authorizing, setAuthorizing] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  if (!open) return null;

  const riskTriggers = task.plan.riskTriggers || [
    {
      id: 'rt-1',
      reason: 'Modifies PostgreSQL schema (migrations/0015) and targets protected branch main',
      severity: 'high' as const,
      requiresHitl: true,
    },
    {
      id: 'rt-2',
      reason: 'Invokes Slack MCP WRITE scope to broadcast deployment summary to #ops-billing',
      severity: 'critical' as const,
      requiresHitl: true,
    },
  ];

  const handleAuth = async () => {
    setAuthorizing(true);
    try {
      await onAuthorize(task.id, operatorNote.trim() || 'Authorized by sovereign operator');
      onClose();
    } finally {
      setAuthorizing(false);
    }
  };

  const handleRej = async () => {
    setRejecting(true);
    try {
      await onReject(task.id, operatorNote.trim() || 'Rejected by sovereign operator');
      onClose();
    } finally {
      setRejecting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sovereign-hitl-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500 text-white rounded-lg shadow-xs">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="sovereign-hitl-heading" className="font-display text-sm font-bold text-amber-950">
                Sovereign Human-in-the-Loop Decision Verification
              </h2>
              <p className="text-xs text-amber-800">
                High-Impact Tool Execution & Protected Branch Authorization Gate
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close verification modal"
            onClick={onClose}
            className="p-1.5 text-amber-900 hover:bg-amber-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Task Objective & Scope
            </div>
            <div className="font-display text-sm font-bold text-slate-900">
              {task.title}
            </div>
            <div className="text-xs text-slate-600 font-mono">
              Repository: {task.trigger.repository || 'workspace'}@{task.trigger.branch || 'main'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              Identified Risk Triggers ({riskTriggers.length})
            </div>
            <div className="space-y-2">
              {riskTriggers.map((rt) => (
                <div
                  key={rt.id}
                  className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 flex items-start gap-3 text-xs text-amber-900"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <div className="font-semibold capitalize flex items-center gap-1.5">
                      <span>Severity: {rt.severity}</span>
                      <span className="text-[10px] px-1.5 py-0.2 bg-amber-200/80 text-amber-900 rounded font-mono">
                        HITL Mandatory
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{rt.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sovereign-note" className="block text-xs font-semibold text-slate-700">
              Sovereign Operator Audit Note (Optional)
            </label>
            <textarea
              id="sovereign-note"
              rows={3}
              placeholder="Record justification, compliance sign-off, or rejection reason for audit ledger..."
              value={operatorNote}
              onChange={(e) => setOperatorNote(e.target.value)}
              className="w-full text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 leading-relaxed"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            disabled={rejecting || authorizing}
            onClick={handleRej}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-xl transition-colors disabled:opacity-50"
          >
            <XCircle className="w-4 h-4 text-red-600" aria-hidden="true" />
            {rejecting ? 'Rejecting...' : 'Reject Execution'}
          </button>

          <button
            type="button"
            disabled={authorizing || rejecting}
            onClick={handleAuth}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {authorizing ? 'Authorizing...' : 'Authorize High-Impact Execution'}
          </button>
        </div>
      </div>
    </div>
  );
};
