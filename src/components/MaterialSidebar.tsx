import { useState } from 'react';
import {
  MATERIAL_CATEGORIES,
  MATERIAL_PRESETS,
  type MaterialCategory,
  type MaterialPreset,
} from '../tokens/materials';
import { PALETTE } from '../tokens/palette';
import { RADII, SPACING, TYPOGRAPHY } from '../tokens/layout';
import { type SynthParams } from '../math/earconSynth';
import { type FdtdBakeResult } from '../math/mindlinFdtd';

interface MaterialSidebarProps {
  selectedMaterialId: string;
  onSelectMaterial: (id: string) => void;
  params: SynthParams;
  onChangeParams: (next: SynthParams) => void;
  fdtdBake: FdtdBakeResult | null;
  isBaking: boolean;
  onBakeFdtd: () => void;
}

export function MaterialSidebar({
  selectedMaterialId,
  onSelectMaterial,
  params,
  onChangeParams,
  fdtdBake,
  isBaking,
  onBakeFdtd,
}: MaterialSidebarProps) {
  const activePreset =
    MATERIAL_PRESETS.find((m) => m.id === selectedMaterialId) ?? MATERIAL_PRESETS[0];
  const [activeCategory, setActiveCategory] = useState<MaterialCategory>(
    activePreset.category,
  );

  const visiblePresets = MATERIAL_PRESETS.filter((m) => m.category === activeCategory);

  const renderMaterialList = (items: MaterialPreset[]) => (
    <div className="flex flex-col gap-1.5">
      {items.map((mat) => {
        const active = mat.id === selectedMaterialId;
        return (
          <button
            key={mat.id}
            type="button"
            onClick={() => onSelectMaterial(mat.id)}
            className="w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left border transition-colors cursor-pointer"
            style={{
              backgroundColor: active ? PALETTE.surfaceActive : PALETTE.surface,
              borderColor: active ? PALETTE.surfaceActive : PALETTE.borderHairline,
              color: active ? PALETTE.inkOnDark : PALETTE.inkPrimary,
              borderRadius: RADII.innerCardPx,
              minHeight: SPACING.touchTargetMinPx,
            }}
          >
            <span className="text-sm font-medium truncate">{mat.name}</span>
            <span
              className="text-xs font-mono tabular-nums whitespace-nowrap shrink-0"
              style={{
                color: active ? PALETTE.inkOnDarkMuted : PALETTE.inkMuted,
              }}
            >
              {mat.baseFreqHz} Гц · {mat.decayMs} мс
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <aside
      className="w-full lg:w-[348px] shrink-0 flex flex-col gap-3.5 border p-4"
      style={{
        backgroundColor: PALETTE.surface,
        borderColor: PALETTE.borderHairline,
        borderRadius: RADII.outerPanelPx,
      }}
    >
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            className="text-xs font-semibold tracking-wide"
            style={{ color: PALETTE.inkMuted, fontFamily: TYPOGRAPHY.fontDisplay }}
          >
            Материалы и физика ({MATERIAL_PRESETS.length})
          </h2>
          <span className="text-xs font-mono tabular-nums" style={{ color: PALETTE.inkMuted }}>
            {visiblePresets.length} прес.
          </span>
        </div>

        <div
          className="grid grid-cols-2 gap-1 p-1"
          style={{ backgroundColor: PALETTE.surfaceSubtle, borderRadius: RADII.buttonPx }}
        >
          {MATERIAL_CATEGORIES.map((cat) => {
            const isSelected = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className="px-2 py-1.5 text-xs font-medium truncate transition-colors cursor-pointer"
                style={{
                  backgroundColor: isSelected ? PALETTE.surface : 'transparent',
                  color: isSelected ? PALETTE.inkPrimary : PALETTE.inkSecondary,
                  borderRadius: RADII.buttonPx - 2,
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {renderMaterialList(visiblePresets)}
      </section>

      <div className="h-px w-full" style={{ backgroundColor: PALETTE.borderHairline }} />

      <section className="flex flex-col gap-3">
        <h2
          className="text-xs font-semibold tracking-wide"
          style={{ color: PALETTE.inkMuted, fontFamily: TYPOGRAPHY.fontDisplay }}
        >
          Физика контакта и пластины
        </h2>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="slider-warmth" style={{ color: PALETTE.inkSecondary }}>
              Термоупругий спад (TED f²)
            </label>
            <span className="font-mono tabular-nums" style={{ color: PALETTE.inkPrimary }}>
              {Math.round(params.warmth * 100)}%
            </span>
          </div>
          <input
            id="slider-warmth"
            type="range"
            min={0.1}
            max={1.0}
            step={0.01}
            value={params.warmth}
            onChange={(e) => onChangeParams({ ...params, warmth: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="slider-restitution" style={{ color: PALETTE.inkSecondary }}>
              Упругость Hunt–Crossley (e)
            </label>
            <span className="font-mono tabular-nums" style={{ color: PALETTE.inkPrimary }}>
              {params.restitution.toFixed(2)}
            </span>
          </div>
          <input
            id="slider-restitution"
            type="range"
            min={0.12}
            max={0.78}
            step={0.01}
            value={params.restitution}
            onChange={(e) => onChangeParams({ ...params, restitution: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="slider-scale" style={{ color: PALETTE.inkSecondary }}>
              Масштаб пластины
            </label>
            <span className="font-mono tabular-nums" style={{ color: PALETTE.inkPrimary }}>
              {params.plateScale.toFixed(2)}×
            </span>
          </div>
          <input
            id="slider-scale"
            type="range"
            min={0.65}
            max={1.45}
            step={0.01}
            value={params.plateScale}
            onChange={(e) => onChangeParams({ ...params, plateScale: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="slider-damping" style={{ color: PALETTE.inkSecondary }}>
              Вязкое демпфирование
            </label>
            <span className="font-mono tabular-nums" style={{ color: PALETTE.inkPrimary }}>
              {Math.round(params.damping * 100)}%
            </span>
          </div>
          <input
            id="slider-damping"
            type="range"
            min={0.15}
            max={1.0}
            step={0.01}
            value={params.damping}
            onChange={(e) => onChangeParams({ ...params, damping: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </div>
      </section>

      <div className="h-px w-full" style={{ backgroundColor: PALETTE.borderHairline }} />

      <section className="flex flex-col gap-2.5">
        <h2
          className="text-xs font-semibold tracking-wide"
          style={{ color: PALETTE.inkMuted, fontFamily: TYPOGRAPHY.fontDisplay }}
        >
          Тракт macOS и FDTD-солвер
        </h2>

        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1">
          <span style={{ color: PALETTE.inkSecondary }}>Лимитер CoreAudio (0 dBFS)</span>
          <input
            type="checkbox"
            checked={params.coreAudioLimiter}
            onChange={(e) =>
              onChangeParams({ ...params, coreAudioLimiter: e.target.checked })
            }
            className="h-4 w-4 accent-sky-600"
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1">
          <span style={{ color: PALETTE.inkSecondary }}>
            Force Touch отклик (+{params.hapticOffsetMs} мс)
          </span>
          <input
            type="checkbox"
            checked={params.hapticSyncEnabled}
            onChange={(e) =>
              onChangeParams({ ...params, hapticSyncEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-sky-600"
          />
        </label>

        <button
          type="button"
          onClick={onBakeFdtd}
          disabled={isBaking}
          className="w-full px-4 py-2.5 text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: fdtdBake ? PALETTE.accentSoft : PALETTE.surfaceSubtle,
            borderColor: fdtdBake ? PALETTE.borderActive : PALETTE.borderHairline,
            color: PALETTE.inkPrimary,
            borderRadius: RADII.buttonPx,
            minHeight: SPACING.touchTargetMinPx,
          }}
        >
          {isBaking
            ? 'Запекание FDTD сетки...'
            : fdtdBake
              ? `FDTD запечён (${fdtdBake.gridSize}×${fdtdBake.gridSize} · ${fdtdBake.elapsedComputeMs} мс)`
              : 'Запечь FDTD (Mindlin–Reissner)'}
        </button>
      </section>
    </aside>
  );
}
