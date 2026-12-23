/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { ComicPanel, GazetteComic } from '../game/gazetteData';
import { renderComicPanelSnapshot } from '../game/gazette3DStage';

interface ComicStripRendererProps {
  comic: GazetteComic;
  compact?: boolean;
  onInspectPanel?: (comic: GazetteComic, panelIndex: number) => void;
}

const BIOME_BACKDROP: Record<ComicPanel['bg'], string> = {
  meadow: 'linear-gradient(180deg, #5ec2ff 0%, #c6f0ff 68%, #88dc72 100%)',
  shore: 'linear-gradient(180deg, #54c3ff 0%, #dcf7ff 64%, #f4d89e 100%)',
  sea: 'linear-gradient(180deg, #0d3f75 0%, #176ca6 66%, #299ac2 100%)',
  sky: 'linear-gradient(180deg, #57a8f2 0%, #bde3ff 70%, #f4faff 100%)',
  glowdeep: 'linear-gradient(180deg, #120d26 0%, #241a4a 70%, #382669 100%)',
  moonroad: 'linear-gradient(180deg, #151030 0%, #2f2363 72%, #4e3985 100%)',
  bakery: 'linear-gradient(180deg, #ffe1c2 0%, #fff4e4 70%, #d4a678 100%)',
  teahouse: 'linear-gradient(180deg, #241b36 0%, #463261 70%, #7d5740 100%)',
};

export const ComicStripRenderer: React.FC<ComicStripRendererProps> = ({
  comic,
  compact = false,
  onInspectPanel,
}) => {
  // Bake real 3D miniature diorama snapshots once per strip via shared WebGL renderer
  const panelSnapshots = useMemo(() => {
    const w = compact ? 380 : 440;
    const h = compact ? 285 : 330;
    return comic.panels.map((panel) => renderComicPanelSnapshot(comic, panel, w, h));
  }, [comic, compact]);

  return (
    <div
      className="relative rounded-2xl p-3.5 sm:p-4 border border-[#3a2640]/25 dark:border-[#d9a441]/45 shadow-[0_14px_30px_-10px_rgba(34,18,52,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] transition-transform duration-200"
      style={{
        background: `linear-gradient(145deg, ${comic.accentColor} 0%, #fdfaf3 100%)`,
      }}
    >
      {/* Strip Title Banner with tactile gilded rule */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 mb-3 border-b border-[#3a2640]/15 text-[#2c1c32]">
        <div className="min-w-0">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#6d4e66]">
            {comic.series} · 3D Diorama Strip
          </div>
          <h4 className="font-display text-base sm:text-lg font-extrabold leading-tight tracking-tight text-[#25152b]">
            {comic.title}
          </h4>
        </div>
        <span className="text-[11px] font-semibold text-[#5e4459]">
          Sculpted by {comic.author}
        </span>
      </div>

      {/* Multi-Panel 3D Diorama Grid */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 md:grid-cols-3'}`}>
        {comic.panels.map((panel, pIdx) => {
          const snapshot = panelSnapshots[pIdx];
          const clickable = Boolean(onInspectPanel);
          return (
            <div
              key={panel.id}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              onClick={clickable ? () => onInspectPanel?.(comic, pIdx) : undefined}
              onKeyDown={
                clickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onInspectPanel?.(comic, pIdx);
                      }
                    }
                  : undefined
              }
              title={clickable ? 'Open interactive 3D comic panel viewer' : undefined}
              className={`group flex flex-col rounded-xl overflow-hidden border border-[#2d1c36]/80 bg-[#fffdf8] shadow-[0_10px_22px_-8px_rgba(28,14,42,0.42),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-200 ${
                clickable
                  ? 'cursor-pointer hover:-translate-y-1 hover:shadow-[0_18px_30px_-10px_rgba(28,14,42,0.52)] hover:border-[#d9a441] focus-visible:outline-2 focus-visible:outline-[#d9487d]'
                  : ''
              }`}
            >
              {/* Rendered 3D Diorama Stage Frame */}
              <div
                className="relative aspect-4/3 w-full overflow-hidden"
                style={{ background: BIOME_BACKDROP[panel.bg] }}
              >
                {snapshot ? (
                  <img
                    src={snapshot}
                    alt={`${comic.title} panel ${pIdx + 1}: ${panel.speech || panel.caption || panel.bg}`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    draggable={false}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3 text-center text-xs font-bold text-white/90">
                    {panel.caption || `Panel ${pIdx + 1}`}
                  </div>
                )}

                {/* Subtle top vignette for crisp caption legibility */}
                {panel.caption && (
                  <div className="absolute top-2 left-2 max-w-[82%] bg-[#fff8e0]/95 border border-[#3a2244]/85 text-[#2d1b34] px-2 py-0.5 rounded-md text-[9.5px] font-extrabold leading-tight shadow-[0_2px_6px_rgba(0,0,0,0.22)]">
                    {panel.caption}
                  </div>
                )}

                {/* Quiet interactive 3D affordance on hover */}
                {clickable && (
                  <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#1a1128]/78 text-[#fff6da] text-[9px] font-bold tracking-wide opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    View 3D
                  </div>
                )}
              </div>

              {/* Layered Speech & Dialogue Box */}
              {(panel.speech || panel.reply) && (
                <div className="bg-[#fffef9] border-t border-[#2d1c36]/80 px-3 py-2.5 text-[11px] sm:text-xs font-bold text-[#291a2f] leading-snug min-h-[52px] flex flex-col justify-center gap-1">
                  {panel.speech && (
                    <p>
                      {panel.speaker && (
                        <span className="font-black text-[#a83160] mr-1">{panel.speaker}:</span>
                      )}
                      <span>“{panel.speech}”</span>
                    </p>
                  )}
                  {panel.reply && (
                    <p className="text-[#4c3454]">
                      {panel.replySpeaker && (
                        <span className="font-black text-[#3b5e96] mr-1">{panel.replySpeaker}:</span>
                      )}
                      <span>“{panel.reply}”</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
