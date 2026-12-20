import {useState} from 'react';
import {Check, Sparkles, X} from 'lucide-react';
import {
  MEDIA_PRESETS,
  PRESET_CATEGORIES,
  type MediaPreset,
  type PresetCategory,
} from '../utils/imagePresets.ts';

interface PresetImagePickerProps {
  open: boolean;
  defaultCategory?: PresetCategory;
  selectedUrl?: string;
  onSelect: (preset: MediaPreset) => void;
  onClose: () => void;
  title?: string;
}

export function PresetImagePicker({
  open,
  defaultCategory = 'people',
  selectedUrl,
  onSelect,
  onClose,
  title = 'Choose Preset Artwork',
}: PresetImagePickerProps) {
  const [category, setCategory] = useState<PresetCategory>(defaultCategory);

  if (!open) return null;

  const items = MEDIA_PRESETS.filter((p) => p.category === category);

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/94 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        <div className="flex items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
            <h3
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preset gallery"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pt-3.5">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
            {PRESET_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg py-1.5 text-[11.5px] font-medium transition-all ${
                  category === cat.id
                    ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map((preset) => {
              const selected = selectedUrl === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelect(preset);
                    onClose();
                  }}
                  className={`group relative overflow-hidden rounded-2xl border text-left transition-all duration-150 hover:-translate-y-0.5 ${
                    selected
                      ? 'border-[#007AFF] ring-2 ring-[#007AFF]/40 shadow-md'
                      : 'border-zinc-900/12 hover:border-zinc-900/28 dark:border-white/14 dark:hover:border-white/30'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                    <img
                      src={preset.url}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    {selected && (
                      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#007AFF] text-white shadow">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    <span className="absolute bottom-1.5 left-2.5 right-2 truncate text-[11px] font-semibold text-white drop-shadow-sm">
                      {preset.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
