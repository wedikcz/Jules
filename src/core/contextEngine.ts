export interface SkillDefinition {
  id: string;
  name: string;
  summary: string;
  fullInstructions: string;
}

export const SKILL_REGISTRY: SkillDefinition[] = [
  {
    id: 'git-pr-lifecycle',
    name: 'Git & PR Lifecycle',
    summary: 'Branch isolation, surgical unified diffs, CI check recovery, and PR templates.',
    fullInstructions: [
      '1. Never commit directly to protected branches (main/production). Create feature/agent-<id> branches.',
      '2. Prefer surgical search-and-replace diffs over rewriting entire files.',
      '3. Run git diff --stat and unit tests before opening a Pull Request.',
    ].join('\n'),
  },
  {
    id: 'remotion-video-studio',
    name: 'Remotion Programmatic Video',
    summary: 'React-based 1080p MP4 video composition, FFmpeg audio muxing, and frame verification.',
    fullInstructions: [
      '1. Compose scenes in /workspace/media/remotion/Root.tsx at 30fps (1920x1080).',
      '2. Render frames via npx remotion render and normalize audio loudness (-14 LUFS) with FFmpeg.',
      '3. Verify keyframe thumbnails at 0%, 50%, and 90% timestamps before publishing.',
    ].join('\n'),
  },
  {
    id: 'weasyprint-pdf-reports',
    name: 'WeasyPrint HTML-to-PDF Reports',
    summary: 'Print-grade CSS paged media layout, tabular KPI grids, and vector charts to PDF.',
    fullInstructions: [
      '1. Author semantic HTML5 + @page CSS rules (A4, 18mm margin, running footers).',
      '2. Embed local crisp assets from /workspace/assets/ rather than external URLs.',
      '3. Compile via weasyprint report.html output.pdf and verify page count.',
    ].join('\n'),
  },
  {
    id: 'playwright-visual-critic',
    name: 'Playwright Hybrid Visual Critic',
    summary: 'DOM accessibility tree + coordinate grounding, console checks, and mobile viewport audit.',
    fullInstructions: [
      '1. Launch headless Chromium at 1440x900 and 390x844 viewports.',
      '2. Assert zero console.error / pageerror events and zero failed 5xx network calls.',
      '3. Capture screenshots and verify interactive controls update DOM state.',
    ].join('\n'),
  },
];

export function buildProgressiveSkillIndex(skills: SkillDefinition[] = SKILL_REGISTRY): string {
  return skills.map((s) => `- ${s.id} (${s.name}): ${s.summary}`).join('\n');
}

export function loadSkillOnDemand(skillId: string): SkillDefinition | null {
  return SKILL_REGISTRY.find((s) => s.id === skillId) ?? null;
}

export interface OffloadedLogResult {
  logFilePath: string;
  totalLines: number;
  tailLines: string;
  errorSummary: string | null;
  savedTokensEstimate: number;
}

export function offloadVerboseLog(
  stepId: string,
  rawOutput: string,
  maxTailLines = 20
): OffloadedLogResult {
  const lines = rawOutput.split('\n');
  const tail = lines.slice(-maxTailLines).join('\n');
  const errorLine =
    lines.find((line) => /\b(error|exception|failed|err!|fatal|panic)\b/i.test(line)) ?? null;

  const fullChars = rawOutput.length;
  const tailChars = tail.length;
  const savedTokensEstimate = Math.max(0, Math.floor((fullChars - tailChars) / 4));

  return {
    logFilePath: `/workspace/.agent/logs/${stepId}.log`,
    totalLines: lines.length,
    tailLines: tail,
    errorSummary: errorLine ? errorLine.trim() : null,
    savedTokensEstimate,
  };
}

export const STATIC_AGENT_PREFIX = `JULES_MANUS_RUNTIME_V2_STATIC_PREFIX
Role: Autonomous Engineering & Multimedia CodeAct Agent.
Workspace State Dir: /workspace/.agent/{plan.md,todo.md,findings.md,decisions.md,logs/}
Rules:
1. Externalize long-horizon working notes to /workspace/.agent/ rather than chat history.
2. Load SKILL.md bodies on demand only when task requires that domain playbook.
3. Offload verbose command logs and inspect bounded tails + error signatures.
4. Keep this prefix byte-for-byte immutable per session for maximum KV-cache hit rate.`;

export function buildKvCacheFriendlyPrompt(dynamicContext: {
  skillIndex: string;
  activeSkills: string[];
  recentTail: string;
  userObjective: string;
}): {
  staticPrefixHash: string;
  fullPrompt: string;
} {
  // Deterministic lightweight FNV-1a hash of the static prefix to verify cache stability
  let hash = 2166136261;
  for (let i = 0; i < STATIC_AGENT_PREFIX.length; i++) {
    hash ^= STATIC_AGENT_PREFIX.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const staticPrefixHash = `fnv1a_${(hash >>> 0).toString(16)}`;

  const fullPrompt = [
    STATIC_AGENT_PREFIX,
    '--- AVAILABLE SKILLS INDEX ---',
    dynamicContext.skillIndex,
    dynamicContext.activeSkills.length > 0
      ? `--- LOADED SKILL BODIES ---\n${dynamicContext.activeSkills.join('\n\n')}`
      : '',
    dynamicContext.recentTail ? `--- RECENT LOG TAIL ---\n${dynamicContext.recentTail}` : '',
    `--- OBJECTIVE ---\n${dynamicContext.userObjective}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return { staticPrefixHash, fullPrompt };
}
