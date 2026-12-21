/**
 * S. Bilbao (2009): Staggered 3-field Mindlin-Reissner plate FDTD solver (w, psi_x, psi_y).
 * Computes a fast physical stereo plate impulse response for "FDTD Baking" mode.
 */
export interface FdtdBakeResult {
  impulseLeft: Float64Array;
  impulseRight: Float64Array;
  gridSize: number;
  durationMs: number;
  elapsedComputeMs: number;
}

export function bakeMindlinReissnerPlate(
  sampleRate: number,
  baseFreqHz: number,
  plateScale: number,
  warmth: number,
  damping: number,
  durationMs: number = 140,
): FdtdBakeResult {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const gridN = 20;
  const totalNodes = gridN * gridN;
  const steps = Math.max(128, Math.round((durationMs * sampleRate) / 1000));

  // Staggered state fields: transverse deflection w and shear rotations psiX, psiY
  let w = new Float64Array(totalNodes);
  let wPrev = new Float64Array(totalNodes);
  let psiX = new Float64Array(totalNodes);
  let psiY = new Float64Array(totalNodes);

  const impulseLeft = new Float64Array(steps);
  const impulseRight = new Float64Array(steps);

  // Dimensionless Courant-stable stiffness scaled by target fundamental & plateScale
  const freqScale = Math.min(1.85, Math.max(0.35, (baseFreqHz / 420.0) / Math.max(0.6, plateScale)));
  const cBending = 0.16 * freqScale;
  const cShear = 0.28 * freqScale;
  const lossBase = 0.0014 + damping * 0.0042;
  const lossTed = 0.0005 + warmth * 0.0028;

  // Initial strike excitation near center-left finger touch spot
  const strikeX = Math.floor(gridN * 0.42);
  const strikeY = Math.floor(gridN * 0.48);
  for (let y = 1; y < gridN - 1; y++) {
    for (let x = 1; x < gridN - 1; x++) {
      const dx = x - strikeX;
      const dy = y - strikeY;
      const r2 = dx * dx + dy * dy;
      const gaussian = Math.exp(-r2 / 3.2);
      w[y * gridN + x] = gaussian * 0.65;
      wPrev[y * gridN + x] = gaussian * 0.58;
    }
  }

  // Two-point virtual microphone pickup for realistic stereo ITD/modal separation
  const micLX = Math.floor(gridN * 0.3);
  const micLY = Math.floor(gridN * 0.35);
  const micRX = Math.floor(gridN * 0.72);
  const micRY = Math.floor(gridN * 0.62);

  let peak = 1e-6;
  for (let n = 0; n < steps; n++) {
    const wNext = new Float64Array(totalNodes);
    for (let y = 1; y < gridN - 1; y++) {
      const row = y * gridN;
      for (let x = 1; x < gridN - 1; x++) {
        const idx = row + x;
        const lapW =
          w[idx - 1] + w[idx + 1] + w[idx - gridN] + w[idx + gridN] - 4.0 * w[idx];
        const divPsi =
          (psiX[idx + 1] - psiX[idx - 1]) * 0.5 + (psiY[idx + gridN] - psiY[idx - gridN]) * 0.5;

        const vel = w[idx] - wPrev[idx];
        const lapVel =
          (w[idx - 1] - wPrev[idx - 1]) +
          (w[idx + 1] - wPrev[idx + 1]) +
          (w[idx - gridN] - wPrev[idx - gridN]) +
          (w[idx + gridN] - wPrev[idx + gridN]) -
          4.0 * vel;

        const accel = cBending * lapW - cShear * divPsi - lossBase * vel + lossTed * lapVel;
        const nextVal = 2.0 * w[idx] - wPrev[idx] + accel;
        wNext[idx] = Math.max(-2.0, Math.min(2.0, nextVal));

        // Update Mindlin rotational shear fields
        const gradWX = (w[idx + 1] - w[idx - 1]) * 0.5;
        const gradWY = (w[idx + gridN] - w[idx - gridN]) * 0.5;
        psiX[idx] = (psiX[idx] + 0.18 * (gradWX - psiX[idx])) * (1.0 - lossBase * 0.8);
        psiY[idx] = (psiY[idx] + 0.18 * (gradWY - psiY[idx])) * (1.0 - lossBase * 0.8);
      }
    }

    wPrev = w;
    w = wNext;

    const lSample = w[micLY * gridN + micLX] - wPrev[micLY * gridN + micLX];
    const rSample = w[micRY * gridN + micRX] - wPrev[micRY * gridN + micRX];
    impulseLeft[n] = lSample;
    impulseRight[n] = rSample;
    const absMax = Math.max(Math.abs(lSample), Math.abs(rSample));
    if (absMax > peak) peak = absMax;
  }

  const invPeak = 0.85 / peak;
  for (let n = 0; n < steps; n++) {
    impulseLeft[n] *= invPeak;
    impulseRight[n] *= invPeak;
  }

  const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    impulseLeft,
    impulseRight,
    gridSize: gridN,
    durationMs,
    elapsedComputeMs: Math.max(1, Math.round(endTime - startTime)),
  };
}
