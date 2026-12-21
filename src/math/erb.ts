/**
 * Glasberg & Moore (1990) ERB auditory filter scale & Zwicker Bark conversion.
 */
export function hzToErb(freqHz: number): number {
  return 24.7 * (4.37 * (freqHz / 1000.0) + 1.0);
}

export function hzToCam(freqHz: number): number {
  return 21.4 * Math.log10(4.37 * (freqHz / 1000.0) + 1.0);
}

export function hzToBark(freqHz: number): number {
  const fKhz = freqHz / 1000.0;
  return 13.0 * Math.atan(0.76 * fKhz) + 3.5 * Math.atan((fKhz / 7.5) * (fKhz / 7.5));
}

/**
 * Checks whether adjacent partials fall within 1 ERB (causing cochlear masking/roughness)
 * and computes a clean separation ratio.
 */
export function checkOvertoneMasking(frequenciesHz: readonly number[]): {
  hasMaskingRisk: boolean;
  minSeparationErb: number;
} {
  if (frequenciesHz.length < 2) {
    return { hasMaskingRisk: false, minSeparationErb: 4.0 };
  }
  const sorted = [...frequenciesHz].sort((a, b) => a - b);
  let minSep = Infinity;
  for (let i = 1; i < sorted.length; i++) {
    const mid = 0.5 * (sorted[i] + sorted[i - 1]);
    const erbWidth = hzToErb(mid);
    const sep = (sorted[i] - sorted[i - 1]) / Math.max(1e-6, erbWidth);
    if (sep < minSep) minSep = sep;
  }
  return {
    hasMaskingRisk: minSep < 1.0,
    minSeparationErb: Number.isFinite(minSep) ? minSep : 4.0,
  };
}
