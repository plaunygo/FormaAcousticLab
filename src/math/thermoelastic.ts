/**
 * Chaigne, Lambourg & Matignon (2001):
 * Thermoelastic f^2 damping (TED) + viscoelastic plate radiation damping.
 * High frequencies decay proportionally faster, creating a "silky" warm glass tail.
 */
export function computeModeDecayRate(
  modeFreqHz: number,
  baseDecayMs: number,
  warmth: number,
  damping: number,
): number {
  const baseTauSec = Math.max(0.012, (baseDecayMs * (1.35 - damping * 0.65)) / 1000.0);
  const fKhz = modeFreqHz / 1000.0;
  // TED quadratic frequency damping grows with warmth
  const tedCoeff = 0.45 + warmth * 2.85;
  const radiationLoss = 1.0 + tedCoeff * fKhz * fKhz;
  return radiationLoss / baseTauSec;
}
