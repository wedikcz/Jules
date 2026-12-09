import React, { useState } from 'react';
import {
  Camera,
  Crosshair,
  Hand,
  Lock,
  Monitor,
  Play,
  RefreshCw,
} from 'lucide-react';
import { AgentTask } from '../core/contracts';

interface LiveComputerTabProps {
  task: AgentTask;
  onToggleTakeControl: (
    taskId: string,
    active: boolean,
    streamProtocol?: 'webrtc' | 'novnc'
  ) => Promise<void>;
  onNavigate: (taskId: string, url: string) => Promise<void>;
  onSnapshot: (taskId: string) => Promise<void>;
}

export const LiveComputerTab: React.FC<LiveComputerTabProps> = ({
  task,
  onToggleTakeControl,
  onNavigate,
  onSnapshot,
}) => {
  const session = task.browserSession;
  const [urlInput, setUrlInput] = useState(session.currentUrl);
  const [showDomOverlay, setShowDomOverlay] = useState(true);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [authNote, setAuthNote] = useState<string | null>(null);
  const protocol = session.streamProtocol || 'webrtc';

  const handleNavigateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    await onNavigate(task.id, urlInput.trim());
  };

  return (
    <div className="flex flex-col h-full">
      {/* Cloud Computer Control Bar */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
            <Monitor className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            {session.vmId}
          </span>
          <span aria-hidden="true">·</span>
          <span>{session.displayResolution}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
            <Lock className="w-3 h-3" aria-hidden="true" />
            {session.profileEncrypted ? 'AES-256-GCM Profile' : 'Unencrypted'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-500">R2: {session.lastSnapshotId}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Live stream transport protocol"
            className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-md"
          >
            {(['webrtc', 'novnc'] as const).map((proto) => (
              <button
                key={proto}
                type="button"
                onClick={() => onToggleTakeControl(task.id, session.takeoverActive, proto)}
                className={`px-2 py-1 text-[11px] font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  protocol === proto
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {proto === 'webrtc' ? 'WebRTC' : 'noVNC'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowDomOverlay((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showDomOverlay
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            DOM Grounding
          </button>

          <button
            type="button"
            onClick={() => onSnapshot(task.id)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            Save Snapshot
          </button>

          <button
            type="button"
            onClick={() => onToggleTakeControl(task.id, !session.takeoverActive, protocol)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              session.takeoverActive
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {session.takeoverActive ? (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Release to Agent
              </>
            ) : (
              <>
                <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                Take Control
              </>
            )}
          </button>
        </div>
      </div>

      {/* Takeover Status Strip */}
      {session.takeoverActive && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-4 text-xs text-amber-900">
          <span>
            Direct operator control active. Autonomous mouse/keyboard events are suspended for SSO, 2FA, or CAPTCHA verification.
          </span>
          <span className="font-mono font-semibold shrink-0">
            {protocol === 'webrtc' ? 'WebRTC DataChannel: OPERATOR' : 'noVNC :6080: OPERATOR'}
          </span>
        </div>
      )}

      {/* Virtual Browser Chrome + Stream Surface */}
      <div className="flex-1 p-4 bg-slate-900 flex flex-col gap-3 min-h-[460px]">
        <form onSubmit={handleNavigateSubmit} className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Reload virtual browser"
            onClick={() => onNavigate(task.id, session.currentUrl)}
            className="p-2 text-slate-300 hover:text-white bg-slate-800 border border-slate-700 rounded-md"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <input
            type="text"
            aria-label="Virtual browser URL"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            className="flex-1 font-mono text-xs bg-slate-800 border border-slate-700 text-slate-100 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium bg-slate-700 text-slate-100 rounded-md hover:bg-slate-600 whitespace-nowrap shrink-0"
          >
            Go
          </button>
        </form>

        {/* Simulated Xvfb Display Canvas */}
        <div className="relative flex-1 bg-white rounded-lg border border-slate-700 overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium text-slate-900 truncate">{session.pageTitle}</span>
            <span className="font-mono text-[11px] text-slate-500 truncate">{session.currentUrl}</span>
          </div>

          <div className="relative flex-1 p-6 bg-slate-50 flex flex-col justify-between">
            <div className="max-w-lg space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-mono text-slate-500">
                  Cloud Computer Xvfb Stream · {session.mode === 'persistent' ? '24/7 Persistent Workspace' : 'Ephemeral MicroVM'}
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Authenticated Tenant Session & Browser Automation
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Hybrid Playwright + coordinate grounding inspects live accessibility trees and screenshots simultaneously. Encrypted cookies remain isolated per tenant KMS key.
                </p>
              </div>

              {session.takeoverActive ? (
                <div className="p-4 bg-white border border-amber-300 rounded-lg space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Interactive 2FA / Operator Challenge Prompt
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Enter 2FA verification code"
                      placeholder="Enter 6-digit SSO code (e.g. 482910)"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                      className="flex-1 font-mono text-xs border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!twoFactorCode.trim()) return;
                        setAuthNote(`Verified code ${twoFactorCode} inside encrypted browser profile.`);
                        setTwoFactorCode('');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      Verify Session
                    </button>
                  </div>
                  {authNote && <p className="text-xs text-emerald-700 font-medium">{authNote}</p>}
                </div>
              ) : (
                <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-600">
                  Agent browser driver active. Click <strong className="text-slate-900">Take Control</strong> above to pause agent input and interact directly with this session.
                </div>
              )}
            </div>

            {/* Visual DOM & Coordinate Grounding Boxes */}
            {showDomOverlay &&
              session.domInspectors.map((box) => (
                <div
                  key={box.id}
                  style={{
                    left: `${box.x}%`,
                    top: `${box.y}%`,
                    width: `${box.width}%`,
                    height: `${box.height}%`,
                  }}
                  className="absolute pointer-events-none border border-blue-600 bg-blue-600/10 rounded-sm"
                >
                  <span className="inline-block bg-blue-600 text-white font-mono text-[10px] px-1.5 py-0.5 rounded-br-sm">
                    {box.label} ({box.x}%, {box.y}%)
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
