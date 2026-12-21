use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

use crate::math::binaural::{apply_binaural_pan, apply_coreaudio_soft_limiter};
use crate::math::din45692::{analyze_psychoacoustics, PsychoacousticMetrics};
use crate::math::erb_iso226::{check_overtone_masking, compute_iso226_gain};
use crate::math::hunt_crossley::solve_hunt_crossley_pulse;
use crate::math::mindlin_fdtd::FdtdBakeResult;
use crate::math::minnaert::synthesize_minnaert_meniscus;
use crate::math::thermoelastic::compute_mode_decay_rate;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MaterialPreset {
    pub id: String,
    pub base_freq_hz: f64,
    pub decay_ms: f64,
    pub restitution: f64,
    pub contact_time_ms: f64,
    pub minnaert_mix: f64,
    pub modal_ratios: Vec<f64>,
    pub modal_amplitudes: Vec<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SynthParams {
    pub warmth: f64,
    pub restitution: f64,
    pub plate_scale: f64,
    pub damping: f64,
    pub humanize_percent: f64,
    pub volume: f64,
    pub iso226_enabled: bool,
    pub core_audio_limiter: bool,
    pub haptic_sync_enabled: bool,
    pub haptic_offset_ms: u64,
    pub sample_rate: u32,
    pub bit_depth: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SynthesizedOutput {
    pub left: Vec<f64>,
    pub right: Vec<f64>,
    pub sample_rate: u32,
    pub window_ms: f64,
    pub metrics: PsychoacousticMetrics,
    pub erb_masking_risk: bool,
    pub min_separation_erb: f64,
}

struct MotifStep {
    offset_ms: f64,
    pitch_ratio: f64,
    velocity: f64,
    duration_scale: f64,
    pan: f64,
}

fn motif_definition(motif_id: &str) -> (f64, Vec<MotifStep>) {
    match motif_id {
        "detent" => (
            90.0,
            vec![MotifStep {
                offset_ms: 0.0,
                pitch_ratio: 1.32,
                velocity: 0.68,
                duration_scale: 0.42,
                pan: 0.08,
            }],
        ),
        "toggle_on" => (
            180.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 0.94, velocity: 0.72, duration_scale: 0.55, pan: -0.14 },
                MotifStep { offset_ms: 42.0, pitch_ratio: 1.25, velocity: 1.0, duration_scale: 0.86, pan: 0.14 },
            ],
        ),
        "toggle_off" => (
            180.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.18, velocity: 0.78, duration_scale: 0.55, pan: 0.14 },
                MotifStep { offset_ms: 44.0, pitch_ratio: 0.84, velocity: 0.86, duration_scale: 0.82, pan: -0.14 },
            ],
        ),
        "confirm" => (
            260.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.0, velocity: 0.88, duration_scale: 0.85, pan: -0.18 },
                MotifStep { offset_ms: 82.0, pitch_ratio: 1.5, velocity: 1.0, duration_scale: 1.08, pan: 0.18 },
            ],
        ),
        "error" => (
            260.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 0.78, velocity: 0.96, duration_scale: 0.72, pan: -0.12 },
                MotifStep { offset_ms: 92.0, pitch_ratio: 0.66, velocity: 0.88, duration_scale: 0.82, pan: 0.12 },
            ],
        ),
        "undo" => (
            220.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.12, velocity: 0.74, duration_scale: 0.58, pan: 0.22 },
                MotifStep { offset_ms: 56.0, pitch_ratio: 0.88, velocity: 0.82, duration_scale: 0.74, pan: -0.22 },
            ],
        ),
        "hover" => (
            80.0,
            vec![MotifStep { offset_ms: 0.0, pitch_ratio: 1.48, velocity: 0.38, duration_scale: 0.34, pan: 0.0 }],
        ),
        "complete" => (
            380.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.0, velocity: 0.78, duration_scale: 0.75, pan: -0.24 },
                MotifStep { offset_ms: 72.0, pitch_ratio: 1.25, velocity: 0.88, duration_scale: 0.85, pan: 0.0 },
                MotifStep { offset_ms: 152.0, pitch_ratio: 1.5, velocity: 1.0, duration_scale: 1.15, pan: 0.24 },
            ],
        ),
        "notify" => (
            300.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.12, velocity: 0.74, duration_scale: 0.88, pan: -0.12 },
                MotifStep { offset_ms: 95.0, pitch_ratio: 1.68, velocity: 0.92, duration_scale: 1.08, pan: 0.12 },
            ],
        ),
        "warning" => (
            280.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.06, velocity: 0.9, duration_scale: 0.65, pan: -0.16 },
                MotifStep { offset_ms: 108.0, pitch_ratio: 0.95, velocity: 0.94, duration_scale: 0.78, pan: 0.16 },
            ],
        ),
        "critical" => (
            360.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 1.18, velocity: 0.94, duration_scale: 0.5, pan: -0.2 },
                MotifStep { offset_ms: 88.0, pitch_ratio: 1.18, velocity: 0.96, duration_scale: 0.5, pan: 0.2 },
                MotifStep { offset_ms: 176.0, pitch_ratio: 0.88, velocity: 1.0, duration_scale: 0.84, pan: 0.0 },
            ],
        ),
        "refresh" => (
            280.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 0.89, velocity: 0.64, duration_scale: 0.52, pan: -0.22 },
                MotifStep { offset_ms: 54.0, pitch_ratio: 1.12, velocity: 0.78, duration_scale: 0.56, pan: 0.0 },
                MotifStep { offset_ms: 112.0, pitch_ratio: 1.41, velocity: 0.9, duration_scale: 0.84, pan: 0.22 },
            ],
        ),
        "drop" => (
            190.0,
            vec![
                MotifStep { offset_ms: 0.0, pitch_ratio: 0.82, velocity: 0.92, duration_scale: 0.9, pan: 0.0 },
                MotifStep { offset_ms: 48.0, pitch_ratio: 0.74, velocity: 0.48, duration_scale: 0.45, pan: 0.06 },
            ],
        ),
        _ => (
            140.0,
            vec![MotifStep {
                offset_ms: 0.0,
                pitch_ratio: 1.0,
                velocity: 1.0,
                duration_scale: 0.78,
                pan: 0.0,
            }],
        ),
    }
}

fn deterministic_jitter(seed: u32, percent: f64) -> f64 {
    if seed == 0 {
        return 1.0;
    }
    let x = ((seed as f64) * 12.9898 + 78.233).sin() * 43758.5453;
    let frac = x - x.floor();
    1.0 + (frac * 2.0 - 1.0) * (percent / 100.0)
}

pub fn synthesize_motif(
    material: &MaterialPreset,
    motif_id: &str,
    params: &SynthParams,
    fdtd_bake: Option<&FdtdBakeResult>,
    variation_seed: u32,
) -> SynthesizedOutput {
    let (window_ms, steps) = motif_definition(motif_id);
    let sr = params.sample_rate.max(22050);
    let total_samples = ((window_ms * sr as f64) / 1000.0).round().max(256.0) as usize;

    let mut left = vec![0.0_f64; total_samples];
    let mut right = vec![0.0_f64; total_samples];
    let mut mono = vec![0.0_f64; total_samples];

    let effective_e = params.restitution.clamp(0.08, 0.9);
    let effective_tc = material.contact_time_ms * (0.65 + (1.0 - effective_e) * 0.65);
    let base_pitch_factor = 1.0 / params.plate_scale.clamp(0.55, 1.65);
    let mut mode_freqs_for_erb = Vec::new();

    for (idx, step) in steps.iter().enumerate() {
        let start_sample = ((step.offset_ms * sr as f64) / 1000.0).round() as usize;
        let jitter = deterministic_jitter(variation_seed * 17 + idx as u32, params.humanize_percent);
        let step_freq = material.base_freq_hz * base_pitch_factor * step.pitch_ratio * jitter;
        let step_decay_ms = material.decay_ms * step.duration_scale;
        let note_len = (((step_decay_ms * 2.1 + 24.0) * sr as f64) / 1000.0).round().max(64.0) as usize;

        let excitation = solve_hunt_crossley_pulse(sr, effective_e, effective_tc * jitter, step.velocity);
        let meniscus = synthesize_minnaert_meniscus(
            sr,
            step_freq,
            step_decay_ms * 0.65,
            material.minnaert_mix * (0.5 + params.warmth * 0.5),
        );

        let mut note_mono = vec![0.0_f64; note_len];
        for (m, (&ratio, &amp)) in material
            .modal_ratios
            .iter()
            .zip(material.modal_amplitudes.iter())
            .enumerate()
        {
            let mode_freq = step_freq * ratio;
            if mode_freq >= sr as f64 * 0.45 {
                continue;
            }
            if idx == 0 && m < 5 {
                mode_freqs_for_erb.push(mode_freq);
            }
            let iso_gain = compute_iso226_gain(mode_freq, params.iso226_enabled);
            let decay_rate = compute_mode_decay_rate(mode_freq, step_decay_ms, params.warmth, params.damping);
            let mode_amp = amp * iso_gain * step.velocity;
            let omega = 2.0 * PI * mode_freq / sr as f64;
            let r = (-decay_rate / sr as f64).exp();
            let a1 = -2.0 * r * omega.cos();
            let a2 = r * r;
            let mut y1 = 0.0_f64;
            let mut y2 = 0.0_f64;

            for i in 0..note_len {
                let exc = if i < excitation.len() { excitation[i] * 0.14 } else { 0.0 };
                let y0 = exc - a1 * y1 - a2 * y2;
                y2 = y1;
                y1 = y0;
                note_mono[i] += y0 * mode_amp;
            }
        }

        for i in 0..note_len {
            if i < meniscus.len() {
                note_mono[i] += meniscus[i] * step.velocity * 0.55;
            }
            if let Some(bake) = fdtd_bake {
                if i < bake.impulse_left.len() {
                    let avg = 0.5 * (bake.impulse_left[i] + bake.impulse_right[i]);
                    note_mono[i] = note_mono[i] * 0.72 + avg * step.velocity * 0.28;
                }
            }
        }

        let (pan_l, pan_r) = apply_binaural_pan(&note_mono, sr, step.pan);
        for i in 0..note_len {
            let dst = start_sample + i;
            if dst >= total_samples {
                break;
            }
            left[dst] += pan_l[i] * params.volume;
            right[dst] += pan_r[i] * params.volume;
        }
    }

    let dc_r = 1.0 - (2.0 * PI * 28.0) / sr as f64;
    let mut prev_in_l = 0.0_f64;
    let mut prev_out_l = 0.0_f64;
    let mut prev_in_r = 0.0_f64;
    let mut prev_out_r = 0.0_f64;
    for i in 0..total_samples {
        let cur_l = left[i];
        let cur_r = right[i];
        prev_out_l = cur_l - prev_in_l + dc_r * prev_out_l;
        prev_out_r = cur_r - prev_in_r + dc_r * prev_out_r;
        prev_in_l = cur_l;
        prev_in_r = cur_r;
        left[i] = prev_out_l;
        right[i] = prev_out_r;
    }

    let mut peak = 1e-6_f64;
    for i in 0..total_samples {
        peak = peak.max(left[i].abs()).max(right[i].abs());
    }
    let target_peak = (params.volume * 1.15).clamp(0.15, 0.92);
    if peak > 1e-5 {
        let scale = target_peak / peak;
        for i in 0..total_samples {
            left[i] *= scale;
            right[i] *= scale;
        }
    }

    apply_coreaudio_soft_limiter(&mut left, &mut right, params.core_audio_limiter, 0.94);
    for i in 0..total_samples {
        mono[i] = 0.5 * (left[i] + right[i]);
    }

    let metrics = analyze_psychoacoustics(&mono, sr, effective_e);
    let (erb_masking_risk, min_separation_erb) = check_overtone_masking(&mode_freqs_for_erb);

    SynthesizedOutput {
        left,
        right,
        sample_rate: sr,
        window_ms,
        metrics,
        erb_masking_risk,
        min_separation_erb: (min_separation_erb * 100.0).round() / 100.0,
    }
}
