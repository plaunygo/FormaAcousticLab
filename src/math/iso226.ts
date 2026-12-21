/**
 * ISO 226 (2003 / 2023) equal-loudness-level contour gain compensation.
 * Gently boosts sub-350 Hz tactile body (Wood Tap / Soft Membrane)
 * and trims the sensitive 3-4 kHz ear canal resonance band.
 */
export function computeIso226Gain(freqHz: number, enabled: boolean): number {
  if (!enabled) return 1.0;

  // Low-frequency loudness compensation (< 320 Hz)
  let gain = 1.0;
  if (freqHz < 320) {
    const t = Math.max(0, (320 - freqHz) / 240);
    gain *= 1.0 + 0.34 * t;
  }

  // Ear-canal sensitivity notch around 3.2 - 4.2 kHz
  const deltaKHz = (freqHz - 3550) / 950;
  const resonanceAttenuation = 0.42 * Math.exp(-0.5 * deltaKHz * deltaKHz);
  gain *= 1.0 - resonanceAttenuation;

  // Gentle air rolloff above 5.5 kHz to avoid digital harshness
  if (freqHz > 5500) {
    gain *= Math.max(0.4, 1.0 - (freqHz - 5500) / 14000);
  }

  return gain;
}
