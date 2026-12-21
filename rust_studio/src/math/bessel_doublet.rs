use std::f64::consts::PI;

/// Circular clamped Bessel plate doublet mode splitting.
pub fn synthesize_bessel_doublet(
    sample_rate: u32,
    freq_hz: f64,
    duration_ms: f64,
    split_hz: f64,
    mix_amount: f64,
) -> Vec<f64> {
    let length = ((duration_ms * sample_rate as f64) / 1000.0).round().max(32.0) as usize;
    let mut out = vec![0.0_f64; length];
    if mix_amount <= 0.001 {
        return out;
    }

    let tau = (duration_ms * 0.001 * 0.65).max(0.015);
    let f1 = freq_hz * 2.08;
    let f2 = f1 + split_hz.max(0.8);

    for (i, sample) in out.iter_mut().enumerate() {
        let t = i as f64 / sample_rate as f64;
        let env = (-t / tau).exp() * (1.0 - (-t / 0.0015).exp());
        let doublet = 0.5 * ((2.0 * PI * f1 * t).sin() + (2.0 * PI * f2 * t).sin());
        *sample = doublet * env * mix_amount * 0.22;
    }
    out
}
