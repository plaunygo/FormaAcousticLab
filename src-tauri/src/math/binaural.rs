use std::f64::consts::PI;

/// Binaural ITD/ILD stereo panner and macOS CoreAudio soft-knee limiter.
pub fn apply_binaural_pan(mono: &[f64], sample_rate: u32, pan: f64) -> (Vec<f64>, Vec<f64>) {
    let clamped_pan = pan.clamp(-1.0, 1.0);
    let len = mono.len();
    let mut left = vec![0.0_f64; len];
    let mut right = vec![0.0_f64; len];

    let angle = (clamped_pan + 1.0) * 0.25 * PI;
    let gain_l = angle.cos();
    let gain_r = angle.sin();

    let max_itd_samples = (0.00035 * sample_rate as f64).round() as usize;
    let delay_l = if clamped_pan > 0.0 {
        (clamped_pan * max_itd_samples as f64).round() as usize
    } else {
        0
    };
    let delay_r = if clamped_pan < 0.0 {
        (-clamped_pan * max_itd_samples as f64).round() as usize
    } else {
        0
    };

    for i in 0..len {
        let src_l = if i >= delay_l { mono[i - delay_l] } else { 0.0 };
        let src_r = if i >= delay_r { mono[i - delay_r] } else { 0.0 };
        left[i] = src_l * gain_l;
        right[i] = src_r * gain_r;
    }
    (left, right)
}

pub fn apply_coreaudio_soft_limiter(left: &mut [f64], right: &mut [f64], enabled: bool, ceiling: f64) {
    if !enabled {
        return;
    }
    for (l, r) in left.iter_mut().zip(right.iter_mut()) {
        *l = ceiling * (*l / ceiling).tanh();
        *r = ceiling * (*r / ceiling).tanh();
    }
}
