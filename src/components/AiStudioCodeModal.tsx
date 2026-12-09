import React, { useState } from 'react';
import { Check, Copy, Terminal, X } from 'lucide-react';
import { AgentTask } from '../core/contracts';

interface AiStudioCodeModalProps {
  open: boolean;
  onClose: () => void;
  task: AgentTask;
}

export const AiStudioCodeModal: React.FC<AiStudioCodeModalProps> = ({ open, onClose, task }) => {
  const [activeLang, setActiveLang] = useState<'typescript' | 'python' | 'curl' | 'temporal'>('typescript');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const modelName =
    task.performanceMode === 'max'
      ? 'gemini-2.5-pro'
      : task.performanceMode === 'lite'
        ? 'gemini-2.0-flash-lite'
        : 'gemini-2.5-flash';

  const sanitizedPrompt = task.trigger.prompt.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const sanitizedTitle = task.title.replace(/"/g, '\\"');

  const tsCode = `// Google AI Studio — Production SDK Export (@google/genai)
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function runAutonomousEngineeringTask() {
  const response = await ai.models.generateContent({
    model: '${modelName}',
    contents: [
      {
        role: 'user',
        parts: [
          { text: "System Objective: ${sanitizedTitle}" },
          { text: "${sanitizedPrompt}" }
        ]
      }
    ],
    config: {
      systemInstruction: "You are an autonomous engineering orchestrator operating inside an isolated E2B microVM. Output structured CodeAct execution plans, unified diffs, and verification assertions.",
      temperature: ${task.performanceMode === 'max' ? 0.2 : 0.7},
      thinkingConfig: {
        thinkingLevel: ${task.performanceMode === 'max' ? 'ThinkingLevel.MEDIUM' : 'ThinkingLevel.LOW'},
      },
    },
  });

  console.log('Gemini Planning Output:', response.text);
}

runAutonomousEngineeringTask().catch(console.error);`;

  const pythonCode = `# Google AI Studio — Python SDK Export (google-genai)
from google import genai
from google.genai import types
import os

client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))

response = client.models.generate_content(
    model="${modelName}",
    contents=[
        "Task Title: ${sanitizedTitle}",
        "Objective: ${sanitizedPrompt}",
    ],
    config=types.GenerateContentConfig(
        system_instruction=(
            "You are an autonomous software engineering and cloud computer orchestrator. "
            "Emit deterministic plan.md steps, unified diffs, and headless browser tests."
        ),
        temperature=${task.performanceMode === 'max' ? 0.2 : 0.7},
        thinking_config=types.ThinkingConfig(
            thinking_level="${task.performanceMode === 'max' ? 'MEDIUM' : 'LOW'}"
        ),
    ),
)

print(response.text)`;

  const curlCode = `# Google AI Studio — REST API Export
curl "https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=\${GEMINI_API_KEY}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "contents": [
      {
        "role": "user",
        "parts": [
          { "text": "Task: ${sanitizedTitle}\\nPrompt: ${sanitizedPrompt}" }
        ]
      }
    ],
    "generationConfig": {
      "temperature": ${task.performanceMode === 'max' ? 0.2 : 0.7}
    }
  }'`;

  const temporalCode = `// Temporal.io + E2B MicroVM Orchestrator Contract
import { proxyActivities, defineSignal, defineQuery } from '@temporalio/workflow';
import type { WorkflowActivities, HitlSignalPayload } from './temporalWorkflow';

const activities = proxyActivities<WorkflowActivities>({
  startToCloseTimeout: '15 minutes',
  retry: { initialInterval: '2s', backoffCoefficient: 2, maximumAttempts: 4 },
});

export const hitlDecisionSignal = defineSignal<[HitlSignalPayload]>('hitlDecision');
export const taskQuery = defineQuery('taskState');

export async function executeJulesManusWorkflow(taskId: string) {
  // 1. Provision isolated E2B Firecracker sandbox
  const vm = await activities.provisionComputeSandbox({ taskId, computeMode: '${task.computeMode}' });
  
  // 2. Run Gemini 2.5 Planning Agent
  const plan = await activities.runPlanningAgent({ taskId, mode: '${task.performanceMode}' });
  
  // 3. Pause for HITL approval or execute CodeAct loop
  return { vmId: vm.vmId, status: 'COMPLETED' };
}`;

  const currentCode =
    activeLang === 'typescript'
      ? tsCode
      : activeLang === 'python'
        ? pythonCode
        : activeLang === 'curl'
          ? curlCode
          : temporalCode;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="get-code-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 id="get-code-heading" className="font-display text-sm font-bold text-slate-900">
              Google AI Studio — Get Code & SDK Export
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Get Code dialog"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language Tabs & Copy Button */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div
            role="tablist"
            aria-label="Code language selection"
            className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-lg"
          >
            {[
              { id: 'typescript', label: 'TypeScript (@google/genai)' },
              { id: 'python', label: 'Python (SDK)' },
              { id: 'curl', label: 'cURL' },
              { id: 'temporal', label: 'Temporal TS' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeLang === tab.id}
                onClick={() => setActiveLang(tab.id as typeof activeLang)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeLang === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Code
              </>
            )}
          </button>
        </div>

        {/* Code Content Viewport */}
        <div className="flex-1 p-4 bg-slate-900 text-slate-100 overflow-auto font-mono text-xs leading-relaxed">
          <pre className="whitespace-pre-wrap">{currentCode}</pre>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Model: <strong className="font-mono text-slate-800">{modelName}</strong></span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
