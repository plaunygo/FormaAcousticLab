use std::f64::consts::PI;

/// Helmholtz acoustic cavity & pneumatic airflow burst model.
pub fn synthesize_helmholtz_cavity(
    sample_rate: u32,
    cavity_freq_hz: f64,
    duration_ms: f64,
    air_burst_amount: f64,
) -> Vec<f64> {
    let length = ((duration_ms * sample_rate as f64) / 1000.0).round().max(32.0) as usize;
    let mut out = vec![0.0_f64; length];
    if air_burst_amount <= 0.001 {
        return out;
    }

    let f = cavity_freq_hz.clamp(80.0, sample_rate as f64 * 0.38);
    let omega = 2.0 * PI * f / sample_rate as f64;
    let r = 0.992_f64;
    let a1 = -2.0 * r * omega.cos();
    let a2 = r * r;
    let gain_norm = (1.0 - r * r) * omega.sin();

    let mut y1 = 0.0_f64;
    let mut y2 = 0.0_f64;
    let burst_samples = (0.012 * sample_rate as f64).round().max(8.0) as usize;

    for (i, sample) in out.iter_mut().enumerate() {
        let air_exc = if i < burst_samples {
            let seed = ((i as f64) * 12.9898 + 4.1414).sin() * 43758.5453;
            let white = (seed - seed.floor()) * 2.0 - 1.0;
            let env = (PI * i as f64 / burst_samples as f64).sin();
            white * env * gain_norm * 1.4
        } else {
            0.0
        };
        let y0 = air_exc - a1 * y1 - a2 * y2;
        y2 = y1;
        y1 = y0;
        *sample = y0 * air_burst_amount * 0.65;
    }
    out
}
