import React, { useState } from 'react';
import { Globe, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { PerformanceMode } from '../core/contracts';

interface AiStudioConfigModalProps {
  open: boolean;
  onClose: () => void;
  performanceMode: PerformanceMode;
  onChangeMode: (mode: PerformanceMode) => void;
  systemInstruction: string;
  onSaveSystemInstruction: (instruction: string) => void;
}

export const AiStudioConfigModal: React.FC<AiStudioConfigModalProps> = ({
  open,
  onClose,
  performanceMode,
  onChangeMode,
  systemInstruction,
  onSaveSystemInstruction,
}) => {
  const [temperature, setTemperature] = useState(performanceMode === 'max' ? 0.2 : 0.7);
  const [searchGrounding, setSearchGrounding] = useState(true);
  const [draftInstruction, setDraftInstruction] = useState(systemInstruction);
  const [savedNote, setSavedNote] = useState(false);

  if (!open) return null;

  const handleSave = () => {
    onSaveSystemInstruction(draftInstruction);
    setSavedNote(true);
    setTimeout(() => {
      setSavedNote(false);
      onClose();
    }, 600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-studio-config-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 id="ai-studio-config-heading" className="font-display text-sm font-bold text-slate-900">
              Google AI Studio — Model & Generation Parameters
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close parameters dialog"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Model Selector */}
          <div>
            <label htmlFor="ai-studio-model" className="block text-xs font-semibold text-slate-700 mb-1">
              Gemini Foundation Model
            </label>
            <select
              id="ai-studio-model"
              value={performanceMode}
              onChange={(e) => {
                const mode = e.target.value as PerformanceMode;
                onChangeMode(mode);
                setTemperature(mode === 'max' ? 0.2 : 0.7);
              }}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="standard">models/gemini-2.5-flash (Balanced Reasoning & High Speed)</option>
              <option value="max">models/gemini-2.5-pro (Frontier Reasoning & AST Synthesis)</option>
              <option value="lite">models/gemini-2.0-flash-lite (Cost-Optimized Low Latency)</option>
            </select>
          </div>

          {/* Temperature Slider */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="ai-studio-temp" className="text-xs font-semibold text-slate-700">
                Temperature
              </label>
              <span className="font-mono text-xs tabular-nums text-slate-600">
                {temperature.toFixed(2)}
              </span>
            </div>
            <input
              id="ai-studio-temp"
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-blue-600"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Lower values (0.0–0.3) produce deterministic code diffs and strict schema adherence.
            </p>
          </div>

          {/* Google Search Grounding Toggle */}
          <div className="flex items-center justify-between p-3 border border-slate-200 rounded-lg bg-slate-50">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Globe className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Google Search Grounding
              </div>
              <p className="text-[11px] text-slate-500">
                Ground plan synthesis with live web documentation and package releases.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={searchGrounding}
              onClick={() => setSearchGrounding((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                searchGrounding ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  searchGrounding ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* System Instructions Editor */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="ai-studio-sys" className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                System Instructions
              </label>
              <span className="text-[11px] font-mono text-slate-500">KV-Cache Prefix</span>
            </div>
            <textarea
              id="ai-studio-sys"
              rows={4}
              value={draftInstruction}
              onChange={(e) => setDraftInstruction(e.target.value)}
              className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <span className="text-xs text-emerald-700 font-medium">
            {savedNote ? 'Parameters saved!' : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Apply Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
