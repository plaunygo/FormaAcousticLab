pub mod audio;
pub mod export;
pub mod macos;
pub mod math;

use audio::rodio_engine::{active_coreaudio_device_name, play_stereo_via_rodio};
use audio::synth::{synthesize_motif, MaterialPreset, SynthParams, SynthesizedOutput};
use export::wav_caf::{write_caf_file, write_wav_file};
use macos::haptics::trigger_force_touch_haptic;
use math::mindlin_fdtd::{bake_mindlin_reissner_plate, FdtdBakeResult};
use std::path::PathBuf;
use std::thread;
use std::time::Duration;

#[tauri::command]
fn get_audio_environment() -> serde_json::Value {
    serde_json::json!({
        "os": std::env::consts::OS,
        "device": active_coreaudio_device_name(),
        "hapticsSupported": cfg!(target_os = "macos"),
    })
}

#[tauri::command]
fn bake_fdtd_material(
    sample_rate: u32,
    base_freq_hz: f64,
    plate_scale: f64,
    warmth: f64,
    damping: f64,
) -> FdtdBakeResult {
    bake_mindlin_reissner_plate(sample_rate, base_freq_hz, plate_scale, warmth, damping, 140.0)
}

#[tauri::command]
fn play_synthesized_motif(
    material: MaterialPreset,
    motif_id: String,
    params: SynthParams,
    fdtd_bake: Option<FdtdBakeResult>,
) -> Result<SynthesizedOutput, String> {
    let result = synthesize_motif(&material, &motif_id, &params, fdtd_bake.as_ref(), 0);

    if params.haptic_sync_enabled {
        trigger_force_touch_haptic(&motif_id);
        if params.haptic_offset_ms > 0 {
            thread::sleep(Duration::from_millis(params.haptic_offset_ms));
        }
    }

    play_stereo_via_rodio(result.left.clone(), result.right.clone(), result.sample_rate)?;
    Ok(result)
}

#[tauri::command]
fn export_motif_bundle(
    output_dir: String,
    material: MaterialPreset,
    params: SynthParams,
    fdtd_bake: Option<FdtdBakeResult>,
    include_caf: bool,
    code_target: String,
    code_contents: String,
) -> Result<Vec<String>, String> {
    let dir = PathBuf::from(output_dir);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut written = Vec::new();
    let motif_ids = ["click", "detent", "toggle_on", "toggle_off", "confirm", "error", "undo"];

    for motif_id in motif_ids {
        let out = synthesize_motif(&material, motif_id, &params, fdtd_bake.as_ref(), 0);
        let wav_path = dir.join(format!("{}_{}.wav", material.id, motif_id));
        write_wav_file(&wav_path, &out.left, &out.right, out.sample_rate, params.bit_depth)?;
        written.push(wav_path.to_string_lossy().to_string());

        if include_caf {
            let caf_path = dir.join(format!("{}_{}.caf", material.id, motif_id));
            write_caf_file(&caf_path, &out.left, &out.right, out.sample_rate, params.bit_depth)?;
            written.push(caf_path.to_string_lossy().to_string());
        }
    }

    let code_filename = match code_target.as_str() {
        "swift" => "FormaSounds.swift",
        "kotlin" => "FormaSounds.kt",
        "typescript" => "formaSounds.ts",
        _ => "SoundManifest.json",
    };
    let code_path = dir.join(code_filename);
    std::fs::write(&code_path, code_contents).map_err(|e| e.to_string())?;
    written.push(code_path.to_string_lossy().to_string());

    Ok(written)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_audio_environment,
            bake_fdtd_material,
            play_synthesized_motif,
            export_motif_bundle
        ])
        .run(tauri::generate_context!())
        .expect("error while running Forma Acoustic Lab");
}
