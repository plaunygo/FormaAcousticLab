import { hzToBark } from './erb';

export interface PsychoacousticMetrics {
  centroidHz: number;
  sharpnessAcum: number;
  zwickerPa: number;
  roughnessAsp: number;
  highBandPercent: number;
  warmthIndex: number;
  warmthLabel: string;
  isFatigueRisk: boolean;
  barkBands: number[];
}

function din45692Weight(bark: number): number {
  if (bark <= 15.8) {
    return 1.0;
  }
  return 0.15 * Math.exp(0.308 * (bark - 15.8)) + 0.85;
}

export function analyzePsychoacoustics(
  monoBuffer: Float64Array,
  sampleRate: number,
  restitution: number,
): PsychoacousticMetrics {
  const fftSize = 1024;
  const n = Math.min(fftSize, monoBuffer.length);
  const windowed = new Float64Array(fftSize);
  for (let i = 0; i < n; i++) {
    const hann = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * i) / Math.max(1, n - 1)));
    windowed[i] = monoBuffer[i] * hann;
  }

  const bins = fftSize / 2;
  const binHz = sampleRate / fftSize;

  let totalMag = 0;
  let weightedFreqSum = 0;
  let highBandEnergy = 0;
  let totalEnergy = 0;
  let sharpnessNum = 0;
  let sharpnessDen = 0;
  const barkBands = new Array<number>(24).fill(0);

  for (let k = 1; k < bins; k++) {
    const freq = k * binHz;
    if (freq > 16000) break;

    let re = 0;
    let im = 0;
    const omega = (2.0 * Math.PI * k) / fftSize;
    for (let t = 0; t < n; t++) {
      const angle = omega * t;
      re += windowed[t] * Math.cos(angle);
      im -= windowed[t] * Math.sin(angle);
    }
    const mag = Math.sqrt(re * re + im * im);
    const energy = mag * mag;

    totalMag += mag;
    weightedFreqSum += freq * mag;
    totalEnergy += energy;
    if (freq > 3200) {
      highBandEnergy += energy;
    }

    const bark = hzToBark(freq);
    const bandIdx = Math.min(23, Math.max(0, Math.floor(bark)));
    barkBands[bandIdx] += mag;

    const specificLoudness = Math.pow(mag + 1e-12, 0.46);
    sharpnessNum += specificLoudness * din45692Weight(bark) * bark;
    sharpnessDen += specificLoudness;
  }

  const maxBand = Math.max(1e-9, ...barkBands);
  for (let b = 0; b < 24; b++) {
    barkBands[b] = Math.min(1, Math.max(0, barkBands[b] / maxBand));
  }

  const centroidHz = totalMag > 1e-9 ? Math.round(weightedFreqSum / totalMag) : 220;
  const sharpnessAcum =
    sharpnessDen > 1e-9 ? Math.max(0.12, (0.11 * sharpnessNum) / sharpnessDen) : 0.35;
  const highBandPercent =
    totalEnergy > 1e-12 ? Math.round((highBandEnergy / totalEnergy) * 100) : 0;

  let envDiffSum = 0;
  let prevEnv = 0;
  const hop = Math.max(1, Math.round(sampleRate / 600));
  let envCount = 0;
  for (let i = 0; i < monoBuffer.length; i += hop) {
    const env = Math.abs(monoBuffer[i]);
    if (envCount > 0) {
      envDiffSum += Math.abs(env - prevEnv);
    }
    prevEnv = env;
    envCount++;
  }
  const roughnessAsp = Math.min(
    1.8,
    Math.max(0.03, (envDiffSum / Math.max(1, envCount)) * (0.85 + restitution * 0.9)),
  );

  const loudnessN = 2.0;
  const wS = sharpnessAcum > 1.75 ? (sharpnessAcum - 1.75) * 0.25 * Math.log10(loudnessN + 10) : 0;
  const wFR = (2.18 / Math.pow(loudnessN, 0.4)) * (0.4 * roughnessAsp + 0.6 * 0.04);
  const zwickerPa = loudnessN * (1.0 + Math.sqrt(wS * wS + wFR * wFR));

  const warmthRaw = Math.round(
    Math.min(99, Math.max(20, 100 - sharpnessAcum * 18 - highBandPercent * 0.65)),
  );
  const warmthLabel =
    warmthRaw >= 88
      ? 'Шёлковый'
      : warmthRaw >= 72
        ? 'Бархатный'
        : warmthRaw >= 54
          ? 'Сбалансированный'
          : 'Кристальный';

  return {
    centroidHz,
    sharpnessAcum: Number(sharpnessAcum.toFixed(2)),
    zwickerPa: Number(zwickerPa.toFixed(2)),
    roughnessAsp: Number(roughnessAsp.toFixed(2)),
    highBandPercent,
    warmthIndex: warmthRaw,
    warmthLabel,
    isFatigueRisk: sharpnessAcum > 1.75,
    barkBands,
  };
}
