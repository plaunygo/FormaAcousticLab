/**
 * Karplus-Strong / Dispersive Digital Waveguide String & Micro-Wire Model.
 * Produces crystalline harp-like metallic pings and titanium spring shimmer.
 */
export function synthesizeWaveguideString(
  sampleRate: number,
  freqHz: number,
  durationMs: number,
  damping: number,
  excitation: Float64Array,
  mixAmount: number,
): Float64Array {
  const length = Math.max(64, Math.round((durationMs * sampleRate) / 1000));
  const out = new Float64Array(length);
  if (mixAmount <= 0.001 || freqHz <= 20) return out;

  const exactDelay = Math.max(4, sampleRate / Math.min(sampleRate * 0.42, freqHz));
  const delaySamples = Math.max(4, Math.round(exactDelay));
  const ring = new Float64Array(delaySamples);

  const feedback = Math.min(0.996, 0.965 + (1.0 - damping) * 0.03);
  const lowpassMix = 0.25 + damping * 0.45;
  let prev = 0.0;
  let writeIdx = 0;

  for (let i = 0; i < length; i++) {
    const exc = i < excitation.length ? excitation[i] * 0.55 : 0.0;
    const delayed = ring[writeIdx];
    const filtered = delayed * (1.0 - lowpassMix) + prev * lowpassMix;
    prev = delayed;
    const nextVal = exc + filtered * feedback;
    ring[writeIdx] = nextVal;
    writeIdx = (writeIdx + 1) % delaySamples;
    out[i] = nextVal * mixAmount * 0.42;
  }

  return out;
}
