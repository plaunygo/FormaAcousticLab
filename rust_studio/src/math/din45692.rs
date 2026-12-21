use std::f64::consts::PI;

use super::erb_iso226::hz_to_bark;

#[derive(Debug, Clone)]
pub struct PsychoacousticMetrics {
    pub centroid_hz: u32,
    pub sharpness_acum: f64,
    pub zwicker_pa: f64,
    pub roughness_asp: f64,
    pub high_band_percent: u32,
    pub warmth_index: u32,
    pub warmth_label: &'static str,
    pub is_fatigue_risk: bool,
    pub bark_bands: [f64; 24],
}

fn din45692_weight(bark: f64) -> f64 {
    if bark <= 15.8 {
        1.0
    } else {
        0.15 * (0.308 * (bark - 15.8)).exp() + 0.85
    }
}

pub fn analyze_psychoacoustics(
    mono_buffer: &[f64],
    sample_rate: u32,
    restitution: f64,
) -> PsychoacousticMetrics {
    let fft_size = 1024usize;
    let n = fft_size.min(mono_buffer.len());
    let mut windowed = vec![0.0_f64; fft_size];
    for i in 0..n {
        let hann = 0.5 * (1.0 - (2.0 * PI * i as f64 / (n.saturating_sub(1).max(1) as f64)).cos());
        windowed[i] = mono_buffer[i] * hann;
    }

    let bins = fft_size / 2;
    let bin_hz = sample_rate as f64 / fft_size as f64;
    let mut total_mag = 0.0_f64;
    let mut weighted_freq = 0.0_f64;
    let mut high_energy = 0.0_f64;
    let mut total_energy = 0.0_f64;
    let mut sharp_num = 0.0_f64;
    let mut sharp_den = 0.0_f64;
    let mut bark_bands = [0.0_f64; 24];

    for k in 1..bins {
        let freq = k as f64 * bin_hz;
        if freq > 16000.0 {
            break;
        }
        let omega = 2.0 * PI * k as f64 / fft_size as f64;
        let mut re = 0.0_f64;
        let mut im = 0.0_f64;
        for (t, &s) in windowed.iter().take(n).enumerate() {
            let angle = omega * t as f64;
            re += s * angle.cos();
            im -= s * angle.sin();
        }
        let mag = (re * re + im * im).sqrt();
        let energy = mag * mag;

        total_mag += mag;
        weighted_freq += freq * mag;
        total_energy += energy;
        if freq > 3200.0 {
            high_energy += energy;
        }

        let bark = hz_to_bark(freq);
        let band_idx = (bark.floor() as usize).min(23);
        bark_bands[band_idx] += mag;

        let specific_loudness = (mag + 1e-12).powf(0.46);
        sharp_num += specific_loudness * din45692_weight(bark) * bark;
        sharp_den += specific_loudness;
    }

    let max_band = bark_bands.iter().copied().fold(1e-9_f64, f64::max);
    for b in &mut bark_bands {
        *b = (*b / max_band).clamp(0.0, 1.0);
    }

    let centroid_hz = if total_mag > 1e-9 {
        (weighted_freq / total_mag).round() as u32
    } else {
        220
    };
    let sharpness_acum = if sharp_den > 1e-9 {
        (0.11 * sharp_num / sharp_den).max(0.12)
    } else {
        0.35
    };
    let high_band_percent = if total_energy > 1e-12 {
        ((high_energy / total_energy) * 100.0).round() as u32
    } else {
        0
    };

    let hop = (sample_rate / 600).max(1) as usize;
    let mut env_diff = 0.0_f64;
    let mut prev_env = 0.0_f64;
    let mut count = 0usize;
    for s in mono_buffer.iter().step_by(hop) {
        let env = s.abs();
        if count > 0 {
            env_diff += (env - prev_env).abs();
        }
        prev_env = env;
        count += 1;
    }
    let roughness_asp = ((env_diff / count.max(1) as f64) * (0.85 + restitution * 0.9)).clamp(0.03, 1.8);

    let loudness_n = 2.0_f64;
    let w_s = if sharpness_acum > 1.75 {
        (sharpness_acum - 1.75) * 0.25 * (loudness_n + 10.0).log10()
    } else {
        0.0
    };
    let w_fr = (2.18 / loudness_n.powf(0.4)) * (0.4 * roughness_asp + 0.6 * 0.04);
    let zwicker_pa = loudness_n * (1.0 + (w_s * w_s + w_fr * w_fr).sqrt());

    let warmth_index = (100.0 - sharpness_acum * 18.0 - high_band_percent as f64 * 0.65)
        .round()
        .clamp(20.0, 99.0) as u32;
    let warmth_label = if warmth_index >= 88 {
        "Шёлковый"
    } else if warmth_index >= 72 {
        "Бархатный"
    } else if warmth_index >= 54 {
        "Сбалансированный"
    } else {
        "Кристальный"
    };

    PsychoacousticMetrics {
        centroid_hz,
        sharpness_acum: (sharpness_acum * 100.0).round() / 100.0,
        zwicker_pa: (zwicker_pa * 100.0).round() / 100.0,
        roughness_asp: (roughness_asp * 100.0).round() / 100.0,
        high_band_percent,
        warmth_index,
        warmth_label,
        is_fatigue_risk: sharpness_acum > 1.75,
        bark_bands,
    }
}
