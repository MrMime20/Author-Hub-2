import {useEffect, useRef, useState} from 'react';
import {Pipette} from 'lucide-react';

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHex(raw: string): string | null {
  const trimmed = raw.trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (!HEX_RE.test(withHash)) return null;
  if (withHash.length === 4) {
    const [, r, g, b] = withHash;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return withHash.toUpperCase();
}

export interface ColorSwatchPickerProps {
  value: string;
  onChange: (hex: string) => void;
  swatches: readonly string[];
  /** Optional size preset matching existing swatch bars */
  size?: 'xs' | 'sm' | 'md';
  /** Show compact inline hex input alongside the custom picker button */
  showHexInput?: boolean;
  /** Accessible prefix label */
  ariaLabel?: string;
  className?: string;
}

/**
 * Preset color swatches paired with a native color picker and optional hex input
 * so users can pick any custom color anywhere swatches appear.
 */
export function ColorSwatchPicker({
  value,
  onChange,
  swatches,
  size = 'sm',
  showHexInput = false,
  ariaLabel = 'Color',
  className = '',
}: ColorSwatchPickerProps) {
  const colorInputRef = useRef<HTMLInputElement>(null);
  const safeHex = normalizeHex(value) ?? '#007AFF';
  const [hexDraft, setHexDraft] = useState(safeHex);

  useEffect(() => {
    setHexDraft(safeHex);
  }, [safeHex]);

  const lowerVal = value.trim().toLowerCase();
  const isCustom = !swatches.some((s) => s.toLowerCase() === lowerVal);

  const dimClass =
    size === 'xs' ? 'h-5 w-5' : size === 'md' ? 'h-7 w-7' : 'h-6 w-6';
  const ringClass =
    size === 'xs'
      ? 'ring-2 ring-zinc-900/70 dark:ring-white'
      : 'scale-105 ring-2 ring-[#007AFF] ring-offset-2 ring-offset-white dark:ring-[#5AC8FA] dark:ring-offset-zinc-900';

  const commitHex = (raw: string) => {
    const normalized = normalizeHex(raw);
    if (normalized) {
      onChange(normalized);
      setHexDraft(normalized);
    } else {
      setHexDraft(safeHex);
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {swatches.map((hex) => {
        const active = lowerVal === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            onClick={() => onChange(hex)}
            aria-label={`${ariaLabel} ${hex}`}
            title={hex}
            className={`${dimClass} shrink-0 cursor-pointer rounded-full border border-white/40 transition-transform hover:scale-105 ${
              active ? ringClass : ''
            }`}
            style={{backgroundColor: hex}}
          />
        );
      })}

      <label
        title="Pick a custom color"
        aria-label={`Custom ${ariaLabel.toLowerCase()}`}
        className={`relative ${dimClass} inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-105 ${
          isCustom
            ? `${ringClass} border-white/70`
            : 'border-dashed border-zinc-400 bg-white/80 text-zinc-600 dark:border-white/30 dark:bg-white/10 dark:text-zinc-200'
        }`}
        style={isCustom ? {backgroundColor: safeHex} : undefined}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <Pipette
          className={`pointer-events-none ${size === 'xs' ? 'h-2.5 w-2.5' : 'h-3 w-3'} ${
            isCustom ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]' : ''
          }`}
        />
        <input
          ref={colorInputRef}
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={`Choose custom ${ariaLabel.toLowerCase()}`}
        />
      </label>

      {showHexInput && (
        <input
          type="text"
          value={hexDraft}
          onChange={(e) => {
            const next = e.target.value;
            setHexDraft(next);
            const normalized = normalizeHex(next);
            if (normalized && next.replace('#', '').length === 6) {
              onChange(normalized);
            }
          }}
          onBlur={(e) => commitHex(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitHex((e.target as HTMLInputElement).value);
            }
          }}
          maxLength={7}
          spellCheck={false}
          aria-label={`${ariaLabel} hex code`}
          placeholder="#007AFF"
          className="glass-input w-[76px] rounded-lg px-1.5 py-0.5 font-mono text-[10.5px] uppercase text-zinc-700 outline-none dark:text-zinc-200"
        />
      )}
    </div>
  );
}
