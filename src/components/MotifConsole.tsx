import { Check, Download, Sparkles } from 'lucide-react';
import { EARCON_MOTIFS, type MotifId } from '../tokens/motifs';
import { SPEAKER_TARGETS } from '../tokens/speaker';
import { type MaterialPreset } from '../tokens/materials';
import { PALETTE } from '../tokens/palette';
import { RADII, SPACING, TYPOGRAPHY } from '../tokens/layout';
import { type SynthParams, type SynthesizedMotif } from '../math/earconSynth';
import { type FdtdBakeResult } from '../math/mindlinFdtd';
import { OscilloscopeCanvas } from './OscilloscopeCanvas';
import { BarkSpectrumCanvas } from './BarkSpectrumCanvas';
import { MetricsGrid } from './MetricsGrid';

interface MotifConsoleProps {
  material: MaterialPreset;
  activeMotifId: MotifId;
  synthesized: SynthesizedMotif;
  params: SynthParams;
  fdtdBake: FdtdBakeResult | null;
  variationSeed: number;
  autoRoundRobin: boolean;
  onChangeParams: (next: SynthParams) => void;
  onSelectVariation: (seed: number, autoRr: boolean) => void;
  onTriggerMotif: (motifId: MotifId) => void;
  onDownloadWav: () => void;
  onDownloadAhap: () => void;
  onSoftenSharpness: () => void;
}

export function MotifConsole({
  material,
  activeMotifId,
  synthesized,
  params,
  fdtdBake,
  variationSeed,
  autoRoundRobin,
  onChangeParams,
  onSelectVariation,
  onTriggerMotif,
  onDownloadWav,
  onDownloadAhap,
  onSoftenSharpness,
}: MotifConsoleProps) {
  const activeSpeaker = params.speakerTarget ?? 'studio';

  return (
    <section
      className="flex-1 min-w-0 border p-5 flex flex-col gap-4"
      style={{
        backgroundColor: PALETTE.surface,
        borderColor: PALETTE.borderHairline,
        borderRadius: RADII.outerPanelPx,
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1
            className="text-lg font-semibold tracking-tight"
            style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
          >
            02. Осциллограмма, спектр Bark и 14 мотивов UI
          </h1>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() =>
                onChangeParams({ ...params, iso226Enabled: !params.iso226Enabled })
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: params.iso226Enabled
                  ? PALETTE.accentSoft
                  : PALETTE.surfaceSubtle,
                borderColor: params.iso226Enabled
                  ? PALETTE.borderActive
                  : PALETTE.borderHairline,
                color: PALETTE.inkPrimary,
                borderRadius: RADII.buttonPx,
              }}
              aria-pressed={params.iso226Enabled}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ISO 226</span>
            </button>

            <div className="flex items-center gap-2.5">
              <label
                htmlFor="master-volume"
                className="text-xs font-mono tabular-nums whitespace-nowrap"
                style={{ color: PALETTE.inkSecondary }}
              >
                Громкость {Math.round(params.volume * 100)}%
              </label>
              <input
                id="master-volume"
                type="range"
                min={0.1}
                max={1.0}
                step={0.01}
                value={params.volume}
                onChange={(e) =>
                  onChangeParams({ ...params, volume: Number(e.target.value) })
                }
                className="lab-slider w-28"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs" style={{ color: PALETTE.inkMuted }}>
            Динамик:
          </span>
          {SPEAKER_TARGETS.map((spk) => {
            const selected = activeSpeaker === spk.id;
            return (
              <button
                key={spk.id}
                type="button"
                onClick={() => onChangeParams({ ...params, speakerTarget: spk.id })}
                className="px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer"
                style={{
                  backgroundColor: selected ? PALETTE.surfaceActive : PALETTE.surfaceSubtle,
                  borderColor: selected ? PALETTE.surfaceActive : PALETTE.borderHairline,
                  color: selected ? PALETTE.inkOnDark : PALETTE.inkSecondary,
                  borderRadius: RADII.buttonPx,
                }}
              >
                {spk.shortLabel}
              </button>
            );
          })}

          <span className="text-xs ml-2" style={{ color: PALETTE.inkMuted }}>
            Вариация:
          </span>
          {[0, 1, 2, 3].map((seed) => {
            const selected = !autoRoundRobin && variationSeed === seed;
            return (
              <button
                key={seed}
                type="button"
                onClick={() => onSelectVariation(seed, false)}
                className="px-2 py-1 text-xs font-mono border transition-colors cursor-pointer"
                style={{
                  backgroundColor: selected ? PALETTE.accentSoft : PALETTE.surface,
                  borderColor: selected ? PALETTE.borderActive : PALETTE.borderHairline,
                  color: PALETTE.inkPrimary,
                  borderRadius: RADII.buttonPx,
                }}
              >
                {seed === 0 ? 'Ориг' : `v${seed}`}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onSelectVariation(variationSeed, !autoRoundRobin)}
            className="px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer"
            style={{
              backgroundColor: autoRoundRobin ? PALETTE.accentSoft : PALETTE.surface,
              borderColor: autoRoundRobin ? PALETTE.borderActive : PALETTE.borderHairline,
              color: PALETTE.inkPrimary,
              borderRadius: RADII.buttonPx,
            }}
          >
            Авто RR
          </button>
        </div>

        <p className="text-xs" style={{ color: PALETTE.inkMuted }}>
          Активна физическая модель: {material.name} (Hunt–Crossley + Mindlin–Reissner + Waveguide + Helmholtz + DIN 45692)
        </p>
      </div>

      <OscilloscopeCanvas
        waveform={synthesized.mono}
        windowMs={synthesized.windowMs}
        noteMarkersMs={synthesized.noteMarkersMs}
        fdtdBake={fdtdBake}
      />

      <BarkSpectrumCanvas
        barkBands={synthesized.metrics.barkBands}
        sharpnessAcum={synthesized.metrics.sharpnessAcum}
      />

      <MetricsGrid
        metrics={synthesized.metrics}
        restitution={synthesized.effectiveRestitution}
        contactTimeMs={synthesized.effectiveContactTimeMs}
        erbMaskingRisk={synthesized.erbMaskingRisk}
        minSeparationErb={synthesized.minSeparationErb}
        onSoftenSharpness={onSoftenSharpness}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {EARCON_MOTIFS.map((motif) => {
          const isActive = motif.id === activeMotifId;
          return (
            <button
              key={motif.id}
              type="button"
              onClick={() => onTriggerMotif(motif.id)}
              className="px-4 py-3 text-left border transition-colors flex flex-col gap-0.5 cursor-pointer"
              style={{
                backgroundColor: PALETTE.surface,
                borderColor: isActive ? PALETTE.borderActive : PALETTE.borderHairline,
                boxShadow: isActive ? `0 0 0 1px ${PALETTE.borderActive}` : 'none',
                borderRadius: RADII.innerCardPx,
                minHeight: SPACING.touchTargetMinPx,
              }}
            >
              <span className="text-sm font-semibold" style={{ color: PALETTE.inkPrimary }}>
                {motif.label}
              </span>
              <span className="text-xs" style={{ color: PALETTE.inkMuted }}>
                {motif.subtitle}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onDownloadWav}
          className="px-4 py-3 text-left border transition-colors flex flex-col justify-center gap-0.5 cursor-pointer"
          style={{
            backgroundColor: PALETTE.surfaceActive,
            borderColor: PALETTE.surfaceActive,
            color: PALETTE.inkOnDark,
            borderRadius: RADII.innerCardPx,
            minHeight: SPACING.touchTargetMinPx,
          }}
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap">
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Скачать WAV</span>
          </span>
          <span
            className="text-xs font-mono tabular-nums"
            style={{ color: PALETTE.inkOnDarkMuted }}
          >
            {params.bitDepth}-bit · {(params.sampleRate / 1000).toFixed(1)} кГц
          </span>
        </button>

        <button
          type="button"
          onClick={onDownloadAhap}
          className="px-4 py-3 text-left border transition-colors flex flex-col justify-center gap-0.5 cursor-pointer"
          style={{
            backgroundColor: PALETTE.surfaceSubtle,
            borderColor: PALETTE.borderActive,
            color: PALETTE.inkPrimary,
            borderRadius: RADII.innerCardPx,
            minHeight: SPACING.touchTargetMinPx,
          }}
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Скачать AHAP</span>
          </span>
          <span className="text-xs" style={{ color: PALETTE.inkMuted }}>
            Apple CoreHaptics
          </span>
        </button>
      </div>

      <p className="text-xs pt-1" style={{ color: PALETTE.inkMuted }}>
        Профиль: <strong style={{ color: PALETTE.inkPrimary }}>{material.name}</strong> —{' '}
        {material.description}
      </p>
    </section>
  );
}
