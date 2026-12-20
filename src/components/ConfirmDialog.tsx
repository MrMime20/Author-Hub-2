import {useEffect} from 'react';
import {AlertTriangle, X} from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/32 p-4 backdrop-blur-lg dark:bg-black/52"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="animate-glass-modal w-full max-w-md rounded-[28px] border border-white/62 bg-white/72 p-6 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.92),inset_0_-1px_0_rgba(255,255,255,0.22),0_32px_72px_-20px_rgba(15,23,42,0.42)] backdrop-blur-2xl backdrop-saturate-[190%] dark:border-white/18 dark:bg-zinc-900/74 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.24),inset_0_-1px_0_rgba(255,255,255,0.06),0_32px_72px_-20px_rgba(0,0,0,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {destructive && (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-red-400/30 bg-red-500/16 text-red-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:bg-red-500/22 dark:text-red-400">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
            )}
            <div>
              <h2
                id="confirm-dialog-title"
                className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="glass-icon-btn h-7 w-7 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="glass-btn px-4 py-2 text-sm font-medium"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={
              destructive
                ? 'glass-btn-danger px-4 py-2 text-sm font-medium'
                : 'glass-btn-primary px-4 py-2 text-sm font-medium'
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
