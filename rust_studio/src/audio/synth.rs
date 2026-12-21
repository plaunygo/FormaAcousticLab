use std::f64::consts::PI;

use crate::math::bessel_doublet::synthesize_bessel_doublet;
use crate::math::binaural::{apply_binaural_pan, apply_coreaudio_soft_limiter};
use crate::math::din45692::{analyze_psychoacoustics, PsychoacousticMetrics};
use crate::math::erb_iso226::{check_overtone_masking, compute_iso226_gain};
use crate::math::helmholtz_cavity::synthesize_helmholtz_cavity;
use crate::math::hunt_crossley::solve_hunt_crossley_pulse;
use crate::math::mindlin_fdtd::FdtdBakeResult;
use crate::math::minnaert::synthesize_minnaert_meniscus;
use crate::math::plate_strike::compute_plate_strike;
use crate::math::speaker_profile::apply_speaker_profile;
use crate::math::stick_slip::synthesize_stick_slip_friction;
use crate::math::thermoelastic::compute_mode_decay_rate;
use crate::math::waveguide_string::synthesize_waveguide_string;
use crate::tokens::materials::MaterialPreset;
use crate::tokens::motifs::EARCON_MOTIFS;
use crate::tokens::speaker::SpeakerTarget;

#[derive(Debug, Clone)]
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
    pub strike_x: f64,
    pub strike_y: f64,
    pub speaker_target: SpeakerTarget,
}

impl Default for SynthParams {
    fn default() -> Self {
        Self {
            warmth: 0.88,
            restitution: 0.27,
            plate_scale: 1.0,
            damping: 0.72,
            humanize_percent: 2.0,
            volume: 0.48,
            iso226_enabled: true,
            core_audio_limiter: true,
            haptic_sync_enabled: true,
            haptic_offset_ms: 4,
            sample_rate: 44100,
            bit_depth: 16,
            strike_x: 0.5,
            strike_y: 0.5,
            speaker_target: SpeakerTarget::Studio,
        }
    }
}

#[derive(Debug, Clone)]
pub struct SynthesizedMotif {
    pub left: Vec<f64>,
    pub right: Vec<f64>,
    pub mono: Vec<f64>,
    pub sample_rate: u32,
    pub window_ms: f64,
    pub note_markers_ms: Vec<f64>,
    pub metrics: PsychoacousticMetrics,
    pub erb_masking_risk: bool,
    pub min_separation_erb: f64,
    pub effective_restitution: f64,
    pub effective_contact_time_ms: f64,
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
) -> SynthesizedMotif {
    let motif = EARCON_MOTIFS
        .iter()
        .find(|m| m.id == motif_id)
        .unwrap_or(&EARCON_MOTIFS[0]);

    let sr = params.sample_rate.max(22050);
    let total_samples = ((motif.window_ms * sr as f64) / 1000.0).round().max(256.0) as usize;

    let mut left = vec![0.0_f64; total_samples];
    let mut right = vec![0.0_f64; total_samples];
    let mut mono = vec![0.0_f64; total_samples];

    let effective_e = params.restitution.clamp(0.08, 0.9);
    let effective_tc = material.contact_time_ms * (0.65 + (1.0 - effective_e) * 0.65);
    let base_pitch_factor = 1.0 / params.plate_scale.clamp(0.55, 1.65);
    let strike = compute_plate_strike(params.strike_x, params.strike_y);
    let mut mode_freqs_for_erb = Vec::new();
    let mut note_markers_ms = Vec::new();

    for (idx, step) in motif.steps.iter().enumerate() {
        note_markers_ms.push(step.offset_ms);
        let start_sample = ((step.offset_ms * sr as f64) / 1000.0).round() as usize;
        let jitter = deterministic_jitter(variation_seed * 17 + idx as u32, params.humanize_percent);
        let step_freq = material.base_freq_hz * base_pitch_factor * step.pitch_ratio * jitter;
        let step_decay_ms = material.decay_ms * step.duration_scale;
        let note_len = (((step_decay_ms * 2.1 + 24.0) * sr as f64) / 1000.0)
            .round()
            .max(64.0) as usize;

        let excitation = solve_hunt_crossley_pulse(sr, effective_e, effective_tc * jitter, step.velocity);
        let meniscus = synthesize_minnaert_meniscus(
            sr,
            step_freq,
            step_decay_ms * 0.65,
            material.minnaert_mix * (0.5 + params.warmth * 0.5),
        );
        let waveguide = synthesize_waveguide_string(
            sr,
            step_freq,
            step_decay_ms * 1.4,
            params.damping,
            &excitation,
            material.waveguide_mix,
        );
        let helmholtz = synthesize_helmholtz_cavity(
            sr,
            step_freq * 0.88,
            step_decay_ms * 0.9,
            material.helmholtz_mix * strike.fundamental_gain,
        );
        let stick_slip = synthesize_stick_slip_friction(
            sr,
            step_freq,
            step_decay_ms * 0.55,
            material.stick_slip_mix,
        );
        let doublet = synthesize_bessel_doublet(
            sr,
            step_freq,
            step_decay_ms * 1.35,
            2.2,
            material.doublet_mix * strike.doublet_gain,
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
            let strike_weight = if m == 0 {
                strike.fundamental_gain
            } else {
                strike.overtone_gain
            };
            let mode_amp = amp * iso_gain * step.velocity * strike_weight;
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
            if i < waveguide.len() {
                note_mono[i] += waveguide[i] * step.velocity;
            }
            if i < helmholtz.len() {
                note_mono[i] += helmholtz[i] * step.velocity;
            }
            if i < stick_slip.len() {
                note_mono[i] += stick_slip[i] * step.velocity;
            }
            if i < doublet.len() {
                note_mono[i] += doublet[i] * step.velocity;
            }
            if let Some(bake) = fdtd_bake {
                if i < bake.impulse_left.len() {
                    let avg = 0.5 * (bake.impulse_left[i] + bake.impulse_right[i]);
                    note_mono[i] = note_mono[i] * 0.72 + avg * step.velocity * 0.28;
                }
            }
        }

        let combined_pan = (step.pan + strike.pan_offset).clamp(-0.95, 0.95);
        let (pan_l, pan_r) = apply_binaural_pan(&note_mono, sr, combined_pan);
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
    apply_speaker_profile(&mut left, &mut right, sr, params.speaker_target);

    for i in 0..total_samples {
        mono[i] = 0.5 * (left[i] + right[i]);
    }

    let metrics = analyze_psychoacoustics(&mono, sr, effective_e);
    let (erb_masking_risk, min_separation_erb) = check_overtone_masking(&mode_freqs_for_erb);

    SynthesizedMotif {
        left,
        right,
        mono,
        sample_rate: sr,
        window_ms: motif.window_ms,
        note_markers_ms,
        metrics,
        erb_masking_risk,
        min_separation_erb: (min_separation_erb * 100.0).round() / 100.0,
        effective_restitution: (effective_e * 100.0).round() / 100.0,
        effective_contact_time_ms: (effective_tc * 10.0).round() / 10.0,
    }
}

/// Synthesizes short tactile Stribeck stick-slip micro-grain while dragging across the 2D plate pad.
pub fn synthesize_drag_scrub(
    material: &MaterialPreset,
    params: &SynthParams,
    speed_norm: f64,
    strike_x: f64,
) -> (Vec<f64>, Vec<f64>) {
    let sr = params.sample_rate.max(22050);
    let pitch = material.base_freq_hz * (0.7 + speed_norm.clamp(0.0, 1.0) * 0.85);
    let amount = (0.35 + material.stick_slip_mix * 0.8).clamp(0.25, 1.0);
    let mut mono = synthesize_stick_slip_friction(sr, pitch, 34.0, amount);
    let scale = params.volume * (0.35 + speed_norm.clamp(0.0, 1.0) * 0.45);
    for s in &mut mono {
        *s *= scale;
    }
    let pan = ((strike_x - 0.5) * 1.2).clamp(-0.6, 0.6);
    apply_binaural_pan(&mono, sr, pan)
}
