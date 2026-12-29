import {useEffect, useState} from 'react';
import {BookOpen} from 'lucide-react';
import type {ImageFrame} from '../types.ts';
import {getImageFrameStyle} from '../utils/imageFrame.ts';

interface ProjectCoverProps {
  title: string;
  coverUrl?: string;
  coverFrame?: ImageFrame;
  accentColor: string;
  className?: string;
  /** Compact thumbnail mode (e.g. inside sidebar or list rows) */
  compact?: boolean;
}

export function ProjectCover({
  title,
  coverUrl,
  coverFrame,
  accentColor,
  className = '',
  compact = false,
}: ProjectCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [coverUrl]);

  const initial = title.trim().charAt(0).toUpperCase() || 'B';
  const showImage = Boolean(coverUrl) && !imgFailed;
  const isStarAtlas = coverUrl?.includes('cover_star_atlas') ?? false;

  if (showImage) {
    return (
      <div
        className={`relative overflow-hidden bg-zinc-900/20 ${className}`}
      >
        <img
          src={coverUrl}
          alt={`${title} cover`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={
            coverFrame
              ? getImageFrameStyle(coverFrame)
              : isStarAtlas
                ? {transform: 'scale(1.16)'}
                : undefined
          }
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/28 via-transparent to-white/10"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden text-white ${className}`}
      style={{
        background: `linear-gradient(155deg, ${accentColor} 0%, #111827 125%)`,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.28),transparent_56%)]"
      />
      {compact ? (
        <span
          className="relative z-10 text-sm font-semibold tracking-tight"
          style={{fontFamily: 'var(--font-display)'}}
        >
          {initial}
        </span>
      ) : (
        <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
          <span
            className="text-5xl font-semibold leading-none tracking-tight text-white/95 drop-shadow-sm"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {initial}
          </span>
          <BookOpen className="h-4 w-4 text-white/60" />
        </div>
      )}
    </div>
  );
}
