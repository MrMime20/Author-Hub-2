import {useEffect, useMemo, useRef, useState} from 'react';
import {CheckCircle2, MessageSquarePlus, RotateCcw, Send, Trash2, X} from 'lucide-react';
import type {DocumentComment} from '../types.ts';
import {formatRelativeDate} from '../utils/storage.ts';

interface CommentsPanelProps {
  comments: DocumentComment[];
  activeCommentId: string | null;
  pendingQuote: string | null;
  onCancelPending: () => void;
  onSubmitPending: (text: string) => void;
  onSelectComment: (id: string) => void;
  onReplyComment: (commentId: string, text: string) => void;
  onToggleResolve: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onRequestStartComment: () => void;
  onClose: () => void;
}

export function CommentsPanel({
  comments,
  activeCommentId,
  pendingQuote,
  onCancelPending,
  onSubmitPending,
  onSelectComment,
  onReplyComment,
  onToggleResolve,
  onDeleteComment,
  onRequestStartComment,
  onClose,
}: CommentsPanelProps) {
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [draft, setDraft] = useState('');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (pendingQuote !== null) {
      setFilter('open');
      setDraft('');
      window.setTimeout(() => composerRef.current?.focus(), 40);
    }
  }, [pendingQuote]);

  const openCount = useMemo(() => comments.filter((c) => !c.resolved).length, [comments]);
  const resolvedCount = comments.length - openCount;
  const visible = useMemo(
    () => comments.filter((c) => (filter === 'open' ? !c.resolved : Boolean(c.resolved))),
    [comments, filter]
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSubmitPending(trimmed);
    setDraft('');
  };

  const handleReplySubmit = (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    const trimmed = replyDraft.trim();
    if (!trimmed) return;
    onReplyComment(commentId, trimmed);
    setReplyDraft('');
    setReplyTargetId(null);
  };

  return (
    <aside
      aria-label="Document comments"
      className="flex h-full w-72 shrink-0 flex-col border-l border-white/40 bg-white/48 backdrop-blur-xl sm:w-80 dark:border-white/10 dark:bg-zinc-950/38"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-white/35 px-3.5 py-2.5 dark:border-white/10">
        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
          Comments
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRequestStartComment}
            title="Comment on selected text"
            aria-label="Add comment on selection"
            className="glass-icon-btn h-7 w-7"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="shrink-0 px-3 pt-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.07]">
          <button
            type="button"
            onClick={() => setFilter('open')}
            className={`rounded-lg py-1 text-[11.5px] font-medium tabular-nums transition-colors ${
              filter === 'open'
                ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/18 dark:text-white'
                : 'text-zinc-600 dark:text-zinc-300'
            }`}
          >
            Open · {openCount}
          </button>
          <button
            type="button"
            onClick={() => setFilter('resolved')}
            className={`rounded-lg py-1 text-[11.5px] font-medium tabular-nums transition-colors ${
              filter === 'resolved'
                ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/18 dark:text-white'
                : 'text-zinc-600 dark:text-zinc-300'
            }`}
          >
            Resolved · {resolvedCount}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        {/* New Comment Composer */}
        {pendingQuote !== null && (
          <form
            onSubmit={handleCreateSubmit}
            className="space-y-2 rounded-2xl border border-[#007AFF]/45 bg-white/85 p-3 shadow-sm dark:border-[#5AC8FA]/45 dark:bg-zinc-900/85"
          >
            <p className="line-clamp-2 border-l-2 border-amber-400 pl-2 text-[11px] italic text-zinc-600 dark:text-zinc-300">
              “{pendingQuote}”
            </p>
            <textarea
              ref={composerRef}
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a comment..."
              className="glass-input w-full resize-none px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={onCancelPending}
                className="glass-btn px-2.5 py-1 text-[11px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draft.trim()}
                className="glass-btn-primary px-3 py-1 text-[11px] font-medium disabled:opacity-45"
              >
                Comment
              </button>
            </div>
          </form>
        )}

        {visible.length === 0 && pendingQuote === null ? (
          <div className="px-2 py-10 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {filter === 'open'
              ? 'Select any line or paragraph in your note and click the comment button to add a note.'
              : 'No resolved comments yet.'}
          </div>
        ) : (
          visible.map((comment) => {
            const active = activeCommentId === comment.id;
            return (
              <article
                key={comment.id}
                onClick={() => onSelectComment(comment.id)}
                className={`cursor-pointer rounded-2xl border p-3 transition-all ${
                  active
                    ? 'border-[#007AFF]/60 bg-white/88 shadow-sm ring-1 ring-[#007AFF]/30 dark:border-[#5AC8FA]/60 dark:bg-zinc-900/86'
                    : 'border-white/55 bg-white/62 hover:bg-white/78 dark:border-white/12 dark:bg-zinc-900/55 dark:hover:bg-zinc-900/72'
                }`}
              >
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <span className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    {formatRelativeDate(comment.createdAt)}
                  </span>
                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleResolve(comment.id)}
                      title={comment.resolved ? 'Reopen comment' : 'Resolve comment'}
                      aria-label={comment.resolved ? 'Reopen comment' : 'Resolve comment'}
                      className="glass-icon-btn h-6 w-6 text-emerald-600 dark:text-emerald-400"
                    >
                      {comment.resolved ? (
                        <RotateCcw className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteComment(comment.id)}
                      title="Delete comment"
                      aria-label="Delete comment"
                      className="glass-icon-btn h-6 w-6 hover:!text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {comment.quote && (
                  <p className="mb-1.5 line-clamp-2 border-l-2 border-amber-400/90 pl-2 text-[11px] italic text-zinc-600 dark:text-zinc-300/85">
                    “{comment.quote}”
                  </p>
                )}

                <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-900 dark:text-zinc-100">
                  {comment.text}
                </p>

                {/* Replies */}
                {comment.replies && comment.replies.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-zinc-900/[0.08] pt-2 dark:border-white/[0.1]">
                    {comment.replies.map((rep) => (
                      <div key={rep.id} className="text-[11.5px]">
                        <p className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                          {rep.text}
                        </p>
                        <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                          {formatRelativeDate(rep.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply Composer */}
                <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                  {replyTargetId === comment.id ? (
                    <form
                      onSubmit={(e) => handleReplySubmit(e, comment.id)}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Reply..."
                        className="glass-input min-w-0 flex-1 px-2.5 py-1 text-[11.5px] outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!replyDraft.trim()}
                        aria-label="Send reply"
                        className="glass-btn-primary h-7 w-7 shrink-0 p-0 disabled:opacity-40"
                      >
                        <Send className="h-3 w-3" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTargetId(comment.id);
                        setReplyDraft('');
                      }}
                      className="text-[11px] font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
                    >
                      Reply
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
}
