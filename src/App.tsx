import { useMemo, useState } from 'react';
import {
  DEFAULT_SYNTH_PARAMS,
  MATERIAL_PRESETS,
  type MaterialPreset,
} from './tokens/materials';
import { type MotifId } from './tokens/motifs';
import { PALETTE } from './tokens/palette';
import { SPACING } from './tokens/layout';
import { synthesizeMotif, type SynthParams } from './math/earconSynth';
import { encodeWavBinary, generateAhapJson } from './math/exportEncoders';
import { type FdtdBakeResult } from './math/mindlinFdtd';
import { playMotifNativeOrWeb, runFdtdBake } from './audio/tauriBridge';
import {
  playStereoBufferInBrowser,
  triggerDownloadBytes,
  triggerDownloadText,
} from './audio/webAudioPlayer';
import { TopBar, type StudioTab } from './components/TopBar';
import { MaterialSidebar } from './components/MaterialSidebar';
import { MotifConsole } from './components/MotifConsole';
import { ExportStudio } from './components/ExportStudio';
import { ScienceArchive } from './components/ScienceArchive';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(MATERIAL_PRESETS[0].id);
  const [activeMotifId, setActiveMotifId] = useState<MotifId>('confirm');
  const [params, setParams] = useState<SynthParams>({ ...DEFAULT_SYNTH_PARAMS });
  const [fdtdBake, setFdtdBake] = useState<FdtdBakeResult | null>(null);
  const [isBaking, setIsBaking] = useState(false);
  const [variationSeed, setVariationSeed] = useState(0);
  const [autoRoundRobin, setAutoRoundRobin] = useState(false);

  const selectedMaterial: MaterialPreset = useMemo(
    () => MATERIAL_PRESETS.find((m) => m.id === selectedMaterialId) ?? MATERIAL_PRESETS[0],
    [selectedMaterialId],
  );

  const synthesized = useMemo(
    () => synthesizeMotif(selectedMaterial, activeMotifId, params, fdtdBake, variationSeed),
    [selectedMaterial, activeMotifId, params, fdtdBake, variationSeed],
  );

  const handleSelectMaterial = (id: string) => {
    const nextMaterial = MATERIAL_PRESETS.find((m) => m.id === id) ?? MATERIAL_PRESETS[0];
    setSelectedMaterialId(id);
    setFdtdBake(null);
    const nextParams: SynthParams = {
      ...params,
      restitution: nextMaterial.restitution,
      warmth: nextMaterial.thermoelasticFactor,
    };
    setParams(nextParams);

    void playMotifNativeOrWeb(
      nextMaterial,
      activeMotifId,
      nextParams,
      null,
      variationSeed,
      (buf) => playStereoBufferInBrowser(buf, nextParams.hapticSyncEnabled ? nextParams.hapticOffsetMs : 0),
    );
  };

  const handleTriggerMotif = (motifId: MotifId) => {
    const nextSeed = autoRoundRobin ? (variationSeed + 1) % 4 : variationSeed;
    if (autoRoundRobin) {
      setVariationSeed(nextSeed);
    }
    setActiveMotifId(motifId);
    void playMotifNativeOrWeb(
      selectedMaterial,
      motifId,
      params,
      fdtdBake,
      nextSeed,
      (buf) => playStereoBufferInBrowser(buf, params.hapticSyncEnabled ? params.hapticOffsetMs : 0),
    );
  };

  const handleSelectVariation = (seed: number, autoRr: boolean) => {
    setVariationSeed(seed);
    setAutoRoundRobin(autoRr);
    void playMotifNativeOrWeb(
      selectedMaterial,
      activeMotifId,
      params,
      fdtdBake,
      seed,
      (buf) => playStereoBufferInBrowser(buf, params.hapticSyncEnabled ? params.hapticOffsetMs : 0),
    );
  };

  const handleBakeFdtd = async () => {
    setIsBaking(true);
    const baked = await runFdtdBake(selectedMaterial, params);
    setFdtdBake(baked);
    setIsBaking(false);
    void playMotifNativeOrWeb(
      selectedMaterial,
      activeMotifId,
      params,
      baked,
      variationSeed,
      (buf) => playStereoBufferInBrowser(buf, params.hapticSyncEnabled ? params.hapticOffsetMs : 0),
    );
  };

  const handleDownloadWav = () => {
    const clean = synthesizeMotif(
      selectedMaterial,
      activeMotifId,
      { ...params, speakerTarget: 'studio' },
      fdtdBake,
      variationSeed,
    );
    const wavBytes = encodeWavBinary(
      clean.left,
      clean.right,
      clean.sampleRate,
      params.bitDepth,
    );
    triggerDownloadBytes(
      wavBytes,
      `${selectedMaterial.id}_${activeMotifId}.wav`,
      'audio/wav',
    );
  };

  const handleDownloadAhap = () => {
    const ahap = generateAhapJson(selectedMaterial, activeMotifId, params);
    triggerDownloadText(
      ahap,
      `${selectedMaterial.id}_${activeMotifId}.ahap`,
      'application/json;charset=utf-8',
    );
  };

  const handleSoftenSharpness = () => {
    setParams((prev) => ({
      ...prev,
      iso226Enabled: true,
      warmth: Math.min(1.0, Math.max(0.85, prev.warmth + 0.16)),
      damping: Math.min(1.0, Math.max(0.75, prev.damping + 0.1)),
    }));
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: PALETTE.canvas }}>
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickExportPack={() => setActiveTab('export')}
      />

      <main
        className="flex-1 w-full mx-auto px-6 py-6"
        style={{ maxWidth: SPACING.containerMaxWidthPx }}
      >
        {activeTab === 'studio' && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            <MaterialSidebar
              selectedMaterialId={selectedMaterialId}
              onSelectMaterial={handleSelectMaterial}
              params={params}
              onChangeParams={setParams}
              fdtdBake={fdtdBake}
              isBaking={isBaking}
              onBakeFdtd={handleBakeFdtd}
            />
            <MotifConsole
              material={selectedMaterial}
              activeMotifId={activeMotifId}
              synthesized={synthesized}
              params={params}
              fdtdBake={fdtdBake}
              variationSeed={variationSeed}
              autoRoundRobin={autoRoundRobin}
              onChangeParams={setParams}
              onSelectVariation={handleSelectVariation}
              onTriggerMotif={handleTriggerMotif}
              onDownloadWav={handleDownloadWav}
              onDownloadAhap={handleDownloadAhap}
              onSoftenSharpness={handleSoftenSharpness}
            />
          </div>
        )}

        {activeTab === 'export' && (
          <ExportStudio
            material={selectedMaterial}
            params={params}
            fdtdBake={fdtdBake}
            onChangeParams={setParams}
          />
        )}

        {activeTab === 'science' && <ScienceArchive />}
      </main>
    </div>
  );
}
