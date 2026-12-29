import {useEffect, useState} from 'react';
import type {ImageFrame} from '../types.ts';
import {DEFAULT_PORTRAIT_FRAME, getImageFrameStyle} from '../utils/imageFrame.ts';

interface CharacterAvatarProps {
  name: string;
  avatarUrl?: string;
  avatarFrame?: ImageFrame;
  accentColor: string;
  className?: string;
  textClassName?: string;
}

export function CharacterAvatar({
  name,
  avatarUrl,
  avatarFrame,
  accentColor,
  className = '',
  textClassName = 'text-xl',
}: CharacterAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || '?';

  if (avatarUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-zinc-900/15 ${className}`}>
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={getImageFrameStyle(avatarFrame, DEFAULT_PORTRAIT_FRAME)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden font-semibold text-white select-none ${className}`}
      style={{
        background: `linear-gradient(145deg, ${accentColor} 0%, #111827 130%)`,
        fontFamily: 'var(--font-display)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.28),transparent_58%)]"
      />
      <span className={`relative z-10 tracking-tight ${textClassName}`}>{initials}</span>
    </div>
  );
}
