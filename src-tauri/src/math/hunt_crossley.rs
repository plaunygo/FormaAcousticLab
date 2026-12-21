use std::f64::consts::PI;

/// Hunt & Crossley (1975) nonlinear vibroimpact contact ODE:
/// F = K * delta^1.5 * (1 + (c / K) * delta_dot)
/// Paired with a velvet pre-touch cushion to avoid abrupt onset spikes.
pub fn solve_hunt_crossley_pulse(
    sample_rate: u32,
    restitution: f64,
    contact_time_ms: f64,
    velocity: f64,
) -> Vec<f64> {
    let clamped_e = restitution.clamp(0.08, 0.92);
    let clamped_tc = contact_time_ms.clamp(1.2, 18.0);
    let total_samples = ((clamped_tc * 2.2 * sample_rate as f64) / 1000.0).round().max(16.0) as usize;
    let mut pulse = vec![0.0_f64; total_samples];

    let dt = 1.0 / sample_rate as f64;
    let stiffness_k = 1.0 / (clamped_tc * 0.001).powf(2.5);
    let damping_alpha = (1.5 * (1.0 - clamped_e)) / clamped_e.max(0.12);

    let mut delta = 0.0_f64;
    let mut delta_dot = velocity * 0.85;
    let pre_touch_samples = (0.0012 * sample_rate as f64).round().max(4.0) as usize;

    let mut max_force = 0.0_f64;
    for i in 0..total_samples {
        if i < pre_touch_samples {
            let phase = PI * i as f64 / pre_touch_samples as f64;
            pulse[i] = 0.5 * (1.0 - phase.cos()) * 0.045 * velocity;
            continue;
        }
        if delta >= 0.0 {
            let spring_term = stiffness_k * delta.max(0.0).powf(1.5);
            let force = (spring_term * (1.0 + damping_alpha * delta_dot * 0.00025)).max(0.0);
            pulse[i] = force;
            if force > max_force {
                max_force = force;
            }
            delta_dot -= force * dt;
            delta += delta_dot * dt;
        }
    }

    let norm = if max_force > 1e-9 { 1.0 / max_force } else { 1.0 };
    let span = (total_samples - pre_touch_samples).max(1) as f64;
    for i in pre_touch_samples..total_samples {
        let t_norm = (i - pre_touch_samples) as f64 / span;
        let hertz_env = (t_norm.min(1.0) * PI).sin().powf(1.5);
        pulse[i] = (pulse[i] * norm * 0.72 + hertz_env * 0.28) * velocity;
    }
    pulse
}
