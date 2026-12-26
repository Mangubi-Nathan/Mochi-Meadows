import React from 'react';
import { SigilShapeKind } from '../game/transformProfiles';

interface TransformSigilSvgProps {
  shape: SigilShapeKind;
  col1: string;
  col2: string;
  glow: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders 18 distinct sacred-geometry magic circle crests for Wing (12) and Merfolk (6)
 * transformation sequences so every variation has an unmistakable signature emblem.
 */
export const TransformSigilSvg: React.FC<TransformSigilSvgProps> = ({
  shape,
  col1,
  col2,
  glow,
  className = 'w-[80vmin] h-[80vmin]',
  style,
}) => {
  const ringPts = (count: number, r1: number, r2: number, rotOff = 0) =>
    Array.from({ length: count * 2 }, (_, i) => {
      const a = (i / (count * 2)) * Math.PI * 2 + rotOff;
      const r = i % 2 === 0 ? r1 : r2;
      return `${(160 + Math.cos(a) * r).toFixed(1)},${(160 + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ');

  return (
    <svg viewBox="0 0 320 320" className={className} style={style}>
      {shape === 'lotus' && (
        <>
          <circle cx="160" cy="160" r="142" fill="none" stroke={glow} strokeWidth="2.5" strokeDasharray="8 10" />
          <circle cx="160" cy="160" r="102" fill="none" stroke={col1} strokeWidth="2" />
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse
              key={i}
              cx="160"
              cy="76"
              rx="22"
              ry="48"
              fill="none"
              stroke={i % 2 === 0 ? glow : col1}
              strokeWidth="2.2"
              transform={`rotate(${i * 45} 160 160)`}
            />
          ))}
        </>
      )}

      {shape === 'feathers' && (
        <>
          <circle cx="160" cy="160" r="144" fill="none" stroke={glow} strokeWidth="3.2" />
          <circle cx="160" cy="160" r="126" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="4 8" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M160 28 C178 60, 178 96, 160 120 C142 96, 142 60, 160 28 Z"
              fill="none"
              stroke={i % 2 === 0 ? glow : col2}
              strokeWidth="1.9"
              transform={`rotate(${i * 30} 160 160)`}
            />
          ))}
        </>
      )}

      {shape === 'flame_crest' && (
        <>
          <circle cx="160" cy="160" r="140" fill="none" stroke={col1} strokeWidth="3" strokeDasharray="18 6" />
          <polygon points={ringPts(10, 146, 86, -Math.PI / 2)} fill="none" stroke={glow} strokeWidth="2.8" />
          <polygon points={ringPts(5, 118, 56, Math.PI / 10)} fill="none" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.8" />
        </>
      )}

      {shape === 'swallowtail' && (
        <>
          <circle cx="160" cy="160" r="142" fill="none" stroke={col1} strokeWidth="2.2" strokeDasharray="12 12" />
          {[-1, 1].map((k) => (
            <g key={k} transform={`translate(160 160) scale(${k} 1)`}>
              <path d="M8 0 C54 -84, 134 -68, 128 -10 C122 32, 62 32, 8 4 Z" fill="none" stroke={glow} strokeWidth="2.6" />
              <path d="M8 8 C52 24, 112 72, 86 118 C60 100, 32 62, 8 14 Z" fill="none" stroke={col2} strokeWidth="2.2" />
            </g>
          ))}
        </>
      )}

      {shape === 'prism' && (
        <>
          <polygon points={ringPts(6, 146, 146, 0)} fill="none" stroke={glow} strokeWidth="2.8" />
          <polygon points={ringPts(6, 112, 112, Math.PI / 6)} fill="none" stroke={col1} strokeWidth="2.4" />
          <polygon points="160,26 276,228 44,228" fill="none" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.82" />
          <polygon points="160,294 276,92 44,92" fill="none" stroke={col2} strokeWidth="2" />
        </>
      )}

      {shape === 'sunburst' && (
        <>
          <circle cx="160" cy="160" r="102" fill="none" stroke={glow} strokeWidth="3.5" />
          <polygon points={ringPts(16, 150, 96, 0)} fill="none" stroke={glow} strokeWidth="2.4" />
          <circle cx="160" cy="160" r="130" fill="none" stroke={col1} strokeWidth="1.8" strokeDasharray="6 6" />
        </>
      )}

      {shape === 'crescent' && (
        <>
          <circle cx="160" cy="160" r="142" fill="none" stroke={glow} strokeWidth="2" strokeDasharray="10 14" />
          <path d="M210 56 A112 112 0 1 0 210 264 A86 86 0 1 1 210 56 Z" fill="none" stroke={glow} strokeWidth="3" />
          <circle cx="160" cy="160" r="78" fill="none" stroke={col1} strokeWidth="1.6" strokeDasharray="4 8" />
        </>
      )}

      {shape === 'petal_wreath' && (
        <>
          <circle cx="160" cy="160" r="134" fill="none" stroke={col2} strokeWidth="2" />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              d="M160 22 C188 46, 192 84, 160 100 C128 84, 132 46, 160 22 Z"
              fill="none"
              stroke={i % 2 === 0 ? col1 : glow}
              strokeWidth="2.2"
              transform={`rotate(${i * 36} 160 160)`}
            />
          ))}
        </>
      )}

      {shape === 'astrolabe' && (
        <>
          <circle cx="160" cy="160" r="144" fill="none" stroke={glow} strokeWidth="2.4" />
          <ellipse cx="160" cy="160" rx="142" ry="60" fill="none" stroke={col1} strokeWidth="2.2" transform="rotate(24 160 160)" />
          <ellipse cx="160" cy="160" rx="142" ry="60" fill="none" stroke={col2} strokeWidth="2.2" transform="rotate(-38 160 160)" />
          <polygon points={ringPts(8, 118, 48, 0)} fill="none" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.82" />
        </>
      )}

      {shape === 'hex_grid' && (
        <>
          <polygon points={ringPts(6, 146, 146, Math.PI / 6)} fill="none" stroke={glow} strokeWidth="3" />
          <polygon points={ringPts(6, 112, 112, 0)} fill="none" stroke={col2} strokeWidth="2.2" strokeDasharray="16 6" />
          <polygon points={ringPts(6, 78, 78, Math.PI / 6)} fill="none" stroke="#ffffff" strokeWidth="1.6" />
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
            return (
              <line
                key={i}
                x1={160 + Math.cos(a) * 78}
                y1={160 + Math.sin(a) * 78}
                x2={160 + Math.cos(a) * 146}
                y2={160 + Math.sin(a) * 146}
                stroke={glow}
                strokeWidth="2.2"
              />
            );
          })}
        </>
      )}

      {shape === 'bat_crest' && (
        <>
          <circle cx="160" cy="160" r="142" fill="none" stroke={col2} strokeWidth="2.6" strokeDasharray="22 8" />
          <path
            d="M160 72 L182 114 L268 78 L236 144 L264 186 L204 174 L160 244 L116 174 L56 186 L84 144 L52 78 L138 114 Z"
            fill="none"
            stroke={glow}
            strokeWidth="2.6"
          />
          <circle cx="160" cy="160" r="46" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.7" />
        </>
      )}

      {shape === 'cloud_halo' && (
        <>
          <circle cx="160" cy="160" r="138" fill="none" stroke={glow} strokeWidth="2.2" strokeDasharray="14 14" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <circle key={i} cx={160 + Math.cos(a) * 114} cy={160 + Math.sin(a) * 114} r="28" fill="none" stroke={col1} strokeWidth="2" />;
          })}
          <circle cx="160" cy="160" r="76" fill="none" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.75" />
        </>
      )}

      {shape === 'shell_mandala' && (
        <>
          <circle cx="160" cy="160" r="142" fill="none" stroke={glow} strokeWidth="2.2" strokeDasharray="10 8" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d="M160 24 Q194 84, 160 160 Q126 84, 160 24 Z"
              fill="none"
              stroke={i % 2 === 0 ? glow : col1}
              strokeWidth="2"
              transform={`rotate(${i * 40} 160 160)`}
            />
          ))}
        </>
      )}

      {shape === 'coral_wreath' && (
        <>
          <circle cx="160" cy="160" r="136" fill="none" stroke={col1} strokeWidth="2.4" />
          <polygon points={ringPts(14, 146, 108, 0)} fill="none" stroke={glow} strokeWidth="2.2" />
          <circle cx="160" cy="160" r="88" fill="none" stroke={col2} strokeWidth="2" strokeDasharray="8 10" />
        </>
      )}

      {shape === 'abyss_eye' && (
        <>
          <circle cx="160" cy="160" r="144" fill="none" stroke={col2} strokeWidth="2.2" strokeDasharray="4 10" />
          <path d="M24 160 Q160 56, 296 160 Q160 264, 24 160 Z" fill="none" stroke={glow} strokeWidth="3" />
          <circle cx="160" cy="160" r="46" fill="none" stroke="#ffffff" strokeWidth="2.4" />
          <polygon points="160,96 176,160 160,224 144,160" fill="none" stroke={glow} strokeWidth="2.2" />
        </>
      )}

      {shape === 'kelp_spiral' && (
        <>
          <circle cx="160" cy="160" r="140" fill="none" stroke={col1} strokeWidth="2" strokeDasharray="16 12" />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              d="M160 160 Q210 112, 180 42 Q166 24, 152 38"
              fill="none"
              stroke={i % 2 === 0 ? glow : col2}
              strokeWidth="2.8"
              transform={`rotate(${i * 60} 160 160)`}
            />
          ))}
        </>
      )}

      {shape === 'shark_compass' && (
        <>
          <circle cx="160" cy="160" r="144" fill="none" stroke={glow} strokeWidth="2.8" strokeDasharray="34 10" />
          <polygon points={ringPts(4, 152, 54, -Math.PI / 2)} fill="none" stroke="#ffffff" strokeWidth="2.8" />
          <polygon points={ringPts(4, 118, 42, -Math.PI / 4)} fill="none" stroke={col2} strokeWidth="2" />
          <circle cx="160" cy="160" r="96" fill="none" stroke={col1} strokeWidth="1.8" />
        </>
      )}

      {shape === 'royal_crown' && (
        <>
          <circle cx="160" cy="160" r="144" fill="none" stroke={glow} strokeWidth="3.2" />
          <circle cx="160" cy="160" r="126" fill="none" stroke={col2} strokeWidth="2.2" strokeDasharray="12 6" />
          <polygon points={ringPts(8, 146, 98, -Math.PI / 2)} fill="none" stroke={glow} strokeWidth="2.4" />
          <path d="M96 208 L108 122 L138 158 L160 102 L182 158 L212 122 L224 208 Z" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeOpacity="0.88" />
        </>
      )}
    </svg>
  );
};
