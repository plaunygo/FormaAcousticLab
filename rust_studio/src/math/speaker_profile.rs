use std::f64::consts::PI;

use crate::tokens::speaker::SpeakerTarget;

#[derive(Clone, Copy)]
struct Biquad {
    b0: f64,
    b1: f64,
    b2: f64,
    a1: f64,
    a2: f64,
    x1: f64,
    x2: f64,
    y1: f64,
    y2: f64,
}

impl Biquad {
    fn highpass(sr: u32, freq: f64, q: f64) -> Self {
        let w0 = 2.0 * PI * (freq / sr as f64).clamp(0.001, 0.45);
        let alpha = w0.sin() / (2.0 * q);
        let cos_w0 = w0.cos();
        let a0 = 1.0 + alpha;
        Self {
            b0: ((1.0 + cos_w0) * 0.5) / a0,
            b1: -(1.0 + cos_w0) / a0,
            b2: ((1.0 + cos_w0) * 0.5) / a0,
            a1: (-2.0 * cos_w0) / a0,
            a2: (1.0 - alpha) / a0,
            x1: 0.0,
            x2: 0.0,
            y1: 0.0,
            y2: 0.0,
        }
    }

    fn lowpass(sr: u32, freq: f64, q: f64) -> Self {
        let w0 = 2.0 * PI * (freq / sr as f64).clamp(0.001, 0.48);
        let alpha = w0.sin() / (2.0 * q);
        let cos_w0 = w0.cos();
        let a0 = 1.0 + alpha;
        Self {
            b0: ((1.0 - cos_w0) * 0.5) / a0,
            b1: (1.0 - cos_w0) / a0,
            b2: ((1.0 - cos_w0) * 0.5) / a0,
            a1: (-2.0 * cos_w0) / a0,
            a2: (1.0 - alpha) / a0,
            x1: 0.0,
            x2: 0.0,
            y1: 0.0,
            y2: 0.0,
        }
    }

    fn peaking(sr: u32, freq: f64, q: f64, gain_db: f64) -> Self {
        let a = 10.0_f64.powf(gain_db / 40.0);
        let w0 = 2.0 * PI * (freq / sr as f64).clamp(0.001, 0.45);
        let alpha = w0.sin() / (2.0 * q);
        let cos_w0 = w0.cos();
        let a0 = 1.0 + alpha / a;
        Self {
            b0: (1.0 + alpha * a) / a0,
            b1: (-2.0 * cos_w0) / a0,
            b2: (1.0 - alpha * a) / a0,
            a1: (-2.0 * cos_w0) / a0,
            a2: (1.0 - alpha / a) / a0,
            x1: 0.0,
            x2: 0.0,
            y1: 0.0,
            y2: 0.0,
        }
    }

    #[inline]
    fn process(&mut self, x: f64) -> f64 {
        let y = self.b0 * x + self.b1 * self.x1 + self.b2 * self.x2
            - self.a1 * self.y1
            - self.a2 * self.y2;
        self.x2 = self.x1;
        self.x1 = x;
        self.y2 = self.y1;
        self.y1 = y;
        y
    }
}

fn filter_channel(samples: &mut [f64], mut stages: Vec<Biquad>, noise_level: f64, channel_seed: f64) {
    let mut pink_lp = 0.0_f64;
    for (i, sample) in samples.iter_mut().enumerate() {
        let mut x = *sample;
        for st in &mut stages {
            x = st.process(x);
        }
        if noise_level > 0.0 {
            let s = ((i as f64 + channel_seed) * 12.9898 + 78.233).sin() * 43758.5453;
            let white = (s - s.floor()) * 2.0 - 1.0;
            pink_lp = pink_lp * 0.92 + white * 0.08;
            x += pink_lp * noise_level;
        }
        *sample = x.clamp(-0.98, 0.98);
    }
}

/// Applies acoustic device transfer function (MacBook Pro, iPhone, AirPods, or Cafe Noise)
/// to stereo buffers for realistic speaker playback preview.
pub fn apply_speaker_profile(
    left: &mut [f64],
    right: &mut [f64],
    sample_rate: u32,
    target: SpeakerTarget,
) {
    if target == SpeakerTarget::Studio {
        return;
    }

    let build_stages = || -> (Vec<Biquad>, f64) {
        match target {
            SpeakerTarget::Studio => (Vec::new(), 0.0),
            SpeakerTarget::MacBookPro => (
                vec![
                    Biquad::highpass(sample_rate, 165.0, 0.707),
                    Biquad::peaking(sample_rate, 1180.0, 1.4, 2.5),
                    Biquad::lowpass(sample_rate, 14500.0, 0.707),
                ],
                0.0,
            ),
            SpeakerTarget::Iphone => (
                vec![
                    Biquad::highpass(sample_rate, 285.0, 0.75),
                    Biquad::peaking(sample_rate, 2350.0, 1.6, 3.8),
                    Biquad::lowpass(sample_rate, 10800.0, 0.707),
                ],
                0.0,
            ),
            SpeakerTarget::AirPods => (
                vec![
                    Biquad::peaking(sample_rate, 110.0, 0.9, 2.0),
                    Biquad::lowpass(sample_rate, 8400.0, 0.707),
                ],
                0.0,
            ),
            SpeakerTarget::CafeNoise => (
                vec![
                    Biquad::highpass(sample_rate, 275.0, 0.75),
                    Biquad::peaking(sample_rate, 2300.0, 1.5, 3.4),
                    Biquad::lowpass(sample_rate, 10500.0, 0.707),
                ],
                0.055,
            ),
        }
    };

    let (stages_l, noise_l) = build_stages();
    let (stages_r, noise_r) = build_stages();
    filter_channel(left, stages_l, noise_l, 11.0);
    filter_channel(right, stages_r, noise_r, 97.0);
}
