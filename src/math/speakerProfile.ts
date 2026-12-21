import { type SpeakerTargetId } from '../tokens/speaker';

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

function makeHighpass(sr: number, freq: number, q: number): Biquad {
  const w0 = 2.0 * Math.PI * Math.min(0.45, Math.max(0.001, freq / sr));
  const alpha = Math.sin(w0) / (2.0 * q);
  const cosW0 = Math.cos(w0);
  const a0 = 1.0 + alpha;
  return {
    b0: ((1.0 + cosW0) * 0.5) / a0,
    b1: -(1.0 + cosW0) / a0,
    b2: ((1.0 + cosW0) * 0.5) / a0,
    a1: (-2.0 * cosW0) / a0,
    a2: (1.0 - alpha) / a0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0,
  };
}

function makeLowpass(sr: number, freq: number, q: number): Biquad {
  const w0 = 2.0 * Math.PI * Math.min(0.48, Math.max(0.001, freq / sr));
  const alpha = Math.sin(w0) / (2.0 * q);
  const cosW0 = Math.cos(w0);
  const a0 = 1.0 + alpha;
  return {
    b0: ((1.0 - cosW0) * 0.5) / a0,
    b1: (1.0 - cosW0) / a0,
    b2: ((1.0 - cosW0) * 0.5) / a0,
    a1: (-2.0 * cosW0) / a0,
    a2: (1.0 - alpha) / a0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0,
  };
}

function makePeaking(sr: number, freq: number, q: number, gainDb: number): Biquad {
  const a = Math.pow(10, gainDb / 40);
  const w0 = 2.0 * Math.PI * Math.min(0.45, Math.max(0.001, freq / sr));
  const alpha = Math.sin(w0) / (2.0 * q);
  const cosW0 = Math.cos(w0);
  const a0 = 1.0 + alpha / a;
  return {
    b0: (1.0 + alpha * a) / a0,
    b1: (-2.0 * cosW0) / a0,
    b2: (1.0 - alpha * a) / a0,
    a1: (-2.0 * cosW0) / a0,
    a2: (1.0 - alpha / a) / a0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0,
  };
}

function processChannel(
  buf: Float64Array,
  stages: Biquad[],
  noiseLevel: number,
  seedOffset: number,
): void {
  let pinkLp = 0;
  for (let i = 0; i < buf.length; i++) {
    let x = buf[i];
    for (let s = 0; s < stages.length; s++) {
      const b = stages[s];
      const y = b.b0 * x + b.b1 * b.x1 + b.b2 * b.x2 - b.a1 * b.y1 - b.a2 * b.y2;
      b.x2 = b.x1;
      b.x1 = x;
      b.y2 = b.y1;
      b.y1 = y;
      x = y;
    }
    if (noiseLevel > 0) {
      const seed = Math.sin((i + seedOffset) * 12.9898 + 78.233) * 43758.5453;
      const white = (seed - Math.floor(seed)) * 2.0 - 1.0;
      pinkLp = pinkLp * 0.92 + white * 0.08;
      x += pinkLp * noiseLevel;
    }
    buf[i] = Math.max(-0.98, Math.min(0.98, x));
  }
}

export function applySpeakerProfile(
  left: Float64Array,
  right: Float64Array,
  sampleRate: number,
  target: SpeakerTargetId,
): void {
  if (target === 'studio') return;

  const build = (): { stages: Biquad[]; noise: number } => {
    switch (target) {
      case 'macbook':
        return {
          stages: [
            makeHighpass(sampleRate, 165, 0.707),
            makePeaking(sampleRate, 1180, 1.4, 2.5),
            makeLowpass(sampleRate, 14500, 0.707),
          ],
          noise: 0,
        };
      case 'iphone':
        return {
          stages: [
            makeHighpass(sampleRate, 285, 0.75),
            makePeaking(sampleRate, 2350, 1.6, 3.8),
            makeLowpass(sampleRate, 10800, 0.707),
          ],
          noise: 0,
        };
      case 'airpods':
        return {
          stages: [
            makePeaking(sampleRate, 110, 0.9, 2.0),
            makeLowpass(sampleRate, 8400, 0.707),
          ],
          noise: 0,
        };
      case 'cafe':
        return {
          stages: [
            makeHighpass(sampleRate, 275, 0.75),
            makePeaking(sampleRate, 2300, 1.5, 3.4),
            makeLowpass(sampleRate, 10500, 0.707),
          ],
          noise: 0.055,
        };
      default:
        return { stages: [], noise: 0 };
    }
  };

  const l = build();
  const r = build();
  processChannel(left, l.stages, l.noise, 11);
  processChannel(right, r.stages, r.noise, 97);
}
