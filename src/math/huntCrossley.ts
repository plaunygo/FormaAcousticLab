export interface HuntCrossleyResult {
  excitation: Float64Array;
  effectiveRestitution: number;
  contactTimeMs: number;
}

/**
 * Hunt & Crossley (1975) nonlinear vibroimpact contact ODE:
 * F = K * delta^1.5 * (1 + (c / K) * delta_dot)
 * Paired with a soft velvet pre-touch cushion to eliminate harsh sample-0 transients.
 */
export function solveHuntCrossleyPulse(
  sampleRate: number,
  restitution: number,
  contactTimeMs: number,
  velocity: number,
): HuntCrossleyResult {
  const clampedE = Math.min(0.92, Math.max(0.08, restitution));
  const clampedTc = Math.min(18.0, Math.max(1.2, contactTimeMs));
  const totalSamples = Math.max(16, Math.round((clampedTc * 2.2 * sampleRate) / 1000));
  const pulse = new Float64Array(totalSamples);

  // Hunt-Crossley damping factor derived from restitution e: alpha ~ 1.5 * (1 - e) / e
  const dt = 1.0 / sampleRate;
  const stiffnessK = 1.0 / Math.pow(clampedTc * 0.001, 2.5);
  const dampingAlpha = (1.5 * (1.0 - clampedE)) / Math.max(0.12, clampedE);

  let delta = 0.0;
  let deltaDot = velocity * 0.85;
  const preTouchSamples = Math.max(4, Math.round(0.0012 * sampleRate));

  let maxForce = 0.0;
  for (let i = 0; i < totalSamples; i++) {
    if (i < preTouchSamples) {
      // Soft velvet pre-touch cushion (raised cosine ramp)
      const phase = (Math.PI * i) / preTouchSamples;
      const cushion = 0.5 * (1.0 - Math.cos(phase)) * 0.045 * velocity;
      pulse[i] = cushion;
      continue;
    }

    if (delta >= 0.0) {
      const springTerm = stiffnessK * Math.pow(Math.max(0.0, delta), 1.5);
      const force = Math.max(0.0, springTerm * (1.0 + dampingAlpha * deltaDot * 0.00025));
      pulse[i] = force;
      if (force > maxForce) maxForce = force;
      const accel = -force;
      deltaDot += accel * dt;
      delta += deltaDot * dt;
    } else {
      pulse[i] = 0.0;
    }
  }

  // Fallback smooth Hertzian arch if ODE decays before contact window ends
  const norm = maxForce > 1e-9 ? 1.0 / maxForce : 1.0;
  for (let i = preTouchSamples; i < totalSamples; i++) {
    const tNorm = (i - preTouchSamples) / Math.max(1, totalSamples - preTouchSamples);
    const hertzEnvelope = Math.pow(Math.sin(Math.min(1.0, tNorm) * Math.PI), 1.5);
    pulse[i] = (pulse[i] * norm * 0.72 + hertzEnvelope * 0.28) * velocity;
  }

  return {
    excitation: pulse,
    effectiveRestitution: clampedE,
    contactTimeMs: clampedTc,
  };
}
