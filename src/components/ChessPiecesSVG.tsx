import React from 'react';
import type { PieceColor, PieceType } from '../types/chess';

interface ChessPieceSVGProps {
  color: PieceColor;
  type: PieceType;
  className?: string;
}

// Royal Staunton luxury vector pieces with multi-stop ivory/obsidian shading,
// burnished gold trim filigree, specular rim highlights, and deep grounding shadows.
export const ChessPieceSVG: React.FC<ChessPieceSVGProps> = ({
  color,
  type,
  className = 'w-[88%] h-[88%]',
}) => {
  const isW = color === 'w';
  const stroke = isW ? '#2c2013' : '#080a0f';
  const gold = isW ? '#8f6b32' : '#e0bb68';
  const goldBright = isW ? '#b68a44' : '#f4d582';
  const shine = isW ? '#ffffff' : '#96a6c7';
  const shadowTone = isW ? '#b9a279' : '#0c0f16';
  const uid = `${color}-${type}`;

  return (
    <svg
      viewBox="0 0 48 48"
      className={`select-none pointer-events-none drop-shadow-[0_4px_4px_rgba(0,0,0,0.48)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`cp-w-${uid}`} x1="0.12" y1="0.05" x2="0.88" y2="0.95">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="38%" stopColor="#f5ecda" />
          <stop offset="76%" stopColor="#dfd0b0" />
          <stop offset="100%" stopColor="#bca47b" />
        </linearGradient>
        <linearGradient id={`cp-b-${uid}`} x1="0.12" y1="0.05" x2="0.88" y2="0.95">
          <stop offset="0%" stopColor="#586480" />
          <stop offset="32%" stopColor="#2e3547" />
          <stop offset="72%" stopColor="#171b26" />
          <stop offset="100%" stopColor="#0a0d14" />
        </linearGradient>
        <linearGradient id={`cp-rim-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={gold} />
          <stop offset="50%" stopColor={goldBright} />
          <stop offset="100%" stopColor={gold} />
        </linearGradient>
      </defs>

      {/* Soft contact ellipse grounding the piece onto the tile */}
      <ellipse cx="24" cy="42.4" rx="13" ry="2.2" fill="#000000" opacity={isW ? '0.26' : '0.42'} />

      <g
        fill={isW ? `url(#cp-w-${uid})` : `url(#cp-b-${uid})`}
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'p' && (
          <>
            {/* Sculpted plinth base */}
            <path d="M12.5 41.2h23c0-2.6-1.2-4.2-3.2-4.8H15.7c-2 .6-3.2 2.2-3.2 4.8z" />
            {/* Pedestal body */}
            <path d="M24 10c-2.6 0-4.7 2.1-4.7 4.7 0 1.1.36 2.08.96 2.88-2.22 1.26-3.7 3.58-3.7 6.26 0 2.38 1.1 4.46 2.82 5.78-2.92 1.14-4.72 3.5-5.16 6.84h19.56c-.44-3.34-2.24-5.7-5.16-6.84 1.72-1.32 2.82-3.4 2.82-5.78 0-2.68-1.48-5-3.7-6.26.6-.8.96-1.78.96-2.88C28.7 12.1 26.6 10 24 10z" />
            {/* Gold neck collar & plinth trim */}
            <path d="M17.4 28.4c2.1.7 11.1.7 13.2 0" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.6" />
            <path d="M14.2 38.4h19.6" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.5" />
            <path d="M19.8 17.6c1.5.5 6.9.5 8.4 0" fill="none" stroke={gold} strokeWidth="1.15" opacity="0.85" />
            {/* Specular highlights */}
            <path d="M21.4 12.4a2.2 2.2 0 0 0-1.1 2.2" fill="none" stroke={shine} strokeWidth="1.5" opacity="0.72" />
            <path d="M19.3 20.6c-1 1.4-1.2 3.3-.6 4.8" fill="none" stroke={shine} strokeWidth="1.25" opacity="0.48" />
          </>
        )}

        {type === 'r' && (
          <>
            {/* Two-tier fortress plinth */}
            <path d="M9.5 41.5h29v-3.8h-29v3.8z" />
            <path d="M12.5 37.7l1.8-3.2h19.4l1.8 3.2H12.5z" />
            {/* Battlements with sharp merlons */}
            <path d="M11 14.5V8.5h4.8v2.6h5.8V8.5h4.8v2.6h5.8V8.5H37v6L33.5 18v16.5h-19V18L11 14.5z" />
            {/* Stone courses & gold belts */}
            <path d="M11.6 14.8h24.8" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.65" />
            <path d="M14.5 18.2h19" fill="none" stroke={gold} strokeWidth="1.2" opacity="0.82" />
            <path d="M14.5 33.4h19" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.65" />
            <path d="M12.2 39.2h23.6" fill="none" stroke={gold} strokeWidth="1.1" opacity="0.65" />
            {/* Arched arrow slit */}
            <path d="M22.2 22.8c0-1.3 3.6-1.3 3.6 0v4.8h-3.6v-4.8z" fill={shadowTone} stroke={gold} strokeWidth="0.95" />
            {/* Vertical edge sheen */}
            <path d="M17.2 19.6v12.2" fill="none" stroke={shine} strokeWidth="1.45" opacity="0.42" />
          </>
        )}

        {type === 'n' && (
          <>
            {/* Sculpted plinth */}
            <path d="M11 41.5h26.5v-3.6H11v3.6z" />
            {/* Warhorse neck & armored chest */}
            <path d="M14.5 37.9c0-7.6 5.2-11.2 4.6-16.4-2.2 2-4.6 3.5-7.4 4.2-2.2.6-3.8-.6-4-2.8-.2-1.8.8-3.8 2.4-5.4l4-5.2c1.1-1.5 2.5-3.2 2.4-5.2 2 .2 3.4 1.3 4.1 2.8 1.4-1.8 3.2-2.7 4.7-2.6.2 1.2-.2 2.5-.9 3.6 8.2 1.2 12.6 8.2 12.1 27H14.5z" />
            {/* Flowing armored mane band */}
            <path d="M25.6 10.6c5.8 1.4 9.6 7.5 9.2 27.3h2.1c.6-18.8-3.4-26-10.7-27.6l-.6.3z" fill={`url(#cp-rim-${uid})`} stroke="none" opacity="0.9" />
            {/* Bridle strap & cheek guard */}
            <path d="M12.6 22.8l7.4-4.2" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.5" />
            <path d="M11.8 25.4c1.2-.4 2.3-.9 3-1.6" fill="none" stroke={goldBright} strokeWidth="1.15" />
            {/* Fierce carved eye & nostril */}
            <path d="M16.5 14.8l2.4-.9" fill="none" stroke={goldBright} strokeWidth="1.6" />
            <circle cx="17.8" cy="15.3" r="0.95" fill={stroke} stroke="none" />
            <circle cx="10.4" cy="22.8" r="0.9" fill={stroke} stroke="none" />
            {/* Base trim */}
            <path d="M13 38.9h22.5" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.5" />
            {/* Crest highlight */}
            <path d="M15.8 11.8c-1.8 2.4-3.8 4.8-5.1 7.2" fill="none" stroke={shine} strokeWidth="1.35" opacity="0.46" />
          </>
        )}

        {type === 'b' && (
          <>
            {/* Curved ceremonial base */}
            <path d="M10.5 39.2c3.8-1 10.2.5 13.5-2 3.3 2.5 9.7 1 13.5 2 1 .4 2 1.2 2.4 2.2-1 .8-2 .9-3.4.5-3.6-1-9.4.5-12.5-1.1-3.1 1.6-8.9.1-12.5 1.1-1.4.4-2.4.3-3.4-.5.4-1 1.4-1.8 2.4-2.2z" />
            {/* Mitre silhouette & robes */}
            <path d="M15.5 34.4c2.6 2 14.4 2 17 0 .6-1.4.2-2.8-.6-3.8 5.2-3.6 5.6-12.4-7.9-18.8-13.5 6.4-13.1 15.2-7.9 18.8-.8 1-1.2 2.4-.6 3.8z" />
            {/* Finial orb */}
            <circle cx="24" cy="9" r="2.7" />
            <circle cx="23.2" cy="8.1" r="0.9" fill={shine} stroke="none" opacity="0.72" />
            {/* Diagonal mitre bevel & cross emblem */}
            <path d="M24 16.5v6.4M20.8 19.7h6.4" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.85" />
            <path d="M16.2 29.5c2.2.8 13.4.8 15.6 0" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.55" />
            <path d="M16.6 33.4c2.4.8 12.4.8 14.8 0" fill="none" stroke={gold} strokeWidth="1.2" opacity="0.82" />
            {/* Specular sheen */}
            <path d="M20.8 14.8c-2.8 2.8-3.4 6.6-2.4 9.8" fill="none" stroke={shine} strokeWidth="1.35" opacity="0.46" />
          </>
        )}

        {type === 'q' && (
          <>
            {/* Tiered royal gown base */}
            <path d="M10.5 41.2h27c0-2.4-.9-4.1-2.5-5.2.9-1.8.8-3.8.2-5.4H12.8c-.6 1.6-.7 3.6.2 5.4-1.6 1.1-2.5 2.8-2.5 5.2z" />
            {/* 5-point imperial coronet */}
            <path d="M12.5 30.6l-5-14.4 9.4 10.6L16 11.4l5.2 13.4L24 9.6l2.8 15.2L32 11.4l-.9 15.4 9.4-10.6-5 14.4c-6.5-1.6-16.5-1.6-23 0z" />
            {/* Crown pearl tips */}
            <circle cx="6.8" cy="14.2" r="2.2" fill={`url(#cp-rim-${uid})`} />
            <circle cx="15.7" cy="9.6" r="2.2" fill={`url(#cp-rim-${uid})`} />
            <circle cx="24" cy="7.6" r="2.6" fill={`url(#cp-rim-${uid})`} />
            <circle cx="32.3" cy="9.6" r="2.2" fill={`url(#cp-rim-${uid})`} />
            <circle cx="41.2" cy="14.2" r="2.2" fill={`url(#cp-rim-${uid})`} />
            {/* Gold belts & centerpiece jewel */}
            <path d="M12.8 30.8c3.6-1.2 18.8-1.2 22.4 0" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.65" />
            <path d="M12.6 35.4c3.6-1.1 19.2-1.1 22.8 0" fill="none" stroke={gold} strokeWidth="1.35" opacity="0.85" />
            <path d="M11.8 39h24.4" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.5" />
            <polygon points="24,31.2 26,33.4 24,35.6 22,33.4" fill={goldBright} stroke={stroke} strokeWidth="0.9" />
            <circle cx="23.4" cy="6.9" r="0.85" fill={shine} stroke="none" opacity="0.8" />
          </>
        )}

        {type === 'k' && (
          <>
            {/* Regal cross finial */}
            <path d="M24 5.2v7.6M20.4 8.2h7.2" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="2.4" />
            <circle cx="24" cy="13.2" r="1.7" fill={`url(#cp-rim-${uid})`} />
            {/* Sculpted sovereign crown lobes */}
            <path d="M12.8 40.6c5.6 2.6 16.8 2.6 22.4 0v-7.4s9.2-4.8 6.4-11.2c-3.8-7.2-14.2-4.4-17.6 3.6v2.8-2.8c-3.4-8-13.8-10.8-17.6-3.6-2.8 6.4 6.4 11.2 6.4 11.2v7.4z" />
            {/* Central jewel crest */}
            <path d="M24 25.4c4.2-7.6 3.2-11.8 0-12.4-3.2.6-4.2 4.8 0 12.4z" fill={isW ? '#fff7e6' : '#2f374b'} />
            <circle cx="24" cy="19.6" r="1.6" fill={`url(#cp-rim-${uid})`} stroke="none" />
            {/* Triple imperial bands */}
            <path d="M13 33c4.2-2.2 17.8-2.2 22 0" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.7" />
            <path d="M13 36.6c4.2-2.2 17.8-2.2 22 0" fill="none" stroke={gold} strokeWidth="1.35" opacity="0.88" />
            <path d="M13 40c4.2-2 17.8-2 22 0" fill="none" stroke={`url(#cp-rim-${uid})`} strokeWidth="1.6" />
            {/* Specular lobe highlight */}
            <path d="M14.2 19c-2.6 1.2-4.8 3.6-4.4 6.8" fill="none" stroke={shine} strokeWidth="1.45" opacity="0.45" />
          </>
        )}
      </g>
    </svg>
  );
};
