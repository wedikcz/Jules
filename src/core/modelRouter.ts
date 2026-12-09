import { PerformanceMode } from './contracts';

export type AgentRole = 'planning' | 'codeact' | 'sub_agent' | 'critic' | 'summarizer';

export interface ModelRouteProfile {
  primaryModel: string;
  fallbackChain: string[];
  geminiRuntimeModel: string;
  thinkingDepth: 'LOW' | 'MEDIUM' | 'HIGH';
  inputCostPer1M: number;
  cachedInputCostPer1M: number;
  outputCostPer1M: number;
}

const ROUTE_TABLE: Record<PerformanceMode, Record<AgentRole, ModelRouteProfile>> = {
  lite: {
    planning: {
      primaryModel: 'gemini-4-hydrogen (Lite)',
      fallbackChain: ['gemini-3.1-flash-lite', 'qwen-2.5-coder-32b'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.15,
      cachedInputCostPer1M: 0.0375,
      outputCostPer1M: 0.6,
    },
    codeact: {
      primaryModel: 'gemini-3.1-flash-lite',
      fallbackChain: ['gemini-4-hydrogen', 'claude-haiku-4.5'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.1,
      cachedInputCostPer1M: 0.025,
      outputCostPer1M: 0.4,
    },
    sub_agent: {
      primaryModel: 'gemini-3.1-flash-lite',
      fallbackChain: ['qwen-2.5-coder-32b'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.1,
      cachedInputCostPer1M: 0.025,
      outputCostPer1M: 0.4,
    },
    critic: {
      primaryModel: 'gemini-4-hydrogen',
      fallbackChain: ['claude-haiku-4.5'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.15,
      cachedInputCostPer1M: 0.0375,
      outputCostPer1M: 0.6,
    },
    summarizer: {
      primaryModel: 'gemini-3.1-flash-lite',
      fallbackChain: ['gemini-4-hydrogen'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.1,
      cachedInputCostPer1M: 0.025,
      outputCostPer1M: 0.4,
    },
  },
  standard: {
    planning: {
      primaryModel: 'gemini-4-hydrogen (Balanced)',
      fallbackChain: ['claude-sonnet-4.5', 'gemini-4-neon'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'MEDIUM',
      inputCostPer1M: 0.5,
      cachedInputCostPer1M: 0.125,
      outputCostPer1M: 2.0,
    },
    codeact: {
      primaryModel: 'claude-sonnet-4.5',
      fallbackChain: ['gemini-4-hydrogen', 'gpt-4.1'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'MEDIUM',
      inputCostPer1M: 3.0,
      cachedInputCostPer1M: 0.3,
      outputCostPer1M: 15.0,
    },
    sub_agent: {
      primaryModel: 'gemini-4-hydrogen',
      fallbackChain: ['gemini-3.1-flash-lite'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.15,
      cachedInputCostPer1M: 0.0375,
      outputCostPer1M: 0.6,
    },
    critic: {
      primaryModel: 'claude-sonnet-4.5',
      fallbackChain: ['gemini-4-hydrogen'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'HIGH',
      inputCostPer1M: 3.0,
      cachedInputCostPer1M: 0.3,
      outputCostPer1M: 15.0,
    },
    summarizer: {
      primaryModel: 'gemini-4-hydrogen',
      fallbackChain: ['gemini-3.1-flash-lite'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.15,
      cachedInputCostPer1M: 0.0375,
      outputCostPer1M: 0.6,
    },
  },
  max: {
    planning: {
      primaryModel: 'gemini-4-neon (Frontier)',
      fallbackChain: ['claude-opus-4.5', 'gemini-4-hydrogen'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'HIGH',
      inputCostPer1M: 2.5,
      cachedInputCostPer1M: 0.625,
      outputCostPer1M: 10.0,
    },
    codeact: {
      primaryModel: 'claude-opus-4.5',
      fallbackChain: ['gemini-4-neon', 'gemini-4-hydrogen'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'HIGH',
      inputCostPer1M: 15.0,
      cachedInputCostPer1M: 1.5,
      outputCostPer1M: 75.0,
    },
    sub_agent: {
      primaryModel: 'gemini-4-hydrogen',
      fallbackChain: ['claude-sonnet-4.5'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'MEDIUM',
      inputCostPer1M: 0.5,
      cachedInputCostPer1M: 0.125,
      outputCostPer1M: 2.0,
    },
    critic: {
      primaryModel: 'gemini-4-carbon (Adversarial)',
      fallbackChain: ['claude-opus-4.5', 'gemini-4-hydrogen'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'HIGH',
      inputCostPer1M: 5.0,
      cachedInputCostPer1M: 1.25,
      outputCostPer1M: 20.0,
    },
    summarizer: {
      primaryModel: 'gemini-4-hydrogen',
      fallbackChain: ['gemini-3.1-flash-lite'],
      geminiRuntimeModel: 'gemini-4-hydrogen',
      thinkingDepth: 'LOW',
      inputCostPer1M: 0.15,
      cachedInputCostPer1M: 0.0375,
      outputCostPer1M: 0.6,
    },
  },
};

export function routeModel(mode: PerformanceMode, role: AgentRole): ModelRouteProfile {
  return ROUTE_TABLE[mode][role];
}

export function escalatePerformanceMode(current: PerformanceMode): PerformanceMode {
  if (current === 'lite') return 'standard';
  return 'max';
}

export function estimateStepTokenCostUsd(
  profile: ModelRouteProfile,
  tokens: { promptTokens: number; completionTokens: number; cachedTokens: number }
): number {
  const uncachedPrompt = Math.max(0, tokens.promptTokens - tokens.cachedTokens);
  const inputUsd = (uncachedPrompt / 1_000_000) * profile.inputCostPer1M;
  const cachedUsd = (tokens.cachedTokens / 1_000_000) * profile.cachedInputCostPer1M;
  const outputUsd = (tokens.completionTokens / 1_000_000) * profile.outputCostPer1M;
  return Number((inputUsd + cachedUsd + outputUsd).toFixed(6));
}
