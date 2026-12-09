import React, { useState } from 'react';
import {
  BookOpen,
  Brain,
  Cpu,
  Database,
  Layers,
  Search,
  Sparkles,
  Terminal,
} from 'lucide-react';

interface MemoryTierItem {
  tier: number;
  name: string;
  scope: string;
  storageBackend: string;
  itemCount: number;
  sampleData: string;
}

export const MemoryFabricInspector: React.FC = () => {
  const [selectedTier, setSelectedTier] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');

  const tiers: MemoryTierItem[] = [
    {
      tier: 1,
      name: 'Working Prompt & KV-Cache Prefix',
      scope: 'Stateless session static prefix (byte-stable hash)',
      storageBackend: 'In-Memory LRU Cache',
      itemCount: 1,
      sampleData: 'System: You are an autonomous engineering orchestrator inside E2B Firecracker VM. SKILL_REGISTRY index loaded.',
    },
    {
      tier: 2,
      name: 'Episodic Short-Term Task Memory',
      scope: 'Active task steps, tool outputs, and sliding log tails',
      storageBackend: 'Redis Sorted Set + SSE PubSub',
      itemCount: 42,
      sampleData: 'step_id: step-codeact-01 | status: completed | stdout: "Applied SQL migration 0015 cleanly"',
    },
    {
      tier: 3,
      name: 'Semantic Vector Embeddings (RAG)',
      scope: 'Codebase AST symbols, documentation chunks, and API contracts',
      storageBackend: 'PostgreSQL pgvector (Cosine distance index)',
      itemCount: 1420,
      sampleData: 'vector_id: vec-8412 | embedding: [0.0128, -0.4491, 0.8192, ...] | symbol: DualBillingLedger.reserveCredits',
    },
    {
      tier: 4,
      name: 'Progressive Playbook & Skill Index',
      scope: 'Domain-specific SKILL.md instructions loaded on demand',
      storageBackend: 'FileSystem /skills/ + SQLite index',
      itemCount: 24,
      sampleData: 'skill_id: cloudsql-update-schema | trigger: ddl_change | tokens_saved: 4,200/call',
    },
    {
      tier: 5,
      name: 'Persistent Cloud Computer Workspace State',
      scope: 'Zstd disk snapshots & AES-256-GCM browser storageState envelopes',
      storageBackend: 'Cloudflare R2 Object Storage + KMS',
      itemCount: 8,
      sampleData: 'snapshot_id: snap-9012 | checksum: sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    },
    {
      tier: 6,
      name: 'Cross-Tenant Audit & Compliance Ledger',
      scope: 'Immutable transaction logs, HITL approvals, and egress audit records',
      storageBackend: 'PostgreSQL append-only partition table',
      itemCount: 512,
      sampleData: 'audit_id: aud-3109 | action: MCP_WRITE_SLACK | actor: operator@acme.com | verdict: AUTHORIZED',
    },
    {
      tier: 7,
      name: 'Synaptic Fine-Tuning & Prompt Weights',
      scope: 'Custom distilled model lora adapters & routing heuristics',
      storageBackend: 'LiteLLM Model Gateway Weights',
      itemCount: 3,
      sampleData: 'adapter_id: lora-jules-codeact-v4 | base_model: gemini-2.5-pro | eval_score: 94.2%',
    },
  ];

  const currentTier = tiers.find((t) => t.tier === selectedTier) || tiers[0];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <Brain className="w-4 h-4 text-purple-600" aria-hidden="true" />
            Sovereign 7-Tier Memory Fabric Inspection Panel
          </h2>
          <p className="text-xs text-slate-600">
            Drill down into vector embeddings, episodic sliding logs, KV-cache prefixes, and synaptic weights across the 7-tier cognitive memory architecture.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-purple-800 bg-purple-50 rounded-lg border border-purple-200">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" aria-hidden="true" />
            Memory Fabric Synchronized
          </span>
        </div>
      </div>

      {/* Tier Selector Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {tiers.map((t) => {
          const active = selectedTier === t.tier;
          return (
            <button
              key={t.tier}
              type="button"
              onClick={() => setSelectedTier(t.tier)}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                active
                  ? 'bg-purple-900 text-white border-purple-900 shadow-xs'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${active ? 'bg-purple-800 text-purple-200' : 'bg-slate-200 text-slate-700'}`}>
                  Tier {t.tier}
                </span>
                <span className="font-mono text-[10px] tabular-nums">{t.itemCount} items</span>
              </div>
              <div className="text-xs font-semibold leading-snug line-clamp-2">{t.name}</div>
            </button>
          );
        })}
      </div>

      {/* Selected Tier Inspector */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs font-mono font-semibold text-purple-700">
              Tier {currentTier.tier}: {currentTier.name}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              Scope: {currentTier.scope}
            </div>
          </div>
          <div className="text-xs font-mono text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-xs">
            Backend: <strong className="text-slate-900">{currentTier.storageBackend}</strong>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700">Sample Synaptic Record / Vector Dump</div>
          <div className="font-mono text-xs bg-slate-900 text-purple-200 rounded-xl p-4 overflow-x-auto leading-relaxed border border-slate-800">
            {currentTier.sampleData}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>Indexed records: <strong className="text-slate-800 font-mono">{currentTier.itemCount}</strong></span>
          <span className="font-mono">Encryption: AES-256-GCM + SHA-256</span>
        </div>
      </div>
    </div>
  );
};
