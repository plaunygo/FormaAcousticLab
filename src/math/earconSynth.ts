import { EARCON_MOTIFS, type EarconMotif, type MotifId } from '../tokens/motifs';
import { type MaterialPreset } from '../tokens/materials';
import { solveHuntCrossleyPulse } from './huntCrossley';
import { synthesizeMinnaertMeniscus } from './minnaert';
import { computeModeDecayRate } from './thermoelastic';
import { computeIso226Gain } from './iso226';
import { applyBinauralPan, applyCoreAudioSoftLimiter } from './binaural';
import { analyzePsychoacoustics, type PsychoacousticMetrics } from './din45692';
import { checkOvertoneMasking } from './erb';
import { type FdtdBakeResult } from './mindlinFdtd';
import { synthesizeWaveguideString } from './waveguideString';
import { synthesizeHelmholtzCavity } from './helmholtzCavity';
import { synthesizeStickSlipFriction } from './stickSlipFriction';
import { synthesizeBesselDoublet } from './besselDoublet';

import { type SpeakerTargetId } from '../tokens/speaker';
import { computePlateStrike } from './plateStrike';
import { applySpeakerProfile } from './speakerProfile';

export interface SynthParams {
  warmth: number;
  restitution: number;
  plateScale: number;
  damping: number;
  humanizePercent: number;
  volume: number;
  iso226Enabled: boolean;
  coreAudioLimiter: boolean;
  hapticSyncEnabled: boolean;
  hapticOffsetMs: number;
  sampleRate: 44100 | 48000 | 96000;
  bitDepth: 16 | 24;
  strikeX?: number;
  strikeY?: number;
  speakerTarget?: SpeakerTargetId;
}

export interface SynthesizedMotif {
  left: Float64Array;
  right: Float64Array;
  mono: Float64Array;
  sampleRate: number;
  windowMs: number;
  noteMarkersMs: number[];
  metrics: PsychoacousticMetrics;
  erbMaskingRisk: boolean;
  minSeparationErb: number;
  effectiveRestitution: number;
  effectiveContactTimeMs: number;
}

function deterministicJitter(seed: number, percent: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = x - Math.floor(x);
  return 1.0 + (frac * 2.0 - 1.0) * (percent / 100.0);
}

/**
 * Full multi-physics synthesizer:
 * Combines Hunt-Crossley contact excitation + Chaigne thermoelastic modal bank
 * + Minnaert meniscus chirp + Karplus-Strong waveguide + Helmholtz cavity
 * + Stribeck stick-slip friction + Bessel plate doublets + Mindlin-Reissner FDTD.
 */
export function synthesizeMotif(
  material: MaterialPreset,
  motifId: MotifId,
  params: SynthParams,
  fdtdBake: FdtdBakeResult | null = null,
  variationSeed: number = 0,
): SynthesizedMotif {
  const motif: EarconMotif =
    EARCON_MOTIFS.find((m) => m.id === motifId) ?? EARCON_MOTIFS[0];
  const sr = params.sampleRate;
  const totalSamples = Math.max(256, Math.round((motif.windowMs * sr) / 1000));

  const left = new Float64Array(totalSamples);
  const right = new Float64Array(totalSamples);
  const mono = new Float64Array(totalSamples);

  const effectiveRestitution = Math.min(
    0.9,
    Math.max(0.08, params.restitution),
  );
  const effectiveContactTimeMs =
    material.contactTimeMs * (0.65 + (1.0 - effectiveRestitution) * 0.65);

  const noteMarkersMs: number[] = [];
  const basePitchFactor = 1.0 / Math.max(0.55, Math.min(1.65, params.plateScale));
  const strike = computePlateStrike(params.strikeX ?? 0.5, params.strikeY ?? 0.5);
  const modeFreqsForErb: number[] = [];

  motif.steps.forEach((step, stepIndex) => {
    noteMarkersMs.push(step.offsetMs);
    const startSample = Math.round((step.offsetMs * sr) / 1000);
    const jitter =
      variationSeed === 0
        ? 1.0
        : deterministicJitter(variationSeed * 17 + stepIndex, params.humanizePercent);

    const stepBaseFreq = material.baseFreqHz * basePitchFactor * step.pitchRatio * jitter;
    const stepDecayMs = material.decayMs * step.durationScale;
    const noteLengthSamples = Math.max(
      64,
      Math.round(((stepDecayMs * 2.1 + 24) * sr) / 1000),
    );

    const { excitation } = solveHuntCrossleyPulse(
      sr,
      effectiveRestitution,
      effectiveContactTimeMs * jitter,
      step.velocity,
    );
    const meniscus = synthesizeMinnaertMeniscus(
      sr,
      stepBaseFreq,
      stepDecayMs * 0.65,
      material.minnaertMix * (0.5 + params.warmth * 0.5),
    );
    const waveguide = synthesizeWaveguideString(
      sr,
      stepBaseFreq,
      stepDecayMs * 1.4,
      params.damping,
      excitation,
      material.waveguideMix,
    );
    const helmholtz = synthesizeHelmholtzCavity(
      sr,
      stepBaseFreq * 0.88,
      stepDecayMs * 0.9,
      material.helmholtzMix * strike.fundamentalGain,
    );
    const stickSlip = synthesizeStickSlipFriction(
      sr,
      stepBaseFreq,
      stepDecayMs * 0.55,
      material.stickSlipMix,
    );
    const doublet = synthesizeBesselDoublet(
      sr,
      stepBaseFreq,
      stepDecayMs * 1.35,
      2.2,
      material.doubletMix * strike.doubletGain,
    );

    const noteMono = new Float64Array(noteLengthSamples);
    const modeCount = material.modalRatios.length;

    for (let m = 0; m < modeCount; m++) {
      const modeFreq = stepBaseFreq * material.modalRatios[m];
      if (modeFreq >= sr * 0.45) continue;
      if (stepIndex === 0) modeFreqsForErb.push(modeFreq);

      const isoGain = computeIso226Gain(modeFreq, params.iso226Enabled);
      const decayRate = computeModeDecayRate(
        modeFreq,
        stepDecayMs,
        params.warmth,
        params.damping,
      );
      const strikeWeight = m === 0 ? strike.fundamentalGain : strike.overtoneGain;
      const modeAmp = material.modalAmplitudes[m] * isoGain * step.velocity * strikeWeight;
      const omega = (2.0 * Math.PI * modeFreq) / sr;

      const r = Math.exp(-decayRate / sr);
      const a1 = -2.0 * r * Math.cos(omega);
      const a2 = r * r;
      let y1 = 0.0;
      let y2 = 0.0;

      for (let i = 0; i < noteLengthSamples; i++) {
        const exc = i < excitation.length ? excitation[i] * 0.14 : 0.0;
        const y0 = exc - a1 * y1 - a2 * y2;
        y2 = y1;
        y1 = y0;
        noteMono[i] += y0 * modeAmp;
      }
    }

    for (let i = 0; i < noteLengthSamples; i++) {
      if (i < meniscus.length) noteMono[i] += meniscus[i] * step.velocity * 0.55;
      if (i < waveguide.length) noteMono[i] += waveguide[i] * step.velocity;
      if (i < helmholtz.length) noteMono[i] += helmholtz[i] * step.velocity;
      if (i < stickSlip.length) noteMono[i] += stickSlip[i] * step.velocity;
      if (i < doublet.length) noteMono[i] += doublet[i] * step.velocity;
      if (fdtdBake && i < fdtdBake.impulseLeft.length) {
        const fdtdAvg = 0.5 * (fdtdBake.impulseLeft[i] + fdtdBake.impulseRight[i]);
        noteMono[i] = noteMono[i] * 0.72 + fdtdAvg * step.velocity * 0.28;
      }
    }

    const combinedPan = Math.max(-0.95, Math.min(0.95, step.pan + strike.panOffset));
    const stereo = applyBinauralPan(noteMono, sr, combinedPan);
    for (let i = 0; i < noteLengthSamples; i++) {
      const dst = startSample + i;
      if (dst >= totalSamples) break;
      const lVal = stereo.left[i] * params.volume;
      const rVal = stereo.right[i] * params.volume;
      left[dst] += lVal;
      right[dst] += rVal;
      mono[dst] += 0.5 * (lVal + rVal);
    }
  });

  // 1st-order DC-blocking high-pass (~28 Hz) so contact onset stays zero-centered
  const dcR = 1.0 - (2.0 * Math.PI * 28.0) / sr;
  let prevInL = 0.0;
  let prevOutL = 0.0;
  let prevInR = 0.0;
  let prevOutR = 0.0;
  for (let i = 0; i < totalSamples; i++) {
    const curL = left[i];
    const curR = right[i];
    prevOutL = curL - prevInL + dcR * prevOutL;
    prevOutR = curR - prevInR + dcR * prevOutR;
    prevInL = curL;
    prevInR = curR;
    left[i] = prevOutL;
    right[i] = prevOutR;
  }

  let peak = 1e-6;
  for (let i = 0; i < totalSamples; i++) {
    const absMax = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (absMax > peak) peak = absMax;
  }
  const targetPeak = Math.min(0.92, Math.max(0.15, params.volume * 1.15));
  if (peak > 1e-5) {
    const scale = targetPeak / peak;
    for (let i = 0; i < totalSamples; i++) {
      left[i] *= scale;
      right[i] *= scale;
      mono[i] *= scale;
    }
  }

  applyCoreAudioSoftLimiter(left, right, params.coreAudioLimiter);
  if (params.speakerTarget && params.speakerTarget !== 'studio') {
    applySpeakerProfile(left, right, sr, params.speakerTarget);
  }
  for (let i = 0; i < totalSamples; i++) {
    mono[i] = 0.5 * (left[i] + right[i]);
  }

  const metrics = analyzePsychoacoustics(mono, sr, effectiveRestitution);
  const erbCheck = checkOvertoneMasking(modeFreqsForErb);

  return {
    left,
    right,
    mono,
    sampleRate: sr,
    windowMs: motif.windowMs,
    noteMarkersMs,
    metrics,
    erbMaskingRisk: erbCheck.hasMaskingRisk,
    minSeparationErb: Number(erbCheck.minSeparationErb.toFixed(2)),
    effectiveRestitution: Number(effectiveRestitution.toFixed(2)),
    effectiveContactTimeMs: Number(effectiveContactTimeMs.toFixed(1)),
  };
}
