/// Glasberg & Moore (1990) ERB auditory scale, Bark conversion, and ISO 226 gain compensation.
pub fn hz_to_erb(freq_hz: f64) -> f64 {
    24.7 * (4.37 * (freq_hz / 1000.0) + 1.0)
}

pub fn hz_to_bark(freq_hz: f64) -> f64 {
    let f_khz = freq_hz / 1000.0;
    13.0 * (0.76 * f_khz).atan() + 3.5 * ((f_khz / 7.5).powi(2)).atan()
}

pub fn check_overtone_masking(frequencies_hz: &[f64]) -> (bool, f64) {
    if frequencies_hz.len() < 2 {
        return (false, 4.0);
    }
    let mut sorted = frequencies_hz.to_vec();
    sorted.sort_by(|a, b| a.total_cmp(b));
    let mut min_sep = f64::INFINITY;
    for pair in sorted.windows(2) {
        let mid = 0.5 * (pair[0] + pair[1]);
        let erb = hz_to_erb(mid).max(1e-6);
        min_sep = min_sep.min((pair[1] - pair[0]) / erb);
    }
    (min_sep < 1.0, if min_sep.is_finite() { min_sep } else { 4.0 })
}

pub fn compute_iso226_gain(freq_hz: f64, enabled: bool) -> f64 {
    if !enabled {
        return 1.0;
    }
    let mut gain = 1.0;
    if freq_hz < 320.0 {
        let t = ((320.0 - freq_hz) / 240.0).max(0.0);
        gain *= 1.0 + 0.34 * t;
    }
    let delta_khz = (freq_hz - 3550.0) / 950.0;
    let notch = 0.42 * (-0.5 * delta_khz * delta_khz).exp();
    gain *= 1.0 - notch;
    if freq_hz > 5500.0 {
        gain *= (1.0 - (freq_hz - 5500.0) / 14000.0).max(0.4);
    }
    gain
}
