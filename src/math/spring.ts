/**
 * Fast critically damped spring kinematics (150-250ms settling)
 * for smooth oscilloscope trace interpolation and UI feedback.
 */
export interface SpringState {
  value: number;
  velocity: number;
}

export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dtSec: number,
): SpringState {
  const dt = Math.min(0.032, Math.max(0.001, dtSec));
  const force = -stiffness * (state.value - target) - damping * state.velocity;
  const nextVel = state.velocity + force * dt;
  const nextVal = state.value + nextVel * dt;
  return { value: nextVal, velocity: nextVel };
}

export function lerpArray(
  from: Float64Array,
  to: Float64Array,
  alpha: number,
): Float64Array {
  const len = Math.max(from.length, to.length);
  const out = new Float64Array(len);
  const clamped = Math.min(1, Math.max(0, alpha));
  for (let i = 0; i < len; i++) {
    const a = i < from.length ? from[i] : 0;
    const b = i < to.length ? to[i] : 0;
    out[i] = a + (b - a) * clamped;
  }
  return out;
}
