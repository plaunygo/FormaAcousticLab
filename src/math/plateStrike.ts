export interface PlateStrikeProfile {
  x: number;
  y: number;
  radialNorm: number;
  panOffset: number;
  fundamentalGain: number;
  overtoneGain: number;
  doubletGain: number;
}

export function computePlateStrike(x: number, y: number): PlateStrikeProfile {
  const cx = Math.max(0.05, Math.min(0.95, x));
  const cy = Math.max(0.05, Math.min(0.95, y));
  const dx = cx - 0.5;
  const dy = cy - 0.5;
  const radialNorm = Math.min(1.0, Math.max(0.0, Math.sqrt(dx * dx + dy * dy) * 2.0));

  return {
    x: cx,
    y: cy,
    radialNorm,
    panOffset: Math.max(-0.55, Math.min(0.55, dx * 1.15)),
    fundamentalGain: 1.16 - radialNorm * 0.28,
    overtoneGain: 0.65 + radialNorm * 0.72,
    doubletGain: 0.45 + radialNorm * 0.95,
  };
}
