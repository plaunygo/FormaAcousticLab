use std::f64::consts::PI;

/// Minnaert resonant meniscus bubble chirp excitation.
pub fn synthesize_minnaert_meniscus(
    sample_rate: u32,
    base_freq_hz: f64,
    duration_ms: f64,
    mix_amount: f64,
) -> Vec<f64> {
    let length = ((duration_ms * sample_rate as f64) / 1000.0).round().max(1.0) as usize;
    let mut out = vec![0.0_f64; length];
    if mix_amount <= 0.001 {
        return out;
    }

    let bubble_freq = (base_freq_hz * 1.18).clamp(140.0, 2400.0);
    let glide_tau = (duration_ms * 0.001 * 0.28).max(0.006);
    let decay_tau = (duration_ms * 0.001 * 0.34).max(0.008);

    let mut phase = 0.0_f64;
    for (i, sample) in out.iter_mut().enumerate() {
        let t = i as f64 / sample_rate as f64;
        let instant_freq = bubble_freq * (1.0 + 0.14 * (1.0 - (-t / glide_tau).exp()));
        phase += 2.0 * PI * instant_freq / sample_rate as f64;
        let env = (-t / decay_tau).exp() * (1.0 - (-t / 0.0018).exp());
        *sample = phase.sin() * env * mix_amount * 0.45;
    }
    out
}
