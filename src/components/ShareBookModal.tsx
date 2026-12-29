import {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Link2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {Project} from '../types.ts';
import {
  buildReaderSharePayload,
  buildShareUrl,
  encodeReaderShareHash,
  exportReaderSnapshotJson,
  exportSingleBookJson,
} from '../utils/bookShare.ts';
import {getDictionariesForProject} from '../utils/dictionaries.ts';
import {countWordStats, type FlatNoteRef} from '../utils/storage.ts';

interface ShareBookModalProps {
  open: boolean;
  project: Project | null;
  notes: FlatNoteRef[];
  onNotice?: (text: string, tone?: 'info' | 'error') => void;
  onClose: () => void;
}

type ShareTab = 'link' | 'json';

export function ShareBookModal({open, project, notes, onNotice, onClose}: ShareBookModalProps) {
  const [tab, setTab] = useState<ShareTab>('link');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [noCopy, setNoCopy] = useState(true);
  const [watermark, setWatermark] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedIds(new Set(notes.map((n) => n.id)));
    setShareUrl('');
    setCopied(false);
  }, [open, project?.id, notes]);

  const selectedNotes = useMemo(
    () => notes.filter((n) => selectedIds.has(n.id)),
    [notes, selectedIds]
  );

  const selectedWords = useMemo(
    () => selectedNotes.reduce((sum, n) => sum + countWordStats(n.node.content || '').words, 0),
    [selectedNotes]
  );

  if (!open || !project) return null;

  const toggleNote = (id: string) => {
    setShareUrl('');
    setCopied(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const makePayload = () =>
    buildReaderSharePayload({
      title: project.title,
      subtitle: project.subtitle,
      notes: selectedNotes,
      noCopy,
      watermark: watermark.trim() || undefined,
    });

  const handleGenerateLink = async () => {
    if (selectedNotes.length === 0) {
      onNotice?.('Select at least one chapter to share.', 'error');
      return;
    }
    setGenerating(true);
    setCopied(false);
    try {
      const hash = await encodeReaderShareHash(makePayload());
      const url = buildShareUrl(hash);
      setShareUrl(url);
    } catch {
      onNotice?.('Could not generate share link. Try downloading a reader snapshot instead.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotice?.('Reader preview link copied!', 'info');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotice?.('Select and copy the link manually.', 'error');
    }
  };

  const urlTooLong = shareUrl.length > 28000;

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-book-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[86vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/16 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-6 pb-3 pt-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#007AFF]/14 text-[#007AFF] dark:bg-[#5AC8FA]/18 dark:text-[#7DD3FC]">
              <Link2 className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3
                id="share-book-title"
                className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Share &amp; Export Book
              </h3>
              <p className="truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                {project.title} · Never affects anyone&apos;s other books
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="shrink-0 px-6 pb-3">
          <div className="grid grid-cols-2 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.07]">
            <button
              type="button"
              onClick={() => setTab('link')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-all ${
                tab === 'link'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Reader-Only Link
            </button>
            <button
              type="button"
              onClick={() => setTab('json')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-all ${
                tab === 'json'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Export Book JSON
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 text-xs">
          {tab === 'link' ? (
            <div className="animate-fade-slide-up space-y-4">
              <p className="text-[12px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                Create a private link that opens directly in <strong>Reader Mode only</strong> — your
                friend can read your chosen chapters without seeing your workspace or importing your
                library.
              </p>

              {/* Chapter Selection */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-zinc-700 dark:text-zinc-200">
                    Chapters ({selectedNotes.length}/{notes.length} · {selectedWords.toLocaleString()}w)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds(new Set(notes.map((n) => n.id)));
                        setShareUrl('');
                      }}
                      className="text-[#007AFF] hover:underline"
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds(new Set());
                        setShareUrl('');
                      }}
                      className="text-zinc-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-40 divide-y divide-zinc-900/[0.06] overflow-y-auto rounded-xl border border-zinc-900/10 bg-zinc-900/[0.02] dark:divide-white/[0.07] dark:border-white/10 dark:bg-white/[0.03]">
                  {notes.length === 0 ? (
                    <div className="px-3 py-4 text-center text-zinc-500">No chapters yet.</div>
                  ) : (
                    notes.map((n) => {
                      const checked = selectedIds.has(n.id);
                      const words = countWordStats(n.node.content || '').words;
                      return (
                        <label
                          key={n.id}
                          className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 transition hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleNote(n.id)}
                              className="h-3.5 w-3.5 accent-[#007AFF]"
                            />
                            <span className="truncate font-medium text-zinc-800 dark:text-zinc-100">
                              {n.name}
                            </span>
                          </div>
                          <span className="shrink-0 text-[10.5px] text-zinc-500 tabular-nums">
                            {words.toLocaleString()}w
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Privacy / Protection */}
              <div className="divide-y divide-zinc-900/[0.07] dark:divide-white/[0.08]">
                <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-emerald-500" />
                    <div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                        Disable Copy, Select &amp; Print
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Blocks text selection, right-click, Ctrl+C, and printing
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={noCopy}
                    onChange={(e) => {
                      setNoCopy(e.target.checked);
                      setShareUrl('');
                    }}
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>
                <div className="py-2.5">
                  <label className="mb-1 block text-[11.5px] font-medium text-zinc-700 dark:text-zinc-200">
                    Optional Preview Label
                  </label>
                  <input
                    type="text"
                    value={watermark}
                    onChange={(e) => {
                      setWatermark(e.target.value);
                      setShareUrl('');
                    }}
                    placeholder="e.g. Beta Reader Copy — Do Not Share"
                    className="w-full rounded-xl border border-zinc-900/12 bg-zinc-900/[0.025] px-3 py-1.5 text-xs outline-none focus:border-[#007AFF] dark:border-white/14 dark:bg-white/[0.05]"
                  />
                </div>
              </div>

              {/* Generated Link Area */}
              {shareUrl && (
                <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">
                      Link Ready · {(shareUrl.length / 1024).toFixed(1)} KB
                    </span>
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#007AFF] hover:underline"
                    >
                      Test Preview <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="min-w-0 flex-1 rounded-lg border border-zinc-900/10 bg-white px-2.5 py-1.5 text-[11px] text-zinc-700 outline-none dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      className="glass-btn-primary inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-[11px] font-medium"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  {urlTooLong && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      This selection is very large for a URL. Consider sending fewer chapters or
                      using <strong>Download Reader File</strong> below instead.
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={generating || selectedNotes.length === 0}
                  onClick={() => void handleGenerateLink()}
                  className="glass-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {generating ? 'Compressing Link…' : shareUrl ? 'Regenerate Link' : 'Generate Share Link'}
                </button>
                <button
                  type="button"
                  disabled={selectedNotes.length === 0}
                  onClick={() => {
                    exportReaderSnapshotJson(makePayload());
                    onNotice?.('Reader-only preview file downloaded.', 'info');
                  }}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium disabled:opacity-50"
                  title="Download a read-only snapshot file for huge books"
                >
                  <Download className="h-3.5 w-3.5" />
                  Reader File
                </button>
              </div>
              <p className="text-[10.5px] leading-relaxed text-zinc-500">
                Tip: Links keep your text in the <code>#read=</code> fragment so nothing is uploaded
                to any server. Works directly on GitHub Pages too.
              </p>
            </div>
          ) : (
            <div className="animate-fade-slide-up space-y-4">
              <div className="rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.025] p-4 dark:border-white/10 dark:bg-white/[0.04]">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-300">
                    <FileJson className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Single-Book JSON File
                    </h4>
                    <p className="mt-1 text-[12px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      Downloads <strong>only &ldquo;{project.title}&rdquo;</strong> — including its
                      chapters, characters, World DB entries, timelines, mind maps, and maps.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-500/[0.08] px-3 py-2 text-[11.5px] text-emerald-800 dark:text-emerald-200">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    When a friend imports this file, it adds as a <strong>new book</strong> — it
                    never erases or overwrites their account data.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const dicts = getDictionariesForProject(project.id, true);
                    exportSingleBookJson(project, dicts);
                    onNotice?.(
                      dicts.length > 0
                        ? `Exported "${project.title}" with ${dicts.length} ${dicts.length === 1 ? 'dictionary' : 'dictionaries'}.`
                        : `Exported "${project.title}" as a shareable book JSON.`,
                      'info'
                    );
                  }}
                  className="glass-btn-primary mt-4 inline-flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download {project.title}.authorbook.json
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-500">
                To import someone&apos;s book, click <strong>Import</strong> on the Dashboard (or
                sidebar) and pick their <code>.authorbook.json</code> file. It automatically detects
                single books vs. full backups.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
