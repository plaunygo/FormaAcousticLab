import { useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import { EARCON_MOTIFS } from '../tokens/motifs';
import { type MaterialPreset } from '../tokens/materials';
import { PALETTE } from '../tokens/palette';
import { RADII, SPACING, TYPOGRAPHY } from '../tokens/layout';
import { type SynthParams, synthesizeMotif } from '../math/earconSynth';
import { type FdtdBakeResult } from '../math/mindlinFdtd';
import {
  type CodegenTarget,
  encodeCafBinary,
  encodeWavBinary,
  generateIntegrationCode,
} from '../math/exportEncoders';
import { triggerDownloadBytes, triggerDownloadText } from '../audio/webAudioPlayer';

interface ExportStudioProps {
  material: MaterialPreset;
  params: SynthParams;
  fdtdBake: FdtdBakeResult | null;
  onChangeParams: (next: SynthParams) => void;
}

export function ExportStudio({
  material,
  params,
  fdtdBake,
  onChangeParams,
}: ExportStudioProps) {
  const [formatExt, setFormatExt] = useState<'wav' | 'caf'>('wav');
  const [codeTarget, setCodeTarget] = useState<CodegenTarget>('swift');
  const [humanizeVariations, setHumanizeVariations] = useState<number>(1);
  const [copied, setCopied] = useState(false);

  const generatedCode = generateIntegrationCode(codeTarget, material, params, formatExt, 'confirm');

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleDownloadSingleMotif = (motifId: (typeof EARCON_MOTIFS)[number]['id']) => {
    const cleanParams: SynthParams = { ...params, speakerTarget: 'studio' };
    for (let v = 0; v < humanizeVariations; v++) {
      const synth = synthesizeMotif(material, motifId, cleanParams, fdtdBake, v);
      const bytes =
        formatExt === 'wav'
          ? encodeWavBinary(synth.left, synth.right, synth.sampleRate, cleanParams.bitDepth)
          : encodeCafBinary(synth.left, synth.right, synth.sampleRate, cleanParams.bitDepth);
      const suffix = humanizeVariations > 1 ? `_v${v + 1}` : '';
      triggerDownloadBytes(
        bytes,
        `${material.id}_${motifId}${suffix}.${formatExt}`,
        formatExt === 'wav' ? 'audio/wav' : 'audio/x-caf',
      );
    }
  };

  const handleDownloadCodeFile = () => {
    const filenames: Record<CodegenTarget, string> = {
      swift: 'FormaSounds.swift',
      kotlin: 'FormaSounds.kt',
      typescript: 'formaSounds.ts',
      json: 'SoundManifest.json',
      ahap: 'forma_haptic.ahap',
    };
    triggerDownloadText(generatedCode, filenames[codeTarget], 'text/plain;charset=utf-8');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section
        className="lg:col-span-5 border p-5 flex flex-col gap-5"
        style={{
          backgroundColor: PALETTE.surface,
          borderColor: PALETTE.borderHairline,
          borderRadius: RADII.outerPanelPx,
        }}
      >
        <div className="flex flex-col gap-1">
          <h2
            className="text-base font-semibold"
            style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
          >
            Параметры пакета WAV / CAF
          </h2>
          <p className="text-xs" style={{ color: PALETTE.inkMuted }}>
            Профиль: {material.name} · Прямой бинарный экспорт без внешних зависимостей
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium" style={{ color: PALETTE.inkSecondary }}>
            Контейнер аудио
          </span>
          <div
            className="grid grid-cols-2 gap-1 p-1"
            style={{ backgroundColor: PALETTE.surfaceSubtle, borderRadius: RADII.buttonPx }}
          >
            {(['wav', 'caf'] as const).map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => setFormatExt(ext)}
                className="py-2 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: formatExt === ext ? PALETTE.surface : 'transparent',
                  color: formatExt === ext ? PALETTE.inkPrimary : PALETTE.inkSecondary,
                  borderRadius: RADII.buttonPx - 2,
                }}
              >
                {ext === 'wav' ? 'RIFF WAV (Кроссплатф.)' : 'Apple CAF (macOS / iOS)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium" style={{ color: PALETTE.inkSecondary }}>
              Частота дискретизации
            </span>
            <select
              aria-label="Частота дискретизации"
              value={params.sampleRate}
              onChange={(e) =>
                onChangeParams({
                  ...params,
                  sampleRate: Number(e.target.value) as 44100 | 48000 | 96000,
                })
              }
              className="border px-3 py-2 text-xs font-mono tabular-nums"
              style={{
                backgroundColor: PALETTE.surface,
                borderColor: PALETTE.borderHairline,
                borderRadius: RADII.buttonPx,
                minHeight: SPACING.touchTargetMinPx,
              }}
            >
              <option value={44100}>44 100 Гц</option>
              <option value={48000}>48 000 Гц</option>
              <option value={96000}>96 000 Гц</option>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium" style={{ color: PALETTE.inkSecondary }}>
              Разрядность PCM
            </span>
            <select
              aria-label="Разрядность PCM"
              value={params.bitDepth}
              onChange={(e) =>
                onChangeParams({
                  ...params,
                  bitDepth: Number(e.target.value) as 16 | 24,
                })
              }
              className="border px-3 py-2 text-xs font-mono tabular-nums"
              style={{
                backgroundColor: PALETTE.surface,
                borderColor: PALETTE.borderHairline,
                borderRadius: RADII.buttonPx,
                minHeight: SPACING.touchTargetMinPx,
              }}
            >
              <option value={16}>16-bit Integer</option>
              <option value={24}>24-bit Mastering</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="humanize-count" style={{ color: PALETTE.inkSecondary }}>
              Вариации Humanize на мотив (±{params.humanizePercent}%)
            </label>
            <span className="font-mono tabular-nums" style={{ color: PALETTE.inkPrimary }}>
              {humanizeVariations} шт.
            </span>
          </div>
          <input
            id="humanize-count"
            type="range"
            min={1}
            max={4}
            step={1}
            value={humanizeVariations}
            onChange={(e) => setHumanizeVariations(Number(e.target.value))}
            className="lab-slider w-full"
          />
        </div>

        <div className="h-px w-full" style={{ backgroundColor: PALETTE.borderHairline }} />

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium" style={{ color: PALETTE.inkSecondary }}>
            Отдельные мотивы семейства ({formatExt.toUpperCase()})
          </span>
          <div className="grid grid-cols-2 gap-2">
            {EARCON_MOTIFS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleDownloadSingleMotif(m.id)}
                className="flex items-center justify-between px-3 py-2 text-xs border transition-colors cursor-pointer"
                style={{
                  backgroundColor: PALETTE.surfaceSubtle,
                  borderColor: PALETTE.borderHairline,
                  color: PALETTE.inkPrimary,
                  borderRadius: RADII.buttonPx,
                  minHeight: SPACING.touchTargetMinPx,
                }}
              >
                <span className="font-medium truncate">{m.label}</span>
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section
        className="lg:col-span-7 border p-5 flex flex-col gap-4"
        style={{
          backgroundColor: PALETTE.surface,
          borderColor: PALETTE.borderHairline,
          borderRadius: RADII.outerPanelPx,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2
              className="text-base font-semibold"
              style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
            >
              Код-обёртка и JSON-спецификация
            </h2>
            <p className="text-xs" style={{ color: PALETTE.inkMuted }}>
              Готовая интеграция с синхронизацией Force Touch / LRA (+{params.hapticOffsetMs} мс)
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1"
            style={{ backgroundColor: PALETTE.surfaceSubtle, borderRadius: RADII.buttonPx }}
          >
            {(['swift', 'kotlin', 'typescript', 'json', 'ahap'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setCodeTarget(lang)}
                className="px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer"
                style={{
                  backgroundColor: codeTarget === lang ? PALETTE.surface : 'transparent',
                  color: codeTarget === lang ? PALETTE.inkPrimary : PALETTE.inkSecondary,
                  borderRadius: RADII.buttonPx - 2,
                }}
              >
                {lang === 'typescript' ? 'TS' : lang === 'json' ? 'JSON' : lang === 'ahap' ? 'AHAP' : lang}
              </button>
            ))}
          </div>
        </div>

        <pre
          className="w-full overflow-x-auto p-4 text-xs font-mono leading-relaxed border"
          style={{
            backgroundColor: PALETTE.oscilloscopeBg,
            color: PALETTE.inkOnDark,
            borderColor: PALETTE.oscilloscopeGrid,
            borderRadius: RADII.innerCardPx,
            fontFamily: TYPOGRAPHY.fontMono,
          }}
        >
          <code>{generatedCode}</code>
        </pre>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border transition-colors cursor-pointer"
            style={{
              backgroundColor: PALETTE.surface,
              borderColor: PALETTE.borderHairline,
              color: PALETTE.inkPrimary,
              borderRadius: RADII.buttonPx,
              minHeight: SPACING.touchTargetMinPx,
            }}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Скопировано' : 'Копировать код'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCodeFile}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: PALETTE.surfaceActive,
              color: PALETTE.inkOnDark,
              borderRadius: RADII.buttonPx,
              minHeight: SPACING.touchTargetMinPx,
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Скачать файл кода</span>
          </button>
        </div>
      </section>
    </div>
  );
}
