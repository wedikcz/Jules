import React, { useState } from 'react';
import { BookOpen, Cpu, Database, Layers, Milestone, Server, Workflow } from 'lucide-react';
import { POSTGRES_DDL_SCHEMA } from '../core/dbSchema';
import { TEMPORAL_WORKER_BLUEPRINT } from '../core/temporalWorkflow';
import {
  ACTIVITY_RETRY_POLICIES,
  OPEN_SOURCE_AGENT_PROFILES,
  PLATFORM_ARCHITECTURE_BLUEPRINT_TS,
} from '../core/platformArchitecture';
import {
  buildKvCacheFriendlyPrompt,
  buildProgressiveSkillIndex,
  SKILL_REGISTRY,
} from '../core/contextEngine';

const BUILD_PHASES = [
  {
    phase: 'Phase 1',
    title: 'Foundation, Auth, DB & Sandbox Loop',
    stack: 'Next.js + FastAPI/Express · PostgreSQL · Redis · Temporal · E2B Firecracker',
    deliverables: [
      'PostgreSQL schema (tasks, steps, snapshots, browser_profiles, billing_ledger)',
      'Sub-second ephemeral sandbox execution with Bash + surgical file editor tools',
      'SSE / WebSocket real-time step and log tail streaming',
    ],
    exitCriteria: 'Cold task boots sandbox <1s, runs unit suite, persists billing ledger row.',
  },
  {
    phase: 'Phase 2',
    title: 'Planning, HITL Gate, Critic & Split-Screen Workspace',
    stack: 'Tree-sitter AST · Cascade plan.md/todo.md · Monaco + Diff Viewer',
    deliverables: [
      'AST-aware Planning Agent writing /workspace/.agent/{plan.md,todo.md}',
      'Risk-gated Human-in-the-Loop pauses with Approve, Edit Plan, Reject',
      'Independent Critic Verifier running tests and headless browser checks',
    ],
    exitCriteria: 'Risky tasks pause reliably at AWAITING_HITL and resume cleanly on approval.',
  },
  {
    phase: 'Phase 3',
    title: 'VCS & Event Triggers (GitHub App, Cron, Webhooks)',
    stack: 'Octokit GitHub App · Linear/Jira Webhooks · Redis Idempotency',
    deliverables: [
      'Canonical TaskTriggerEvent normalizer across CLI, Web, GitHub, Linear, Cron',
      'Automatic wake-up on GitHub Actions CI failures and PR review comments',
      'Cron scheduler with SKIP, QUEUE, and CANCEL_PREVIOUS overlap policies',
    ],
    exitCriteria: 'Duplicate webhook deliveries are rejected idempotently; CI failures auto-open fix PRs.',
  },
  {
    phase: 'Phase 4',
    title: 'Cascade Context Engine, LiteLLM Router & Wide Research',
    stack: 'LiteLLM Proxy · Static KV-Cache Prefixes · 5–20 Parallel Workers',
    deliverables: [
      'Progressive SKILL.md index + on-demand playbook loading',
      'Log offloading to /workspace/.agent/logs/<step>.log with 20-line tails',
      'Lite / Standard / Max routing + 3-strike loop breaker escalation',
    ],
    exitCriteria: '100-step benchmark maintains >80% prefix cache hits and breaks 3-strike error loops.',
  },
  {
    phase: 'Phase 5',
    title: 'Persistent Cloud Computer, Live GUI & Browser Use',
    stack: 'Xvfb + WebRTC/noVNC · S3/R2 Snapshots · AES-256-GCM Browser Profiles',
    deliverables: [
      '24/7 Cloud PC workspace disk snapshots persisted to S3 / Cloudflare R2',
      'Live GUI stream with Take Control toggle suspending agent input for 2FA/CAPTCHA',
      'Hybrid DOM accessibility tree + visual coordinate grounding automation',
    ],
    exitCriteria: 'User takes over SSO login, releases to agent, and profile restores across VM sleep.',
  },
  {
    phase: 'Phase 6',
    title: 'Multimedia Studio, MCP Hub & Production Billing',
    stack: 'FFmpeg · Remotion · WeasyPrint · Marp · fal.ai · Egress Firewall',
    deliverables: [
      'Programmatic video (Remotion), A4 PDFs (WeasyPrint), and Marp/PPTX slide decks',
      'MCP Hub enforcing READ vs WRITE HITL confirmation per workspace',
      'Egress firewall blocking 169.254.169.254/RFC1918 + atomic dual billing ledger',
    ],
    exitCriteria: 'SSRF egress probes blocked 100%; token + VM seconds reconcile to billing ledger.',
  },
];

export const ArchitectureBlueprintView: React.FC = () => {
  const [selectedSkillId, setSelectedSkillId] = useState<string>(SKILL_REGISTRY[0].id);
  const [activeDocTab, setActiveDocTab] = useState<
    'topology' | 'ts_infra' | 'python_e2b' | 'temporal' | 'schema' | 'context' | 'roadmap'
  >('topology');

  const selectedSkill =
    SKILL_REGISTRY.find((s) => s.id === selectedSkillId) || SKILL_REGISTRY[0];
  const previewPrompt = buildKvCacheFriendlyPrompt({
    skillIndex: buildProgressiveSkillIndex(),
    activeSkills: [selectedSkill.fullInstructions],
    recentTail: '[critic] 6/6 assertions passed',
    userObjective: 'Verify billing migration & export executive report',
  });

  return (
    <div className="max-w-[1360px] mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            System Architecture, Schemas & 6-Phase Roadmap
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            Production blueprint uniting event-driven autonomous orchestration (Jules) with persistent Cloud Computers, Cascade context discipline, and Multimedia Studio pipelines (Manus 2.0).
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Architecture sections"
          className="flex flex-wrap items-center p-1 bg-slate-200/70 rounded-lg gap-1"
        >
          {[
            { id: 'topology', label: 'System Topology', icon: Layers },
            { id: 'ts_infra', label: 'TypeScript Infra', icon: Cpu },
            { id: 'python_e2b', label: 'Python E2B & Stream', icon: Server },
            { id: 'temporal', label: 'Temporal Workflow', icon: Workflow },
            { id: 'schema', label: 'PostgreSQL DDL', icon: Database },
            { id: 'context', label: 'Cascade Context', icon: BookOpen },
            { id: 'roadmap', label: '6-Phase Plan', icon: Milestone },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeDocTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveDocTab(tab.id as typeof activeDocTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeDocTab === 'topology' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Five-Plane Platform Topology & Data Flow
            </h2>
            <p className="text-xs text-slate-600">
              Untrusted code execution and browser sessions stay strictly isolated inside the Compute Plane behind an egress proxy.
            </p>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 1240 420"
              className="w-full min-w-[920px] h-auto border border-slate-200 rounded-lg bg-slate-50"
              role="img"
              aria-label="Five-plane autonomous platform architecture diagram"
            >
              {/* Plane 1: Ingress */}
              <rect x="20" y="28" width="210" height="364" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="36" y="56" fontSize="13" fontWeight="700" fill="#0F172A">1. Ingress & Triggers</text>
              <rect x="36" y="76" width="178" height="44" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="48" y="102" fontSize="11" fill="#334155">Web UI & agent-cli</text>
              <rect x="36" y="132" width="178" height="44" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="48" y="158" fontSize="11" fill="#334155">GitHub / GitLab App</text>
              <rect x="36" y="188" width="178" height="44" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="48" y="214" fontSize="11" fill="#334155">Linear / Jira Webhooks</text>
              <rect x="36" y="244" width="178" height="44" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="48" y="270" fontSize="11" fill="#334155">Cron & Slack / Stripe</text>
              <rect x="36" y="308" width="178" height="62" rx="6" fill="#EFF6FF" stroke="#93C5FD" />
              <text x="48" y="334" fontSize="11" fontWeight="600" fill="#1D4ED8">TaskTriggerEvent</text>
              <text x="48" y="352" fontSize="10" fill="#1E40AF">Idempotency Dedupe</text>

              {/* Arrow 1 -> 2 */}
              <path d="M230 210 L256 210" stroke="#2563EB" strokeWidth="2" />
              <polygon points="256,205 266,210 256,215" fill="#2563EB" />

              {/* Plane 2: Control */}
              <rect x="266" y="28" width="224" height="364" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="282" y="56" fontSize="13" fontWeight="700" fill="#0F172A">2. Control & State</text>
              <rect x="282" y="76" width="192" height="54" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="294" y="99" fontSize="11" fontWeight="600" fill="#0F172A">API Gateway + RBAC</text>
              <text x="294" y="116" fontSize="10" fill="#475569">Temporal Durable Workflows</text>
              <rect x="282" y="144" width="192" height="54" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="294" y="167" fontSize="11" fontWeight="600" fill="#0F172A">PostgreSQL + Redis</text>
              <text x="294" y="184" fontSize="10" fill="#475569">State, SSE Stream, Ledger</text>
              <rect x="282" y="212" width="192" height="64" rx="6" fill="#EFF6FF" stroke="#93C5FD" />
              <text x="294" y="236" fontSize="11" fontWeight="600" fill="#1D4ED8">LiteLLM Model Router</text>
              <text x="294" y="254" fontSize="10" fill="#1E40AF">Lite / Standard / Max</text>
              <rect x="282" y="290" width="192" height="80" rx="6" fill="#FEF3C7" stroke="#FCD34D" />
              <text x="294" y="314" fontSize="11" fontWeight="600" fill="#92400E">Security & Billing</text>
              <text x="294" y="332" fontSize="10" fill="#92400E">MCP READ/WRITE Gates</text>
              <text x="294" y="348" fontSize="10" fill="#92400E">3-Strike Loop Breaker</text>

              {/* Arrow 2 -> 3 */}
              <path d="M490 210 L516 210" stroke="#2563EB" strokeWidth="2" />
              <polygon points="516,205 526,210 516,215" fill="#2563EB" />

              {/* Plane 3: Cognitive */}
              <rect x="526" y="28" width="224" height="364" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="542" y="56" fontSize="13" fontWeight="700" fill="#0F172A">3. Cognitive Multi-Agent</text>
              <rect x="542" y="76" width="192" height="50" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="554" y="98" fontSize="11" fontWeight="600" fill="#0F172A">Architect (Tree-sitter)</text>
              <text x="554" y="114" fontSize="10" fill="#475569">plan.md + todo.md</text>
              <rect x="542" y="138" width="192" height="46" rx="6" fill="#FEF3C7" stroke="#FCD34D" />
              <text x="554" y="165" fontSize="11" fontWeight="600" fill="#92400E">HITL Gate (Approve / Edit)</text>
              <rect x="542" y="196" width="192" height="50" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="554" y="218" fontSize="11" fontWeight="600" fill="#0F172A">CodeAct Loop</text>
              <text x="554" y="234" fontSize="10" fill="#475569">Bash / Python / Unified Diffs</text>
              <rect x="542" y="258" width="192" height="46" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="554" y="285" fontSize="11" fill="#334155">Wide Research (5-20x)</text>
              <rect x="542" y="316" width="192" height="54" rx="6" fill="#ECFDF5" stroke="#6EE7B7" />
              <text x="554" y="339" fontSize="11" fontWeight="600" fill="#065F46">Critic & Verifier</text>
              <text x="554" y="355" fontSize="10" fill="#047857">Tests + Playwright Visuals</text>

              {/* Arrow 3 -> 4 */}
              <path d="M750 210 L776 210" stroke="#2563EB" strokeWidth="2" />
              <polygon points="776,205 786,210 776,215" fill="#2563EB" />

              {/* Plane 4: Compute & Studio */}
              <rect x="786" y="28" width="214" height="364" rx="10" fill="#0F172A" stroke="#1E293B" />
              <text x="802" y="56" fontSize="13" fontWeight="700" fill="#FFFFFF">4. Compute & Media</text>
              <rect x="802" y="76" width="182" height="82" rx="6" fill="#1E293B" stroke="#334155" />
              <text x="814" y="99" fontSize="11" fontWeight="600" fill="#F8FAFC">Firecracker (&lt;1s)</text>
              <text x="814" y="117" fontSize="10" fill="#94A3B8">Non-root + Egress Proxy</text>
              <text x="814" y="135" fontSize="10" fill="#94A3B8">/workspace/.agent/ state</text>
              <rect x="802" y="172" width="182" height="88" rx="6" fill="#1E293B" stroke="#334155" />
              <text x="814" y="195" fontSize="11" fontWeight="600" fill="#F8FAFC">Cloud Computer (24/7)</text>
              <text x="814" y="213" fontSize="10" fill="#94A3B8">Xvfb + WebRTC / noVNC</text>
              <text x="814" y="231" fontSize="10" fill="#94A3B8">R2 Snapshots + KMS Auth</text>
              <rect x="802" y="274" width="182" height="96" rx="6" fill="#1E293B" stroke="#334155" />
              <text x="814" y="297" fontSize="11" fontWeight="600" fill="#F8FAFC">Multimedia Studio</text>
              <text x="814" y="315" fontSize="10" fill="#94A3B8">Remotion · FFmpeg</text>
              <text x="814" y="333" fontSize="10" fill="#94A3B8">WeasyPrint · Marp / PPTX</text>
              <text x="814" y="351" fontSize="10" fill="#94A3B8">fal.ai / Replicate Gateway</text>

              {/* Arrow 4 -> 5 */}
              <path d="M1000 210 L1026 210" stroke="#2563EB" strokeWidth="2" />
              <polygon points="1026,205 1036,210 1026,215" fill="#2563EB" />

              {/* Plane 5: Split-Screen UI */}
              <rect x="1036" y="28" width="184" height="364" rx="10" fill="#FFFFFF" stroke="#93C5FD" />
              <text x="1052" y="56" fontSize="13" fontWeight="700" fill="#1D4ED8">5. Workspace UI</text>
              <rect x="1052" y="76" width="152" height="66" rx="6" fill="#EFF6FF" stroke="#BFDBFE" />
              <text x="1064" y="99" fontSize="11" fontWeight="600" fill="#0F172A">Left Control Stream</text>
              <text x="1064" y="117" fontSize="10" fill="#475569">Plan, HITL, Step Logs</text>
              <rect x="1052" y="156" width="152" height="66" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="1064" y="179" fontSize="11" fontWeight="600" fill="#0F172A">Live Computer Tab</text>
              <text x="1064" y="197" fontSize="10" fill="#475569">Take Control Override</text>
              <rect x="1052" y="236" width="152" height="66" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="1064" y="259" fontSize="11" fontWeight="600" fill="#0F172A">Code &amp; Diffs Tab</text>
              <text x="1064" y="277" fontSize="10" fill="#475569">AST Tree + PR Diffs</text>
              <rect x="1052" y="316" width="152" height="54" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
              <text x="1064" y="339" fontSize="11" fontWeight="600" fill="#0F172A">Preview &amp; Media</text>
              <text x="1064" y="355" fontSize="10" fill="#475569">Tunnel + Studio Players</text>
            </svg>
          </div>
        </div>
      )}

      {activeDocTab === 'context' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Progressive SKILL.md Loader (On-Demand Injection)
            </h2>
            <p className="text-xs text-slate-600">
              Only 1-line skill summaries reside in the base index. Select a domain skill below to inspect its on-demand body and verified KV-cache prefix hash.
            </p>
            <div className="space-y-2">
              {SKILL_REGISTRY.map((skill) => (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => setSelectedSkillId(skill.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedSkillId === skill.id
                      ? 'bg-blue-50 border-blue-600'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="font-mono text-xs font-semibold text-slate-900">{skill.id}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{skill.summary}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">Assembled KV-Cache Prompt</span>
              <span className="font-mono text-emerald-700">
                Static Prefix Hash: {previewPrompt.staticPrefixHash}
              </span>
            </div>
            <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed whitespace-pre-wrap">
              {previewPrompt.fullPrompt}
            </pre>
          </div>
        </div>
      )}

      {activeDocTab === 'schema' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              PostgreSQL Control Plane & Billing Ledger DDL
            </h2>
            <span className="font-mono text-xs text-slate-500">src/core/dbSchema.ts</span>
          </div>
          <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed">
            {POSTGRES_DDL_SCHEMA}
          </pre>
        </div>
      )}

      {activeDocTab === 'ts_infra' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Open-Source Agent Synthesis & TypeScript Infrastructure Contracts
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Unifies OpenHands CodeAct, Aider RepoMap, Cline HITL, SWE-agent ACI, Goose MCP, and Google AI Ship behind typed retry policies and Saga compensation.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500">src/core/platformArchitecture.ts</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {OPEN_SOURCE_AGENT_PROFILES.map((profile) => (
                <div
                  key={profile.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-slate-900">{profile.name}</div>
                  <div className="text-[11px] font-mono text-blue-700">{profile.inspiredBy}</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {profile.primaryPattern}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
              {Object.entries(ACTIVITY_RETRY_POLICIES).map(([key, policy]) => (
                <div
                  key={key}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[11px]"
                >
                  <div className="font-semibold text-slate-900">{key}</div>
                  <div className="text-slate-600 mt-0.5 tabular-nums">
                    max {policy.maximumAttempts}x · {policy.initialIntervalMs}ms
                  </div>
                </div>
              ))}
            </div>

            <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed">
              {PLATFORM_ARCHITECTURE_BLUEPRINT_TS}
            </pre>
          </div>
        </div>
      )}

      {activeDocTab === 'python_e2b' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Python FastAPI Service: E2B MicroVMs, Persistent Snapshots & Xvfb WebRTC/noVNC
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Isolates untrusted code inside E2B Firecracker VMs, persists S3/R2 zstd snapshots + AES-256-GCM cookies, and streams Xvfb :99 for Take Control.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500">backend/app/main.py</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {[
                {
                  route: 'POST /sandboxes',
                  desc: 'Provisions E2B microVM, hydrates optional snapshot, boots Xvfb :99 + Fluxbox + x11vnc + websockify',
                },
                {
                  route: 'POST /sandboxes/{id}/take-control',
                  desc: 'Toggles agent vs operator input mutex, returns WebRTC SDP signaling URL & noVNC WSS ticket',
                },
                {
                  route: 'POST /sandboxes/{id}/webrtc/offer',
                  desc: 'Negotiates aiortc SDP offer/answer for low-latency Xvfb video + take-control DataChannel',
                },
                {
                  route: 'WS /ws/sandboxes/{id}/novnc',
                  desc: 'Ticket-authenticated WebSocket proxy to port 6080 enforcing operator input ownership',
                },
                {
                  route: 'POST /sandboxes/{id}/snapshots',
                  desc: 'Packs /workspace as zstd tarball with SHA-256 checksum & AES-256-GCM browser profile',
                },
                {
                  route: 'DELETE /sandboxes/{id}',
                  desc: 'Auto-snapshots persistent Cloud PC workspace before cleanly killing the E2B microVM',
                },
              ].map((ep) => (
                <div key={ep.route} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-mono font-semibold text-blue-700 text-[11px]">{ep.route}</div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{ep.desc}</p>
                </div>
              ))}
            </div>

            <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed">
{`# backend/app/display_stream.py — Xvfb :99 + x11vnc + noVNC WebSocket Bootstrap
Xvfb :99 -screen 0 1440x900x24 -ac +extension GLX +render -noreset &
fluxbox -display :99 &
x11vnc -display :99 -rfbport 5900 -localhost -forever -shared -nopw &
websockify --web=/usr/share/novnc 6080 127.0.0.1:5900 &

# Start Python Service locally (backend/requirements.txt):
uvicorn app.main:app --host 0.0.0.0 --port 8000`}
            </pre>
          </div>
        </div>
      )}

      {activeDocTab === 'temporal' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Temporal Durable Workflow & Orchestrator State Machine
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Deterministic workflow handling trigger ingestion, Planning Agent, HITL signal pause with VM hibernation, CodeAct 3-strike loop breaker, Wide Research fan-out, and Critic verification.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500">src/core/temporalWorkflow.ts</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              {[
                { from: 'QUEUED', to: 'PLANNING | FAILED' },
                { from: 'PLANNING', to: 'AWAITING_HITL | EXECUTING | FAILED' },
                { from: 'AWAITING_HITL', to: 'EXECUTING | PLANNING | HIBERNATED | FAILED' },
                { from: 'EXECUTING', to: 'WIDE_RESEARCH | VERIFYING | AWAITING_HITL | HIBERNATED | FAILED' },
                { from: 'WIDE_RESEARCH', to: 'EXECUTING | VERIFYING | AWAITING_HITL | FAILED' },
                { from: 'VERIFYING', to: 'COMPLETED | EXECUTING | AWAITING_HITL | FAILED' },
              ].map((row) => (
                <div
                  key={row.from}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px]"
                >
                  <div className="font-semibold text-slate-900">{row.from}</div>
                  <div className="text-blue-700 mt-0.5">→ {row.to}</div>
                </div>
              ))}
            </div>

            <pre className="font-mono text-[11px] bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed">
              {TEMPORAL_WORKER_BLUEPRINT}
            </pre>
          </div>
        </div>
      )}

      {activeDocTab === 'roadmap' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BUILD_PHASES.map((item) => (
            <div
              key={item.phase}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="text-xs font-mono font-semibold text-blue-700">{item.phase}</div>
                <h2 className="font-display text-base font-bold text-slate-900">{item.title}</h2>
                <p className="font-mono text-[11px] text-slate-500">{item.stack}</p>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {item.deliverables.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">Exit Criteria:</span>{' '}
                {item.exitCriteria}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
