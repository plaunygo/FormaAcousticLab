/**
 * Minnaert (1933) / SkAT-VG SDT liquid meniscus & resonant bubble chirp.
 * Frequency glides subtly upward as bubble neck closes: f(t) = f0 * (1 + sigma * (1 - exp(-t/tau)))
 */
export function synthesizeMinnaertMeniscus(
  sampleRate: number,
  baseFreqHz: number,
  durationMs: number,
  mixAmount: number,
): Float64Array {
  const length = Math.max(1, Math.round((durationMs * sampleRate) / 1000));
  const out = new Float64Array(length);
  if (mixAmount <= 0.001) return out;

  const bubbleFreq = Math.min(2400, Math.max(140, baseFreqHz * 1.18));
  const glideTau = Math.max(0.006, (durationMs * 0.001) * 0.28);
  const decayTau = Math.max(0.008, (durationMs * 0.001) * 0.34);

  let phase = 0.0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const instantFreq = bubbleFreq * (1.0 + 0.14 * (1.0 - Math.exp(-t / glideTau)));
    phase += (2.0 * Math.PI * instantFreq) / sampleRate;
    const env = Math.exp(-t / decayTau) * (1.0 - Math.exp(-t / 0.0018));
    out[i] = Math.sin(phase) * env * mixAmount * 0.45;
  }
  return out;
}
