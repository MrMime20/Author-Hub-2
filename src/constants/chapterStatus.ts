import type {ChapterStatus} from '../types.ts';

export const CHAPTER_STATUS_OPTIONS: ChapterStatus[] = ['Outline', 'Draft', 'Revised', 'Final'];

export const CHAPTER_STATUS_STYLE: Record<ChapterStatus, string> = {
  Outline:
    'border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:border-zinc-500/40 dark:bg-zinc-400/15 dark:text-zinc-300',
  Draft:
    'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300',
  Revised:
    'border-[#007AFF]/35 bg-[#007AFF]/12 text-[#0058B8] dark:border-[#5AC8FA]/35 dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]',
  Final:
    'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-300',
};
