import { PALETTE } from '../tokens/palette';
import { RADII, TYPOGRAPHY } from '../tokens/layout';

interface BarkSpectrumCanvasProps {
  barkBands: number[];
  sharpnessAcum: number;
}

export function BarkSpectrumCanvas({
  barkBands,
  sharpnessAcum,
}: BarkSpectrumCanvasProps) {
  return (
    <div
      className="relative w-full px-3 py-2.5 border overflow-hidden"
      style={{
        backgroundColor: PALETTE.oscilloscopeBg,
        borderColor: PALETTE.oscilloscopeGrid,
        borderRadius: RADII.innerCardPx,
      }}
    >
      <div className="flex items-end gap-1 h-12 relative">
        {barkBands.map((energy, idx) => {
          const isHigh = idx >= 16;
          const barColor = isHigh
            ? sharpnessAcum > 1.75
              ? PALETTE.semanticWarning
              : PALETTE.oscilloscopeTraceFdtd
            : PALETTE.oscilloscopeTrace;
          const heightPct = Math.max(8, Math.round(energy * 100));
          return (
            <div
              key={idx}
              className="flex-1 rounded-t-xs transition-all"
              style={{
                height: `${heightPct}%`,
                backgroundColor: barColor,
              }}
              title={`Bark ${idx + 1}: ${Math.round(energy * 100)}%`}
            />
          );
        })}
        <div
          className="absolute top-0 bottom-0 w-px pointer-events-none"
          style={{
            left: '65.8%',
            backgroundColor: PALETTE.inkOnDarkMuted,
          }}
        />
      </div>
      <div
        className="flex items-center justify-between pt-1.5 text-[10px] font-mono"
        style={{ color: PALETTE.inkOnDarkMuted, fontFamily: TYPOGRAPHY.fontMono }}
      >
        <span>1 Bark</span>
        <span>15.8 Bark (~3.2 кГц · DIN 45692)</span>
        <span>24 Bark</span>
      </div>
    </div>
  );
}
