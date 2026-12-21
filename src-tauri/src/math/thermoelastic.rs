/// Chaigne, Lambourg & Matignon (2001):
/// Thermoelastic f^2 damping (TED) + viscoelastic radiation damping.
pub fn compute_mode_decay_rate(
    mode_freq_hz: f64,
    base_decay_ms: f64,
    warmth: f64,
    damping: f64,
) -> f64 {
    let base_tau_sec = ((base_decay_ms * (1.35 - damping * 0.65)) / 1000.0).max(0.012);
    let f_khz = mode_freq_hz / 1000.0;
    let ted_coeff = 0.45 + warmth * 2.85;
    let radiation_loss = 1.0 + ted_coeff * f_khz * f_khz;
    radiation_loss / base_tau_sec
}
