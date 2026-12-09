import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileCode2,
  GitPullRequest,
  MessageSquare,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { AgentTask } from '../core/contracts';

interface InlineReviewComment {
  id: string;
  filePath: string;
  lineNumber: number;
  lineContent: string;
  author: string;
  text: string;
  createdAt: string;
}

interface CodeDiffsTabProps {
  task: AgentTask;
  onSubmitReview?: (reviewComment: string) => Promise<void>;
}

export const CodeDiffsTab: React.FC<CodeDiffsTabProps> = ({ task, onSubmitReview }) => {
  const [selectedFilePath, setSelectedFilePath] = useState<string>(
    task.diffs[0]?.path || task.files[0]?.path || ''
  );
  const [viewMode, setViewMode] = useState<'diff' | 'source'>(
    task.diffs.length > 0 ? 'diff' : 'source'
  );
  const [activeCommentLine, setActiveCommentLine] = useState<number | null>(null);
  const [newCommentText, setNewCommentText] = useState('');
  const [reviewComments, setReviewComments] = useState<InlineReviewComment[]>([
    {
      id: 'rev-1',
      filePath: task.diffs[0]?.path || 'src/db/migrations/0015_add_credit_reserved.sql',
      lineNumber: 3,
      lineContent: '+CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_billing_workspace_created',
      author: 'Google Jules Reviewer',
      text: 'Verified: Using CONCURRENTLY avoids write lock contention during peak checkout traffic.',
      createdAt: '12:19 PM',
    },
  ]);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const selectedDiff = task.diffs.find(
    (d) => d.path === selectedFilePath || `/workspace/${d.path}` === selectedFilePath
  );
  const selectedFile = task.files.find(
    (f) => f.path === selectedFilePath || f.path === `/workspace/${selectedFilePath}`
  );

  const handleAddComment = async (lineNumber: number, lineContent: string) => {
    if (!newCommentText.trim()) return;
    const comment: InlineReviewComment = {
      id: `rev-${Date.now()}`,
      filePath: selectedFilePath,
      lineNumber,
      lineContent,
      author: 'You (Operator Review)',
      text: newCommentText.trim(),
      createdAt: 'Just now',
    };
    setReviewComments((prev) => [...prev, comment]);
    const textToSend = `[Jules PR Review on ${selectedFilePath}:${lineNumber}] "${newCommentText.trim()}" (line: ${lineContent})`;
    setNewCommentText('');
    setActiveCommentLine(null);

    if (onSubmitReview) {
      setIsSubmittingReview(true);
      try {
        await onSubmitReview(textToSend);
      } finally {
        setIsSubmittingReview(false);
      }
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* PR & Critic Summary Strip */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
          {task.prUrl ? (
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
              <GitPullRequest className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              {task.prUrl.replace('https://github.com/', '')}
              <a
                href={task.prUrl}
                target="_blank"
                rel="noreferrer"
                className="text-slate-400 hover:text-slate-700"
                title="Open PR on GitHub"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </span>
          ) : (
            <span className="font-mono text-slate-700">
              Branch: {task.trigger.branch || 'agent/working-tree'}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {task.diffs.length} changed file{task.diffs.length === 1 ? '' : 's'}
          </span>
          {task.criticVerdict && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  task.criticVerdict.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {task.criticVerdict.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Critic {task.criticVerdict.checksPassed}/{task.criticVerdict.checksRun} Passed
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-slate-500 font-mono">
            <MessageSquare className="w-3 h-3 text-blue-600" />
            {reviewComments.length} PR review comment{reviewComments.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('diff')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'diff' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Unified Diff (Jules Review)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('source')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'source' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            File Source
          </button>
        </div>
      </div>

      {/* Split Explorer + Code Pane */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-[240px_1fr] min-h-[460px]">
        <aside
          aria-label="Workspace file tree"
          className="border-b md:border-b-0 md:border-r border-slate-200 bg-white p-3 space-y-4 overflow-y-auto"
        >
          <div>
            <div className="text-[11px] font-semibold text-slate-500 mb-2">
              Changed Diffs ({task.diffs.length})
            </div>
            {task.diffs.length === 0 ? (
              <p className="text-xs text-slate-400">No diffs emitted yet.</p>
            ) : (
              <ul className="space-y-1">
                {task.diffs.map((diff) => {
                  const active = selectedFilePath === diff.path;
                  return (
                    <li key={diff.path}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFilePath(diff.path);
                          setViewMode('diff');
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors ${
                          active
                            ? 'bg-blue-50 text-blue-800 font-medium'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="truncate font-mono">{diff.path}</span>
                        <span className="font-mono text-[11px] tabular-nums text-emerald-700 shrink-0">
                          +{diff.additions}/-{diff.deletions}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <div className="text-[11px] font-semibold text-slate-500 mb-2">
              Workspace & .agent State ({task.files.length})
            </div>
            <ul className="space-y-1">
              {task.files.map((file) => {
                const active = selectedFilePath === file.path;
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFilePath(file.path);
                        setViewMode('source');
                      }}
                      className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded-md text-left text-xs transition-colors ${
                        active
                          ? 'bg-blue-50 text-blue-800 font-medium'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate font-mono">
                        {file.path.replace('/workspace/', '')}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Code Content & Interactive Line Review */}
        <div className="bg-slate-900 text-slate-100 p-4 overflow-auto font-mono text-xs leading-relaxed flex flex-col justify-between">
          {viewMode === 'diff' && selectedDiff ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2">
                <span>{selectedDiff.path}</span>
                <span className="text-[11px]">Click any line to add inline review comment</span>
              </div>
              <div className="space-y-0.5">
                {selectedDiff.unifiedDiff.split('\n').map((line, i) => {
                  const lineNum = i + 1;
                  const lineClass = line.startsWith('+')
                    ? 'bg-emerald-950/60 text-emerald-300'
                    : line.startsWith('-')
                      ? 'bg-red-950/60 text-red-300'
                      : line.startsWith('@@')
                        ? 'text-blue-300'
                        : 'text-slate-300';

                  const lineComments = reviewComments.filter(
                    (c) => c.filePath === selectedFilePath && c.lineNumber === lineNum
                  );

                  return (
                    <div key={i} className="group relative">
                      <div
                        onClick={() =>
                          setActiveCommentLine((curr) => (curr === lineNum ? null : lineNum))
                        }
                        className={`flex items-start gap-3 px-2 py-0.5 rounded-xs cursor-pointer hover:bg-slate-800/80 transition-colors ${lineClass}`}
                      >
                        <span className="w-6 text-slate-500 text-right select-none text-[10px] tabular-nums">
                          {lineNum}
                        </span>
                        <span className="flex-1 whitespace-pre-wrap">{line || ' '}</span>
                        <span title="Click to add review comment" className="shrink-0">
                          <MessageSquare
                            className="w-3.5 h-3.5 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-hidden="true"
                          />
                        </span>
                      </div>

                      {/* Existing inline comments on this line */}
                      {lineComments.map((c) => (
                        <div
                          key={c.id}
                          className="my-1.5 ml-8 mr-2 p-3 bg-slate-800 border border-blue-500/50 rounded-lg text-slate-200 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px] text-blue-400">
                            <span className="font-semibold">{c.author}</span>
                            <span className="text-slate-400">{c.createdAt}</span>
                          </div>
                          <p className="text-xs text-slate-100">{c.text}</p>
                        </div>
                      ))}

                      {/* Active line comment composer */}
                      {activeCommentLine === lineNum && (
                        <div className="my-2 ml-8 mr-2 p-3 bg-slate-800 border border-slate-700 rounded-lg space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-300 font-sans">
                            <span>Add Jules Review Comment on line {lineNum}</span>
                            <button
                              type="button"
                              onClick={() => setActiveCommentLine(null)}
                              className="text-slate-400 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Suggest improvement, question logic, or request fix..."
                            value={newCommentText}
                            onChange={(e) => setNewCommentText(e.target.value)}
                            className="w-full text-xs font-sans bg-slate-900 border border-slate-700 rounded p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                          <div className="flex items-center justify-end gap-2 font-sans">
                            <button
                              type="button"
                              disabled={isSubmittingReview || !newCommentText.trim()}
                              onClick={() => handleAddComment(lineNum, line)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                            >
                              <Send className="w-3 h-3" />
                              {isSubmittingReview ? 'Sending...' : 'Submit to Agent'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : selectedFile ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2">
                <span>{selectedFile.path}</span>
                <span>{selectedFile.language}</span>
              </div>
              <pre className="text-slate-200 whitespace-pre-wrap">{selectedFile.content}</pre>
            </div>
          ) : (
            <div className="text-slate-400">
              Select a workspace file or diff from the left tree to inspect code changes.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
