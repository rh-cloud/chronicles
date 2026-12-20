import React, { useState } from 'react';
import type { AvatarFrame } from '../types/chess';
import { AVATAR_FRAMES } from '../chess/progression';

interface AvatarBadgeProps {
  src?: string;
  name: string;
  glyph?: string;
  accentColor?: string;
  frame?: AvatarFrame | string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-base',
  lg: 'w-14 h-14 text-2xl',
  xl: 'w-20 h-20 text-3xl',
};

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  src,
  name,
  glyph,
  accentColor = '#c8a256',
  frame = 'gold',
  size = 'md',
  className = '',
}) => {
  const [failedSrc, setFailedSrc] = useState('');
  const showImage = Boolean(src) && src !== failedSrc;
  const frameSpec = AVATAR_FRAMES.find((f) => f.id === frame) || AVATAR_FRAMES[0];

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 flex items-center justify-center font-display font-semibold select-none ${SIZE_MAP[size]} ${frameSpec.ringClass} ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${accentColor}44 0%, #171b27 72%, #0e1017 100%)`,
        color: '#f2eee4',
      }}
      title={name}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src || '')}
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{glyph || name.slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
};
