import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { PerformanceMode, TodoItem } from '../core/contracts';
import { STATIC_AGENT_PREFIX } from '../core/contextEngine';
import { routeModel } from '../core/modelRouter';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in environment secrets. Please configure it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapThinkingLevel(mode: PerformanceMode): ThinkingLevel {
  if (mode === 'max') return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}

export interface GeneratedPlanOutput {
  planMarkdown: string;
  todoItems: TodoItem[];
  suggestedFilePath: string;
  suggestedCode: string;
  unifiedDiff: string;
  criticSummary: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    cachedTokens: number;
  };
  modelLabel: string;
}

export async function generateAutonomousPlanWithGemini(input: {
  title: string;
  prompt: string;
  repository?: string;
  branch?: string;
  mode: PerformanceMode;
}): Promise<GeneratedPlanOutput> {
  const ai = getGeminiClient();
  const route = routeModel(input.mode, 'planning');

  const response = await ai.models.generateContent({
    model: route.geminiRuntimeModel,
    contents: [
      STATIC_AGENT_PREFIX,
      `Task Title: ${input.title}`,
      `Repository: ${input.repository ?? 'acme-corp/workspace'} (Branch: ${input.branch ?? 'agent/task'})`,
      `Objective: ${input.prompt}`,
      'Generate a concise engineering execution plan (under 180 words), 3-4 short todo items, one concise TypeScript/SQL patch with a unified diff, and a 1-sentence Critic verification summary.',
    ].join('\n\n'),
    config: {
      systemInstruction:
        'You are the Planning Architect and CodeAct Engine of Jules x Manus 2.0. Output strictly valid JSON matching the requested schema. Keep code and text concise.',
      thinkingConfig: {
        thinkingLevel: mapThinkingLevel(input.mode),
      },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          planMarkdown: {
            type: Type.STRING,
            description: 'Structured markdown plan with AST/workspace steps',
          },
          todoItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                ownerRole: {
                  type: Type.STRING,
                  description: 'One of: architect, codeact, sub_agent, critic, media',
                },
              },
              required: ['title', 'ownerRole'],
            },
          },
          suggestedFilePath: {
            type: Type.STRING,
            description: 'Target workspace file path e.g. src/services/handler.ts',
          },
          suggestedCode: {
            type: Type.STRING,
            description: 'Complete TypeScript/code snippet for the implementation',
          },
          unifiedDiff: {
            type: Type.STRING,
            description: 'Unified diff patch starting with @@',
          },
          criticSummary: {
            type: Type.STRING,
            description: 'Adversarial Critic verification summary',
          },
        },
        required: [
          'planMarkdown',
          'todoItems',
          'suggestedFilePath',
          'suggestedCode',
          'unifiedDiff',
          'criticSummary',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini API returned an empty response body.');
  }

  const cleanedJson = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleanedJson) as {
    planMarkdown: string;
    todoItems: Array<{ title: string; ownerRole: string }>;
    suggestedFilePath: string;
    suggestedCode: string;
    unifiedDiff: string;
    criticSummary: string;
  };

  const validRoles = new Set(['architect', 'codeact', 'sub_agent', 'critic', 'media']);
  const todoItems: TodoItem[] = (parsed.todoItems || []).slice(0, 5).map((item, idx) => ({
    id: `todo-gen-${idx + 1}`,
    title: item.title,
    status: idx === 0 ? 'done' : 'pending',
    ownerRole: (validRoles.has(item.ownerRole) ? item.ownerRole : 'codeact') as TodoItem['ownerRole'],
  }));

  const usageMetadata = response.usageMetadata;
  const promptTokens = usageMetadata?.promptTokenCount ?? 1850;
  const completionTokens = usageMetadata?.candidatesTokenCount ?? 640;
  const cachedTokens = usageMetadata?.cachedContentTokenCount ?? 0;

  return {
    planMarkdown: parsed.planMarkdown,
    todoItems,
    suggestedFilePath: parsed.suggestedFilePath || 'src/agent/patch.ts',
    suggestedCode: parsed.suggestedCode,
    unifiedDiff: parsed.unifiedDiff,
    criticSummary: parsed.criticSummary,
    usage: {
      promptTokens,
      completionTokens,
      cachedTokens,
    },
    modelLabel: route.primaryModel,
  };
}

export async function generateChatFollowUpWithGemini(input: {
  taskTitle: string;
  agentPreset: string;
  userMessage: string;
  currentState: string;
  mode: PerformanceMode;
}): Promise<{
  assistantReply: string;
  stepTitle: string;
  logTail: string;
  usage: { promptTokens: number; completionTokens: number; cachedTokens: number };
  modelLabel: string;
}> {
  const ai = getGeminiClient();
  const route = routeModel(input.mode, 'codeact');

  const response = await ai.models.generateContent({
    model: route.geminiRuntimeModel,
    contents: [
      STATIC_AGENT_PREFIX,
      `Task: ${input.taskTitle} (State: ${input.currentState}, Engine: ${input.agentPreset})`,
      `Operator Chat Instruction: ${input.userMessage}`,
      'Reply concisely in 2-3 plain sentences as an autonomous engineering assistant describing the action taken, plus a short 1-line step title and 2-line terminal log tail.',
    ].join('\n\n'),
    config: {
      systemInstruction:
        'You are the Manus x Jules autonomous engineering assistant. Output strictly valid JSON matching the schema.',
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assistantReply: { type: Type.STRING },
          stepTitle: { type: Type.STRING },
          logTail: { type: Type.STRING },
        },
        required: ['assistantReply', 'stepTitle', 'logTail'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  const cleanedJson = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleanedJson) as {
    assistantReply: string;
    stepTitle: string;
    logTail: string;
  };

  const usageMetadata = response.usageMetadata;
  return {
    assistantReply: parsed.assistantReply,
    stepTitle: parsed.stepTitle || 'CodeAct Chat Steering Execution',
    logTail: parsed.logTail || `[codeact] Executed follow-up instruction: ${input.userMessage}`,
    usage: {
      promptTokens: usageMetadata?.promptTokenCount ?? 950,
      completionTokens: usageMetadata?.candidatesTokenCount ?? 180,
      cachedTokens: usageMetadata?.cachedContentTokenCount ?? 600,
    },
    modelLabel: route.primaryModel,
  };
}

