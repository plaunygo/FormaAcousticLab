import { PALETTE } from '../tokens/palette';
import { RADII, TYPOGRAPHY } from '../tokens/layout';
import { type PsychoacousticMetrics } from '../math/din45692';

interface MetricsGridProps {
  metrics: PsychoacousticMetrics;
  restitution: number;
  contactTimeMs: number;
  erbMaskingRisk: boolean;
  minSeparationErb: number;
  onSoftenSharpness: () => void;
}

export function MetricsGrid({
  metrics,
  restitution,
  contactTimeMs,
  erbMaskingRisk,
  minSeparationErb,
  onSoftenSharpness,
}: MetricsGridProps) {
  const cards = [
    {
      label: 'Центр масс',
      value: `${metrics.centroidHz} Гц`,
      alert: false,
    },
    {
      label: 'DIN 45692 (Acum)',
      value: `${metrics.sharpnessAcum.toFixed(2)} acum`,
      alert: metrics.isFatigueRisk,
    },
    {
      label: 'Zwicker PA',
      value: `${metrics.zwickerPa.toFixed(2)} · ${metrics.roughnessAsp.toFixed(2)} asp`,
      alert: false,
    },
    {
      label: 'Hunt–Crossley (e / Tc)',
      value: `e=${restitution.toFixed(2)} · ${contactTimeMs.toFixed(1)} мс`,
      alert: false,
    },
    {
      label: 'Полоса >3.2 кГц',
      value: `${metrics.highBandPercent}%`,
      alert: metrics.highBandPercent > 35,
    },
    {
      label: 'Индекс тепла',
      value: `${metrics.warmthIndex}/100 · ${metrics.warmthLabel}`,
      alert: false,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="border px-4 py-3 flex flex-col gap-1"
            style={{
              backgroundColor: card.alert ? PALETTE.semanticWarningBg : PALETTE.surface,
              borderColor: card.alert ? PALETTE.semanticWarning : PALETTE.borderHairline,
              borderRadius: RADII.innerCardPx,
            }}
          >
            <span className="text-xs" style={{ color: PALETTE.inkMuted }}>
              {card.label}
            </span>
            <span
              className="text-base font-semibold font-mono tabular-nums"
              style={{
                color: card.alert ? PALETTE.semanticWarning : PALETTE.inkPrimary,
                fontFamily: TYPOGRAPHY.fontMono,
              }}
            >
              {card.value}
            </span>
          </div>
        ))}
      </div>

      {(metrics.isFatigueRisk || erbMaskingRisk) && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border px-4 py-2.5"
          style={{
            backgroundColor: PALETTE.semanticWarningBg,
            borderColor: PALETTE.semanticWarning,
            borderRadius: RADII.innerCardPx,
          }}
        >
          <p className="text-xs" style={{ color: PALETTE.inkPrimary }}>
            {metrics.isFatigueRisk
              ? `Превышен порог резкости DIN 45692 (${metrics.sharpnessAcum.toFixed(2)} > 1.75 acum). `
              : ''}
            {erbMaskingRisk
              ? `Обнаружена кохлеарная маскировка обертонов (${minSeparationErb.toFixed(2)} ERB < 1.0 ERB).`
              : ''}
          </p>
          {metrics.isFatigueRisk && (
            <button
              type="button"
              onClick={onSoftenSharpness}
              className="px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: PALETTE.surface,
                borderColor: PALETTE.semanticWarning,
                color: PALETTE.inkPrimary,
                borderRadius: RADII.buttonPx,
              }}
            >
              Автосмягчение (ISO 226 + TED)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
