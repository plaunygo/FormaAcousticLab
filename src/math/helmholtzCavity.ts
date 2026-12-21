/**
 * Helmholtz Cavity & Pneumatic Airflow Burst Model.
 * Simulates hollow chambers (bamboo block, pneumatic valve, soft air-cushion).
 */
export function synthesizeHelmholtzCavity(
  sampleRate: number,
  cavityFreqHz: number,
  durationMs: number,
  airBurstAmount: number,
): Float64Array {
  const length = Math.max(32, Math.round((durationMs * sampleRate) / 1000));
  const out = new Float64Array(length);
  if (airBurstAmount <= 0.001) return out;

  const f = Math.min(sampleRate * 0.38, Math.max(80, cavityFreqHz));
  const omega = (2.0 * Math.PI * f) / sampleRate;
  const r = 0.992;
  const a1 = -2.0 * r * Math.cos(omega);
  const a2 = r * r;
  const gainNorm = (1.0 - r * r) * Math.sin(omega);

  let y1 = 0.0;
  let y2 = 0.0;
  const burstSamples = Math.max(8, Math.round(0.012 * sampleRate));

  for (let i = 0; i < length; i++) {
    let airExc = 0.0;
    if (i < burstSamples) {
      // Deterministic pseudo-noise airflow shaped by raised cosine window
      const seed = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      const white = (seed - Math.floor(seed)) * 2.0 - 1.0;
      const env = Math.sin((Math.PI * i) / burstSamples);
      airExc = white * env * gainNorm * 1.4;
    }
    const y0 = airExc - a1 * y1 - a2 * y2;
    y2 = y1;
    y1 = y0;
    out[i] = y0 * airBurstAmount * 0.65;
  }

  return out;
}
