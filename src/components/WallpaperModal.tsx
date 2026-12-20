import {useEffect, useRef, useState} from 'react';
import {Check, ImagePlus, Moon, Sun, Trash2, X} from 'lucide-react';
import type {ThemeMode, WallpaperPreferences} from '../types.ts';
import {
  DARK_WALLPAPER_PRESETS,
  DEFAULT_DARK_WALLPAPER,
  DEFAULT_LIGHT_WALLPAPER,
  LIGHT_WALLPAPER_PRESETS,
  resizeWallpaperToDataUrl,
} from '../utils/wallpapers.ts';

interface WallpaperModalProps {
  open: boolean;
  theme: ThemeMode;
  wallpapers: WallpaperPreferences;
  onChangeTheme: (next: ThemeMode) => void;
  onChangeWallpapers: (next: WallpaperPreferences) => void;
  onClose: () => void;
  onError: (message: string) => void;
}

export function WallpaperModal({
  open,
  theme,
  wallpapers,
  onChangeTheme,
  onChangeWallpapers,
  onClose,
  onError,
}: WallpaperModalProps) {
  const [editingMode, setEditingMode] = useState<ThemeMode>(theme);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setEditingMode(theme);
  }, [open, theme]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isEditingDark = editingMode === 'dark';
  const presets = isEditingDark ? DARK_WALLPAPER_PRESETS : LIGHT_WALLPAPER_PRESETS;
  const activeUrl = isEditingDark ? wallpapers.dark : wallpapers.light;
  const customUrl = isEditingDark ? wallpapers.customDark : wallpapers.customLight;

  const handleSelectMode = (mode: ThemeMode) => {
    setEditingMode(mode);
    onChangeTheme(mode);
  };

  const handlePickPreset = (url: string) => {
    onChangeWallpapers(
      isEditingDark ? {...wallpapers, dark: url} : {...wallpapers, light: url}
    );
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await resizeWallpaperToDataUrl(file);
      onChangeWallpapers(
        isEditingDark
          ? {...wallpapers, dark: dataUrl, customDark: dataUrl}
          : {...wallpapers, light: dataUrl, customLight: dataUrl}
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load background image.');
    } finally {
      setUploading(false);
    }
  };

  const handleUseCustomForBoth = () => {
    if (!customUrl) return;
    onChangeWallpapers({
      light: customUrl,
      dark: customUrl,
      customLight: customUrl,
      customDark: customUrl,
    });
  };

  const handleRemoveCustom = () => {
    onChangeWallpapers(
      isEditingDark
        ? {
            ...wallpapers,
            customDark: undefined,
            dark:
              wallpapers.dark === wallpapers.customDark
                ? DEFAULT_DARK_WALLPAPER
                : wallpapers.dark,
          }
        : {
            ...wallpapers,
            customLight: undefined,
            light:
              wallpapers.light === wallpapers.customLight
                ? DEFAULT_LIGHT_WALLPAPER
                : wallpapers.light,
          }
    );
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/38 p-4 backdrop-blur-lg dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallpaper-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] border border-white/62 bg-white/88 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),0_32px_72px_-20px_rgba(15,23,42,0.44)] backdrop-blur-2xl backdrop-saturate-[190%] dark:border-white/18 dark:bg-zinc-900/90 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_32px_72px_-20px_rgba(0,0,0,0.82)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <div>
            <h2
              id="wallpaper-modal-title"
              className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Appearance & Background
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300/80">
              Choose a preset for Light or Dark mode, or upload your own background image.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close appearance modal"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Light / Dark segmented switcher */}
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
              Theme & preset set
            </span>
            <div className="flex items-center gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => handleSelectMode('light')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                  !isEditingDark
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('dark')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isEditingDark
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
            </div>
          </div>

          {/* Preset gallery */}
          <div>
            <div className="mb-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
              {isEditingDark ? 'Dark mode presets' : 'Light mode presets'}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {presets.map((preset) => {
                const selected = activeUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePickPreset(preset.url)}
                    className={`group relative overflow-hidden rounded-2xl border text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
                      selected
                        ? 'border-[#007AFF] ring-2 ring-[#007AFF]/35 shadow-md'
                        : 'border-zinc-900/12 hover:-translate-y-0.5 hover:border-zinc-900/28 dark:border-white/14 dark:hover:border-white/30'
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                      {selected && (
                        <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#007AFF] text-white shadow-sm">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="absolute bottom-2 left-3 text-xs font-semibold text-white drop-shadow-sm">
                        {preset.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom background upload */}
          <div className="border-t border-zinc-900/10 pt-5 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Custom {isEditingDark ? 'dark' : 'light'} background
                </div>
                <p className="mt-0.5 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                  Upload any photo or artwork. Images are resized locally to stay fast.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="glass-btn px-3.5 py-2 text-xs font-medium"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? 'Loading...' : customUrl ? 'Replace image' : 'Upload image'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleUpload}
              />
            </div>

            {customUrl && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handlePickPreset(customUrl)}
                  className={`relative h-20 w-36 shrink-0 overflow-hidden rounded-xl border transition-all ${
                    activeUrl === customUrl
                      ? 'border-[#007AFF] ring-2 ring-[#007AFF]/35'
                      : 'border-zinc-900/12 opacity-80 hover:opacity-100 dark:border-white/15'
                  }`}
                >
                  <img
                    src={customUrl}
                    alt="Custom uploaded background"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  {activeUrl === customUrl && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#007AFF] text-white shadow-sm">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUseCustomForBoth}
                    className="glass-btn px-3 py-1.5 text-xs font-medium"
                  >
                    Use for both modes
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveCustom}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/12 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end border-t border-zinc-900/10 px-6 py-3.5 dark:border-white/10">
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
