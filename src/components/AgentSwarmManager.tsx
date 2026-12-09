import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
   GitBranch,
  Layers,
  Network,
  Play,
   Plus,
   RefreshCw,
   ShieldCheck,
   Terminal,
   Users,
   Zap,
} from 'lucide-react';
import { AgentTask, PerformanceMode } from '../core/contracts';

interface AgentSwarmManagerProps {
  activeTask: AgentTask;
  tasks: AgentTask[];
  onDispatchSwarm: (swarmConfig: {
    topic: string;
    agentCount: number;
    topology: 'hierarchical' | 'mesh' | 'ring' | 'star';
    performanceMode: PerformanceMode;
  }) => Promise<void>;
}

interface SwarmNode {
  id: string;
  name: string;
  role: 'architect' | 'codeact' | 'researcher' | 'critic' | 'sec_sentinel';
  status: 'active' | 'idle' | 'busy' | 'completed';
  currentAction: string;
  tokensProcessed: number;
  costUsd: number;
}

export const AgentSwarmManager: React.FC<AgentSwarmManagerProps> = ({
  activeTask,
  tasks,
  onDispatchSwarm,
}) => {
  const [swarmTopic, setSwarmTopic] = useState('Multi-repo microservice refactor & atomic billing migration');
  const [agentCount, setAgentCount] = useState<number>(6);
  const [topology, setTopology] = useState<'hierarchical' | 'mesh' | 'ring' | 'star'>('mesh');
  const [dispatching, setDispatching] = useState(false);
  const [activeNodes, setActiveNodes] = useState<SwarmNode[]>([
    {
      id: 'node-1',
      name: 'Architect-Alpha',
      role: 'architect',
      status: 'active',
      currentAction: 'Tree-sitter AST dependency graph analysis across 142 files',
      tokensProcessed: 18400,
      costUsd: 0.0421,
    },
    {
      id: 'node-2',
      name: 'CodeAct-Runner-1',
      role: 'codeact',
      status: 'active',
      currentAction: 'Executing SQL migration 0015_add_credit_reserved.sql in E2B vm-eph-109',
      tokensProcessed: 32100,
      costUsd: 0.0890,
    },
    {
      id: 'node-3',
      name: 'WideResearch-3',
      role: 'researcher',
      status: 'busy',
      currentAction: 'Auditing 12 parallel competitor API response time benchmarks',
      tokensProcessed: 45200,
      costUsd: 0.1140,
    },
    {
      id: 'node-4',
      name: 'Critic-Verifier',
      role: 'critic',
      status: 'idle',
      currentAction: 'Awaiting CodeAct patch completion for unit + integration assertion test suite',
      tokensProcessed: 12400,
      costUsd: 0.0280,
    },
    {
      id: 'node-5',
      name: 'AppSec-Sentinel',
      role: 'sec_sentinel',
      status: 'active',
      currentAction: 'Validating zero-trust egress IP allowlist and MCP write HITL permissions',
      tokensProcessed: 9800,
      costUsd: 0.0195,
    },
    {
      id: 'node-6',
      name: 'Media-Studio-Bot',
      role: 'codeact',
      status: 'completed',
      currentAction: 'Rendered Remotion 1080p launch showcase MP4 and WeasyPrint executive PDF',
      tokensProcessed: 22000,
      costUsd: 0.0650,
    },
  ]);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatching(true);
    try {
      await onDispatchSwarm({
        topic: swarmTopic,
        agentCount,
        topology,
        performanceMode: activeTask.performanceMode,
      });
      // Simulate adding nodes
      const newNode: SwarmNode = {
        id: `node-${Date.now()}`,
        name: `Swarm-Worker-${activeNodes.length + 1}`,
        role: 'codeact',
        status: 'active',
        currentAction: `Executing fan-out task for: ${swarmTopic}`,
        tokensProcessed: 5400,
        costUsd: 0.0120,
      };
      setActiveNodes((prev) => [newNode, ...prev]);
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
            Autonomous Agent Swarm Command Deck
          </h2>
          <p className="text-xs text-slate-600">
            Dispatch, orchestrate, and monitor multi-agent parallel execution graphs (Hierarchical, Mesh, Ring, Star) with real-time token telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg border border-emerald-200">
            <Activity className="w-3.5 h-3.5 text-emerald-600 animate-pulse" aria-hidden="true" />
            Swarm Healthy ({activeNodes.filter((n) => n.status === 'active' || n.status === 'busy').length} Nodes Active)
          </span>
        </div>
      </div>

      {/* Dispatch Form */}
      <form onSubmit={handleDispatch} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
        <div className="text-xs font-semibold text-slate-900">Dispatch New Agent Swarm Task</div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_200px_160px_auto] gap-3">
          <input
            type="text"
            aria-label="Swarm objective topic"
            placeholder="Enter swarm objective or multi-repo refactor scope..."
            value={swarmTopic}
            onChange={(e) => setSwarmTopic(e.target.value)}
            className="text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div className="flex items-center gap-2">
            <label htmlFor="swarm-count" className="text-xs text-slate-600 whitespace-nowrap">
              Agents:
            </label>
            <select
              id="swarm-count"
              aria-label="Agent count"
              value={agentCount}
              onChange={(e) => setAgentCount(parseInt(e.target.value))}
              className="w-full text-xs bg-white border border-slate-300 rounded-lg px-2 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value={3}>3 Agents</option>
              <option value={6}>6 Agents (Recommended)</option>
              <option value={12}>12 Agents (Wide Research)</option>
              <option value={24}>24 Agents (Enterprise Swarm)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="swarm-topology" className="text-xs text-slate-600 whitespace-nowrap">
              Topology:
            </label>
            <select
              id="swarm-topology"
              aria-label="Swarm topology"
              value={topology}
              onChange={(e) => setTopology(e.target.value as typeof topology)}
              className="w-full text-xs bg-white border border-slate-300 rounded-lg px-2 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 capitalize"
            >
              <option value="mesh">Mesh</option>
              <option value="hierarchical">Hierarchical</option>
              <option value="ring">Ring</option>
              <option value="star">Star</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={dispatching || !swarmTopic.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            {dispatching ? 'Dispatching...' : 'Dispatch Swarm'}
          </button>
        </div>
      </form>

      {/* Active Nodes Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
          <span>Active Swarm Nodes & Telemetry ({activeNodes.length})</span>
          <span className="font-mono font-normal text-slate-500">Topology: {topology.toUpperCase()}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeNodes.map((node) => {
            const isBusy = node.status === 'active' || node.status === 'busy';
            return (
              <div
                key={node.id}
                className={`p-3.5 rounded-xl border transition-all space-y-2.5 bg-white ${
                  isBusy ? 'border-blue-300 shadow-xs ring-1 ring-blue-500/10' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        node.status === 'active'
                          ? 'bg-emerald-500 animate-ping'
                          : node.status === 'busy'
                            ? 'bg-blue-500'
                            : node.status === 'completed'
                              ? 'bg-slate-400'
                              : 'bg-amber-500'
                      }`}
                    />
                    <span className="text-xs font-bold text-slate-900 truncate">{node.name}</span>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                    {node.role}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                  {node.currentAction}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                  <span>Tokens: {node.tokensProcessed.toLocaleString()}</span>
                  <span className="font-semibold text-slate-800">${node.costUsd.toFixed(4)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
