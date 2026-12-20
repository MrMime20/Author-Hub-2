import {useEffect, useRef, useState} from 'react';
import {Check, Plus, Tags, Trash2, X} from 'lucide-react';
import type {CustomMetadataCategory} from '../types.ts';
import {ACCENT_SWATCHES} from '../utils/coverPresets.ts';
import {generateId} from '../utils/storage.ts';

interface CustomMetadataModalProps {
  open: boolean;
  categories: CustomMetadataCategory[];
  onChangeCategories: (next: CustomMetadataCategory[]) => void;
  onClose: () => void;
  onError: (message: string) => void;
}

export function CustomMetadataModal({
  open,
  categories,
  onChangeCategories,
  onClose,
  onError,
}: CustomMetadataModalProps) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState(ACCENT_SWATCHES[0]);
  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmDeleteId(null);
    const t = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      onError('Enter a name for the custom category.');
      nameRef.current?.focus();
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      onError('A category with that name already exists.');
      return;
    }
    const created: CustomMetadataCategory = {
      id: generateId('cat'),
      name: trimmed,
      color: newCategoryColor,
      tags: [],
    };
    onChangeCategories([...categories, created]);
    setNewCategoryName('');
    setNewCategoryColor(ACCENT_SWATCHES[(categories.length + 1) % ACCENT_SWATCHES.length]);
  };

  const handleRenameCategory = (id: string, name: string) => {
    onChangeCategories(categories.map((c) => (c.id === id ? {...c, name} : c)));
  };

  const handleColorCategory = (id: string, color: string) => {
    onChangeCategories(categories.map((c) => (c.id === id ? {...c, color} : c)));
  };

  const handleDeleteCategory = (id: string) => {
    onChangeCategories(categories.filter((c) => c.id !== id));
    setConfirmDeleteId(null);
  };

  const handleAddTag = (categoryId: string) => {
    const raw = (tagInputs[categoryId] ?? '').trim();
    if (!raw) return;
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;
    if (target.tags.some((t) => t.toLowerCase() === raw.toLowerCase())) {
      onError(`"${raw}" is already a tag in ${target.name}.`);
      return;
    }
    onChangeCategories(
      categories.map((c) => (c.id === categoryId ? {...c, tags: [...c.tags, raw]} : c))
    );
    setTagInputs((prev) => ({...prev, [categoryId]: ''}));
  };

  const handleRemoveTag = (categoryId: string, tag: string) => {
    onChangeCategories(
      categories.map((c) =>
        c.id === categoryId ? {...c, tags: c.tags.filter((t) => t !== tag)} : c
      )
    );
  };

  const fieldCls =
    'glass-input w-full rounded-xl px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400';

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/38 p-4 backdrop-blur-lg dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-meta-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-white/62 bg-white/84 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),0_32px_72px_-20px_rgba(15,23,42,0.44)] backdrop-blur-2xl backdrop-saturate-[190%] dark:border-white/18 dark:bg-zinc-900/88 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_32px_72px_-20px_rgba(0,0,0,0.82)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <span className="glass-btn flex h-10 w-10 items-center justify-center rounded-2xl text-zinc-700 dark:text-zinc-200">
              <Tags className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="custom-meta-title"
                className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Custom Metadata & Tags
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-300/80">
                Categories and tags created here are shared across all characters in this book.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom metadata modal"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Create category row */}
        <form
          onSubmit={handleAddCategory}
          className="shrink-0 border-b border-zinc-900/[0.08] bg-zinc-900/[0.025] px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.03]"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={nameRef}
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category (e.g., Magic Affinity, House, Arc)..."
              maxLength={60}
              aria-label="New metadata category name"
              className={`${fieldCls} min-w-[200px] flex-1`}
            />
            <button type="submit" className="glass-btn-primary px-4 py-1.5 text-xs font-medium">
              <Plus className="h-3.5 w-3.5" />
              Add category
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Color
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ACCENT_SWATCHES.map((hex) => {
                const selected = newCategoryColor.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewCategoryColor(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                      selected
                        ? 'border-white ring-2 ring-[#007AFF]/60'
                        : 'border-white/40 dark:border-white/20'
                    }`}
                    style={{backgroundColor: hex}}
                  >
                    {selected && <Check className="h-2.5 w-2.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>
        </form>

        {/* Categories list */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {categories.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                No custom categories yet
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Add categories like Bloodline, Fighting Style, Home Realm, or Story Arc to tag characters consistently.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-900/[0.08] dark:divide-white/[0.08]">
              {categories.map((cat) => {
                const catColor = cat.color || '#0071e3';
                const confirming = confirmDeleteId === cat.id;
                return (
                  <div key={cat.id} className="space-y-2.5 py-4 first:pt-1 last:pb-1">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{backgroundColor: catColor}}
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={cat.name}
                        onChange={(e) => handleRenameCategory(cat.id, e.target.value)}
                        maxLength={60}
                        aria-label={`Category name ${cat.name}`}
                        className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-0.5 text-sm font-semibold text-zinc-900 outline-none transition-colors hover:bg-zinc-900/[0.04] focus:bg-white/70 dark:text-zinc-50 dark:hover:bg-white/[0.05] dark:focus:bg-white/[0.1]"
                      />
                      <div className="flex items-center gap-1">
                        {ACCENT_SWATCHES.slice(0, 6).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => handleColorCategory(cat.id, hex)}
                            aria-label={`Set ${cat.name} color ${hex}`}
                            className={`h-3.5 w-3.5 rounded-full transition-transform hover:scale-125 ${
                              catColor.toLowerCase() === hex.toLowerCase()
                                ? 'ring-2 ring-zinc-900/35 ring-offset-1 dark:ring-white/60 dark:ring-offset-zinc-900'
                                : 'opacity-65 hover:opacity-100'
                            }`}
                            style={{backgroundColor: hex}}
                          />
                        ))}
                      </div>
                      {confirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-medium text-white transition-colors hover:bg-red-700"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-900/[0.06] dark:text-zinc-300 dark:hover:bg-white/[0.08]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(cat.id)}
                          title={`Delete ${cat.name}`}
                          aria-label={`Delete category ${cat.name}`}
                          className="tree-icon-btn tree-icon-btn-danger h-7 w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Tags list */}
                    <div className="flex flex-wrap items-center gap-1.5 pl-5.5">
                      {cat.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-medium text-zinc-800 dark:text-zinc-100"
                          style={{
                            borderColor: `${catColor}45`,
                            backgroundColor: `${catColor}14`,
                          }}
                        >
                          <span>{tag}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(cat.id, tag)}
                            aria-label={`Remove tag ${tag}`}
                            className="rounded p-0.5 text-zinc-500 transition-colors hover:bg-black/10 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}
                      {cat.tags.length === 0 && (
                        <span className="text-[11.5px] text-zinc-400 dark:text-zinc-500">
                          No tags yet — add one below
                        </span>
                      )}
                    </div>

                    {/* Inline add tag */}
                    <div className="flex items-center gap-2 pl-5.5">
                      <input
                        type="text"
                        value={tagInputs[cat.id] ?? ''}
                        onChange={(e) =>
                          setTagInputs((prev) => ({...prev, [cat.id]: e.target.value}))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTag(cat.id);
                          }
                        }}
                        placeholder={`Add tag to ${cat.name}...`}
                        maxLength={50}
                        aria-label={`Add tag to ${cat.name}`}
                        className="glass-input max-w-[260px] flex-1 rounded-lg px-2.5 py-1 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddTag(cat.id)}
                        disabled={!(tagInputs[cat.id] ?? '').trim()}
                        className="glass-btn px-2.5 py-1 text-xs font-medium"
                      >
                        <Plus className="h-3 w-3" />
                        Add tag
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-zinc-900/10 px-6 py-3.5 dark:border-white/10">
          <span className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
            {categories.length} {categories.length === 1 ? 'category' : 'categories'} ·{' '}
            {categories.reduce((acc, c) => acc + c.tags.length, 0)} shared tags
          </span>
          <button
            type="button"
            onClick={onClose}
            className="glass-btn-primary px-5 py-1.5 text-sm font-medium"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
