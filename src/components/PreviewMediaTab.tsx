import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Film,
  Monitor,
  Pause,
  Play,
  Presentation,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { AgentTask, MediaArtifact } from '../core/contracts';

interface PreviewMediaTabProps {
  task: AgentTask;
}

type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

export const PreviewMediaTab: React.FC<PreviewMediaTabProps> = ({ task }) => {
  const [mode, setMode] = useState<'web' | 'media'>(
    task.mediaArtifacts.length > 0 ? 'media' : 'web'
  );
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>(
    task.mediaArtifacts[0]?.id || ''
  );
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoProgress, setVideoProgress] = useState(14);
  const [slideIndex, setSlideIndex] = useState(0);

  React.useEffect(() => {
    if (!videoPlaying) return;
    const timer = window.setInterval(() => {
      setVideoProgress((prev) => (prev >= 100 ? 0 : prev + 2));
    }, 200);
    return () => window.clearInterval(timer);
  }, [videoPlaying]);

  const selectedArtifact: MediaArtifact | undefined =
    task.mediaArtifacts.find((a) => a.id === selectedArtifactId) || task.mediaArtifacts[0];

  const frameWidthClass =
    viewport === 'desktop' ? 'w-full' : viewport === 'tablet' ? 'max-w-[768px]' : 'max-w-[390px]';

  return (
    <div className="flex flex-col h-full">
      {/* Mode & Viewport Controls */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('media')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'media' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Multimedia Studio ({task.mediaArtifacts.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('web')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'web' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            App Tunnel Preview
          </button>
        </div>

        {mode === 'web' && (
          <div
            role="group"
            aria-label="Preview viewport size"
            className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-label="Desktop viewport"
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                viewport === 'desktop' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              1440px
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              aria-label="Tablet viewport"
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                viewport === 'tablet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" aria-hidden="true" />
              768px
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-label="Mobile viewport"
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                viewport === 'mobile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              390px
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 bg-slate-100">
        {mode === 'web' ? (
          <div className="flex justify-center">
            <div
              className={`${frameWidthClass} bg-white border border-slate-200 rounded-lg overflow-hidden transition-all`}
            >
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono">
                  https://tunnel.acme.dev/{task.browserSession.vmId}/:3000
                </span>
                <span className="font-mono tabular-nums">
                  {viewport === 'desktop' ? '1440×900' : viewport === 'tablet' ? '768×1024' : '390×844'}
                </span>
              </div>
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                  <div className="space-y-3 flex flex-col justify-center">
                    <span className="text-xs font-medium text-blue-700">
                      Authenticated Reverse-Proxy Tunnel
                    </span>
                    <h3 className="font-display text-2xl font-bold text-slate-900 text-balance">
                      CN-4100 Industrial Compute Node
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Live sandboxed web build served from port 3000 inside {task.browserSession.vmId}. Verified by Critic Playwright across desktop and mobile viewports.
                    </p>
                  </div>
                  <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src="/src/assets/images/media_product_showcase_1795725454887.jpg"
                      alt="CN-4100 industrial compute node studio showcase"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover min-h-[180px]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : task.mediaArtifacts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
            <Film className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              No Multimedia Deliverables Rendered for This Task
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Switch to the Weekly Launch Studio task or request a Remotion video, WeasyPrint PDF, or Marp slide deck in a new task prompt.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Artifact Switcher */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {task.mediaArtifacts.map((artifact) => {
                const active = selectedArtifact?.id === artifact.id;
                const Icon =
                  artifact.kind === 'video'
                    ? Film
                    : artifact.kind === 'pdf'
                      ? FileText
                      : Presentation;
                return (
                  <button
                    key={artifact.id}
                    type="button"
                    onClick={() => {
                      setSelectedArtifactId(artifact.id);
                      setSlideIndex(0);
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors text-left ${
                      active
                        ? 'bg-white border-blue-600 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">{artifact.title}</span>
                  </button>
                );
              })}
            </div>

            {selectedArtifact && (
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <h3 className="font-display font-semibold text-slate-900">
                      {selectedArtifact.title}
                    </h3>
                    <p className="text-slate-500">
                      {selectedArtifact.tooling} ·{' '}
                      <span className="font-mono">{selectedArtifact.outputPath}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {selectedArtifact.resolution && (
                      <span className="font-mono tabular-nums text-slate-600">
                        {selectedArtifact.resolution}
                      </span>
                    )}
                    <a
                      href={selectedArtifact.previewUrl || '#download'}
                      download={selectedArtifact.outputPath.split('/').pop() || 'artifact'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      Export {selectedArtifact.kind.toUpperCase()}
                    </a>
                  </div>
                </div>

                {/* Video Viewer */}
                {selectedArtifact.kind === 'video' && (
                  <div className="p-4 space-y-3 bg-slate-900 text-white">
                    <div className="relative h-[320px] rounded-md overflow-hidden bg-slate-950 border border-slate-800">
                      <img
                        src={
                          selectedArtifact.previewUrl ||
                          '/src/assets/images/media_product_showcase_1795725454887.jpg'
                        }
                        alt={selectedArtifact.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-5">
                        <div className="font-mono text-xs text-slate-300">
                          Remotion Composition · Frame {Math.round(videoProgress * 9.6)} / 960
                        </div>
                        <div className="font-display text-lg font-bold text-white">
                          {selectedArtifact.title}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setVideoPlaying((p) => !p)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700"
                      >
                        {videoPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            Preview
                          </>
                        )}
                      </button>
                      <input
                        type="range"
                        aria-label="Video timeline scrubber"
                        min={0}
                        max={100}
                        value={videoProgress}
                        onChange={(e) => setVideoProgress(Number(e.target.value))}
                        className="flex-1 accent-blue-500"
                      />
                      <span className="font-mono text-xs tabular-nums text-slate-300">
                        00:{String(Math.round((videoProgress / 100) * 32)).padStart(2, '0')} / 00:32
                      </span>
                    </div>
                  </div>
                )}

                {/* PDF Brief Viewer */}
                {selectedArtifact.kind === 'pdf' && selectedArtifact.pdfSections && (
                  <div className="p-6 bg-slate-50">
                    <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-md p-6 space-y-5">
                      <div className="border-b border-slate-200 pb-4 space-y-2">
                        <div className="text-xs font-mono text-slate-500">
                          WeasyPrint Paged CSS Report · A4
                        </div>
                        <h4 className="font-display text-xl font-bold text-slate-900">
                          {selectedArtifact.title}
                        </h4>
                      </div>
                      {selectedArtifact.previewUrl && (
                        <img
                          src={selectedArtifact.previewUrl}
                          alt="Executive report cover architecture"
                          referrerPolicy="no-referrer"
                          className="w-full h-44 object-cover rounded-md border border-slate-200"
                        />
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {selectedArtifact.pdfSections.map((sec) => (
                          <div
                            key={sec.heading}
                            className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1.5"
                          >
                            {sec.metricValue && (
                              <div className="font-mono tabular-nums text-lg font-bold text-blue-700">
                                {sec.metricValue}
                              </div>
                            )}
                            {sec.metricLabel && (
                              <div className="text-[11px] font-medium text-slate-500">
                                {sec.metricLabel}
                              </div>
                            )}
                            <h5 className="text-xs font-semibold text-slate-900">{sec.heading}</h5>
                            <p className="text-xs text-slate-600 leading-relaxed">{sec.body}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Marp Slide Deck Viewer */}
                {selectedArtifact.kind === 'slides' && selectedArtifact.slides && (
                  <div className="p-6 bg-slate-50 space-y-4">
                    {(() => {
                      const slide =
                        selectedArtifact.slides[slideIndex] || selectedArtifact.slides[0];
                      return (
                        <div className="bg-slate-900 text-white rounded-lg p-6 border border-slate-800 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-6 items-center">
                          <div className="space-y-4">
                            <div className="font-mono text-xs text-slate-400">
                              Slide {slide.index} of {selectedArtifact.slides.length}
                            </div>
                            <h4 className="font-display text-xl font-bold text-white text-balance">
                              {slide.title}
                            </h4>
                            <ul className="space-y-2 text-xs text-slate-200 list-disc pl-4">
                              {slide.bullets.map((b, idx) => (
                                <li key={idx}>{b}</li>
                              ))}
                            </ul>
                            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800">
                              Speaker note: {slide.speakerNote}
                            </p>
                          </div>
                          {slide.imageUrl ? (
                            <img
                              src={slide.imageUrl}
                              alt={slide.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-48 object-cover rounded-md border border-slate-700"
                            />
                          ) : (
                            <div className="h-48 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center text-xs text-slate-400">
                              Architecture Summary Matrix
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        disabled={slideIndex === 0}
                        onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        Previous Slide
                      </button>
                      <span className="font-mono text-xs tabular-nums text-slate-600">
                        {slideIndex + 1} / {selectedArtifact.slides.length}
                      </span>
                      <button
                        type="button"
                        disabled={slideIndex >= selectedArtifact.slides.length - 1}
                        onClick={() =>
                          setSlideIndex((i) =>
                            Math.min(selectedArtifact.slides!.length - 1, i + 1)
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        Next Slide
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
