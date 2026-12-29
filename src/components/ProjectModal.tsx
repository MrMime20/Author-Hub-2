import {useEffect, useRef, useState} from 'react';
import {Check, Crop, ImagePlus, Pin, Trash2, X} from 'lucide-react';
import type {ImageFrame, Project, ProjectStatus} from '../types.ts';
import {
  ACCENT_SWATCHES,
  COVER_PRESETS,
  PROJECT_STATUSES,
  SUGGESTED_CATEGORIES,
} from '../utils/coverPresets.ts';
import {ImageCropModal, readFileAsRawDataUrl} from './ImageCropModal.tsx';
import {ProjectCover} from './ProjectCover.tsx';

export interface ProjectDraft {
  title: string;
  subtitle: string;
  category: string;
  status: ProjectStatus;
  coverUrl?: string;
  coverFrame?: ImageFrame;
  accentColor: string;
  pinned: boolean;
}

interface ProjectModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialProject?: Project | null;
  existingCategories: string[];
  onSave: (draft: ProjectDraft) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

export function ProjectModal({
  open,
  mode,
  initialProject,
  existingCategories,
  onSave,
  onCancel,
  onError,
}: ProjectModalProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState('Fantasy');
  const [status, setStatus] = useState<ProjectStatus>('Drafting');
  const [coverUrl, setCoverUrl] = useState<string | undefined>(COVER_PRESETS[0].url);
  const [coverFrame, setCoverFrame] = useState<ImageFrame | undefined>(undefined);
  const [accentColor, setAccentColor] = useState(COVER_PRESETS[0].accentColor);
  const [pinned, setPinned] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialProject) {
      setTitle(initialProject.title);
      setSubtitle(initialProject.subtitle ?? '');
      setCategory(initialProject.category);
      setStatus(initialProject.status);
      setCoverUrl(initialProject.coverUrl);
      setCoverFrame(initialProject.coverFrame);
      setAccentColor(initialProject.accentColor);
      setPinned(Boolean(initialProject.pinned));
    } else {
      const preset = COVER_PRESETS[Math.floor(Math.random() * COVER_PRESETS.length)];
      setTitle('');
      setSubtitle('');
      setCategory('Fantasy');
      setStatus('Drafting');
      setCoverUrl(preset.url);
      setCoverFrame(undefined);
      setAccentColor(preset.accentColor);
      setPinned(false);
    }
    const timer = window.setTimeout(() => titleInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, mode, initialProject]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const categorySuggestions = Array.from(
    new Set([...existingCategories, ...SUGGESTED_CATEGORIES])
  ).slice(0, 8);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const rawUrl = await readFileAsRawDataUrl(file);
      setCropSrc(rawUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load cover image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      onError('Please enter a title for your book.');
      titleInputRef.current?.focus();
      return;
    }
    onSave({
      title: trimmedTitle,
      subtitle: subtitle.trim(),
      category: category.trim() || 'General',
      status,
      coverUrl,
      coverFrame,
      accentColor,
      pinned,
    });
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/36 p-4 backdrop-blur-lg dark:bg-black/58"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-white/62 bg-white/86 p-6 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),inset_0_-1px_0_rgba(255,255,255,0.22),0_32px_72px_-20px_rgba(15,23,42,0.44)] backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/88 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(255,255,255,0.06),0_32px_72px_-20px_rgba(0,0,0,0.82)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="project-modal-title"
              className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {mode === 'edit' ? 'Edit Book Details' : 'Create New Book'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300/80">
              Customize your cover image, shelf category, and writing status.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-[176px_minmax(0,1fr)]">
          {/* Cover / PFP preview & upload */}
          <div className="flex flex-col gap-3">
            <ProjectCover
              title={title || 'Book'}
              coverUrl={coverUrl}
              coverFrame={coverFrame}
              accentColor={accentColor}
              className="aspect-[3/4] w-full rounded-2xl border border-white/50 shadow-[0_14px_30px_-14px_rgba(15,23,42,0.45)] dark:border-white/15"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="glass-btn flex-1 px-2.5 py-1.5 text-xs font-medium"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? 'Loading...' : 'Upload'}
              </button>
              {coverUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => setCropSrc(coverUrl)}
                    title="Reposition & frame cover"
                    aria-label="Reposition cover image"
                    className="glass-btn h-7 w-7 p-0"
                  >
                    <Crop className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCoverUrl(undefined);
                      setCoverFrame(undefined);
                    }}
                    title="Use monogram cover"
                    aria-label="Remove cover image"
                    className="glass-btn h-7 w-7 p-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleUpload}
              />
            </div>

            {/* Cover presets */}
            <div>
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300/80">
                Cover art
              </span>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {COVER_PRESETS.map((preset) => {
                  const selected = coverUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setCoverUrl(preset.url);
                        setAccentColor(preset.accentColor);
                      }}
                      title={preset.label}
                      aria-label={`Use ${preset.label} cover`}
                      className={`group relative aspect-[3/4] overflow-hidden rounded-lg border transition-transform duration-150 hover:scale-[1.05] ${
                        selected
                          ? 'border-[#007AFF] ring-2 ring-[#007AFF]/40'
                          : 'border-white/40 dark:border-white/15'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover ${
                          preset.id === 'star-atlas' ? 'scale-[1.16]' : ''
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Book metadata form */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="book-title-input"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
              >
                Title
              </label>
              <input
                ref={titleInputRef}
                id="book-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., The Saltwind Chronicles"
                maxLength={120}
                className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="book-subtitle-input"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
              >
                Subtitle or logline
              </label>
              <input
                id="book-subtitle-input"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Optional short description"
                maxLength={200}
                className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="book-category-input"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
              >
                Shelf / Genre
              </label>
              <input
                id="book-category-input"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Fantasy, Sci-Fi, Mystery..."
                maxLength={40}
                className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {categorySuggestions.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      category.toLowerCase() === cat.toLowerCase()
                        ? 'bg-[#007AFF]/18 text-[#0058B8] dark:bg-[#0A84FF]/28 dark:text-[#7CC4FF]'
                        : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/12 dark:bg-white/[0.07] dark:text-zinc-300 dark:hover:bg-white/[0.14]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                Status
              </span>
              <div className="flex flex-wrap gap-1 rounded-xl bg-zinc-900/[0.05] p-1 dark:bg-white/[0.06]">
                {PROJECT_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`flex-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                      status === s
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/80 dark:hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Monogram color
                </span>
                <div className="flex items-center gap-1.5">
                  {ACCENT_SWATCHES.map((hex) => {
                    const selected = accentColor.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAccentColor(hex)}
                        aria-label={`Set color ${hex}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                          selected
                            ? 'border-white ring-2 ring-[#007AFF]/60'
                            : 'border-white/40 dark:border-white/20'
                        }`}
                        style={{backgroundColor: hex}}
                      >
                        {selected && <Check className="h-3 w-3 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPinned((prev) => !prev)}
                className={`glass-btn px-3 py-1.5 text-xs font-medium ${
                  pinned
                    ? '!border-[#007AFF]/45 !bg-[#007AFF]/14 !text-[#0058B8] dark:!text-[#7CC4FF]'
                    : ''
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
                {pinned ? 'Pinned' : 'Pin book'}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-zinc-900/10 pt-4 dark:border-white/10">
          <button
            type="button"
            onClick={onCancel}
            className="glass-btn px-4 py-2 text-sm font-medium"
          >
            Cancel
          </button>
          <button type="submit" className="glass-btn-primary px-5 py-2 text-sm font-medium">
            {mode === 'edit' ? 'Save Changes' : 'Create Book'}
          </button>
        </div>
      </form>
      <ImageCropModal
        open={Boolean(cropSrc)}
        src={cropSrc}
        title="Reposition Book Cover"
        defaultAspect="2:3"
        initialFrame={cropSrc === coverUrl ? coverFrame : undefined}
        defaultMaxDim={1280}
        onCancel={() => setCropSrc(null)}
        onConfirm={(dataUrl, frame) => {
          setCoverUrl(dataUrl);
          setCoverFrame(frame);
          setCropSrc(null);
        }}
      />
    </div>
  );
}
