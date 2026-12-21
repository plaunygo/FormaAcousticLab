/**
 * Circular Clamped Bessel Plate Doublet Splitting (grame-cncm / physmodels.lib).
 * Real asymmetric plates split degenerate eigenmodes by 1.5 - 3.5 Hz, producing organic shimmer.
 */
export function synthesizeBesselDoublet(
  sampleRate: number,
  freqHz: number,
  durationMs: number,
  splitHz: number,
  mixAmount: number,
): Float64Array {
  const length = Math.max(32, Math.round((durationMs * sampleRate) / 1000));
  const out = new Float64Array(length);
  if (mixAmount <= 0.001) return out;

  const tau = Math.max(0.015, (durationMs * 0.001) * 0.65);
  const f1 = freqHz * 2.08;
  const f2 = f1 + Math.max(0.8, splitHz);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t / tau) * (1.0 - Math.exp(-t / 0.0015));
    const doublet =
      0.5 * (Math.sin(2.0 * Math.PI * f1 * t) + Math.sin(2.0 * Math.PI * f2 * t));
    out[i] = doublet * env * mixAmount * 0.22;
  }

  return out;
}
