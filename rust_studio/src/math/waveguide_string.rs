/// Karplus-Strong dispersive digital waveguide string & micro-wire model.
pub fn synthesize_waveguide_string(
    sample_rate: u32,
    freq_hz: f64,
    duration_ms: f64,
    damping: f64,
    excitation: &[f64],
    mix_amount: f64,
) -> Vec<f64> {
    let length = ((duration_ms * sample_rate as f64) / 1000.0).round().max(64.0) as usize;
    let mut out = vec![0.0_f64; length];
    if mix_amount <= 0.001 || freq_hz <= 20.0 {
        return out;
    }

    let exact_delay = (sample_rate as f64 / freq_hz.min(sample_rate as f64 * 0.42)).max(4.0);
    let delay_samples = (exact_delay.round() as usize).max(4);
    let mut ring = vec![0.0_f64; delay_samples];

    let feedback = (0.965 + (1.0 - damping) * 0.03).min(0.996);
    let lowpass_mix = 0.25 + damping * 0.45;
    let mut prev = 0.0_f64;
    let mut write_idx = 0usize;

    for (i, sample) in out.iter_mut().enumerate() {
        let exc = if i < excitation.len() { excitation[i] * 0.55 } else { 0.0 };
        let delayed = ring[write_idx];
        let filtered = delayed * (1.0 - lowpass_mix) + prev * lowpass_mix;
        prev = delayed;
        let next_val = exc + filtered * feedback;
        ring[write_idx] = next_val;
        write_idx = (write_idx + 1) % delay_samples;
        *sample = next_val * mix_amount * 0.42;
    }
    out
}
