use std::f64::consts::PI;

/// Stribeck stick-slip micro-friction model for textured slate & mechanical detents.
pub fn synthesize_stick_slip_friction(
    sample_rate: u32,
    base_freq_hz: f64,
    duration_ms: f64,
    roughness_amount: f64,
) -> Vec<f64> {
    let length = ((duration_ms * sample_rate as f64) / 1000.0).round().max(32.0) as usize;
    let mut out = vec![0.0_f64; length];
    if roughness_amount <= 0.001 {
        return out;
    }

    let slip_rate_hz = (base_freq_hz * 0.42).clamp(90.0, 850.0);
    let decay_tau = (duration_ms * 0.001 * 0.45).max(0.008);
    let mut phase = 0.0_f64;

    for (i, sample) in out.iter_mut().enumerate() {
        let t = i as f64 / sample_rate as f64;
        phase += slip_rate_hz / sample_rate as f64;
        if phase >= 1.0 {
            phase -= 1.0;
        }
        let slip_saw = (1.0 - phase) * 2.0 - 1.0;
        let grain = (2.0 * PI * base_freq_hz * 1.45 * t).sin();
        let env = (-t / decay_tau).exp();
        *sample = (slip_saw * 0.4 + slip_saw * grain * 0.6) * env * roughness_amount * 0.24;
    }
    out
}
