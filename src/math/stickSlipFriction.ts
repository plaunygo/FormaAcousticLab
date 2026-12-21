/**
 * Stribeck Stick-Slip Micro-Friction Model.
 * Models finger-on-slate / frosted ceramic micro-chatter during short UI detents.
 */
export function synthesizeStickSlipFriction(
  sampleRate: number,
  baseFreqHz: number,
  durationMs: number,
  roughnessAmount: number,
): Float64Array {
  const length = Math.max(32, Math.round((durationMs * sampleRate) / 1000));
  const out = new Float64Array(length);
  if (roughnessAmount <= 0.001) return out;

  const slipRateHz = Math.max(90, Math.min(850, baseFreqHz * 0.42));
  const decayTau = Math.max(0.008, (durationMs * 0.001) * 0.45);
  let phase = 0.0;

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    phase += slipRateHz / sampleRate;
    if (phase >= 1.0) phase -= 1.0;
    // Asymmetric sawtooth stick-slip impulse + micro-grain texture
    const slipSaw = (1.0 - phase) * 2.0 - 1.0;
    const grain = Math.sin(2.0 * Math.PI * baseFreqHz * 1.45 * t);
    const env = Math.exp(-t / decayTau);
    out[i] = (slipSaw * 0.4 + slipSaw * grain * 0.6) * env * roughnessAmount * 0.24;
  }

  return out;
}
