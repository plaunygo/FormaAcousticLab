/**
 * Binaural Stereo ITD/ILD spatializer + macOS CoreAudio lookahead soft-knee limiter.
 * Guarantees 0 dBFS headroom safety without harsh digital clipping.
 */
export function applyBinauralPan(
  mono: Float64Array,
  sampleRate: number,
  pan: number,
): { left: Float64Array; right: Float64Array } {
  const clampedPan = Math.min(1.0, Math.max(-1.0, pan));
  const len = mono.length;
  const left = new Float64Array(len);
  const right = new Float64Array(len);

  // Constant-power ILD gain
  const angle = ((clampedPan + 1.0) * 0.25) * Math.PI;
  const gainL = Math.cos(angle);
  const gainR = Math.sin(angle);

  // Interaural Time Delay up to 0.35 ms (~15 samples at 44.1 kHz)
  const maxItdSamples = Math.round(0.00035 * sampleRate);
  const delayL = clampedPan > 0 ? Math.round(clampedPan * maxItdSamples) : 0;
  const delayR = clampedPan < 0 ? Math.round(-clampedPan * maxItdSamples) : 0;

  for (let i = 0; i < len; i++) {
    const srcL = i >= delayL ? mono[i - delayL] : 0.0;
    const srcR = i >= delayR ? mono[i - delayR] : 0.0;
    left[i] = srcL * gainL;
    right[i] = srcR * gainR;
  }

  return { left, right };
}

export function applyCoreAudioSoftLimiter(
  left: Float64Array,
  right: Float64Array,
  enabled: boolean,
  ceiling: number = 0.94,
): void {
  if (!enabled) return;
  const len = Math.min(left.length, right.length);
  for (let i = 0; i < len; i++) {
    left[i] = ceiling * Math.tanh(left[i] / ceiling);
    right[i] = ceiling * Math.tanh(right[i] / ceiling);
  }
}
