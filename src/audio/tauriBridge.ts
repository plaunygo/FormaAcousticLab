import { type MaterialPreset } from '../tokens/materials';
import { type MotifId } from '../tokens/motifs';
import { type FdtdBakeResult, bakeMindlinReissnerPlate } from '../math/mindlinFdtd';
import { type SynthParams, type SynthesizedMotif, synthesizeMotif } from '../math/earconSynth';

interface TauriGlobal {
  invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  core?: {
    invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { __TAURI_INTERNALS__?: TauriGlobal; __TAURI__?: TauriGlobal };
  return Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__);
}

async function invokeTauri<T>(cmd: string, args: Record<string, unknown>): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI_INTERNALS__?: TauriGlobal; __TAURI__?: TauriGlobal };
  const invoker = w.__TAURI_INTERNALS__?.invoke ?? w.__TAURI__?.core?.invoke;
  if (!invoker) return null;
  return invoker<T>(cmd, args);
}

export async function runFdtdBake(
  material: MaterialPreset,
  params: SynthParams,
): Promise<FdtdBakeResult> {
  if (isTauriRuntime()) {
    try {
      const nativeResult = await invokeTauri<FdtdBakeResult>('bake_fdtd_material', {
        sampleRate: params.sampleRate,
        baseFreqHz: material.baseFreqHz,
        plateScale: params.plateScale,
        warmth: params.warmth,
        damping: params.damping,
      });
      if (nativeResult) return nativeResult;
    } catch {
      // Fallback to TypeScript Mindlin-Reissner solver if native command unavailable
    }
  }
  return bakeMindlinReissnerPlate(
    params.sampleRate,
    material.baseFreqHz,
    params.plateScale,
    params.warmth,
    params.damping,
    140,
  );
}

export async function playMotifNativeOrWeb(
  material: MaterialPreset,
  motifId: MotifId,
  params: SynthParams,
  fdtdBake: FdtdBakeResult | null,
  variationSeed: number,
  playWebFn: (synth: SynthesizedMotif) => void,
): Promise<SynthesizedMotif> {
  const localSynth = synthesizeMotif(material, motifId, params, fdtdBake, variationSeed);

  if (isTauriRuntime()) {
    try {
      await invokeTauri('play_synthesized_motif', {
        material: {
          id: material.id,
          baseFreqHz: material.baseFreqHz,
          decayMs: material.decayMs,
          restitution: material.restitution,
          contactTimeMs: material.contactTimeMs,
          minnaertMix: material.minnaertMix,
          modalRatios: [...material.modalRatios],
          modalAmplitudes: [...material.modalAmplitudes],
        },
        motifId,
        params,
        fdtdBake,
      });
      return localSynth;
    } catch {
      // Fallback to Web Audio playback
    }
  }

  playWebFn(localSynth);
  return localSynth;
}
