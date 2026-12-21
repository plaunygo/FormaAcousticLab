use crate::audio::synth::SynthParams;
use crate::tokens::materials::MaterialPreset;
use crate::tokens::motifs::EarconMotif;

/// Generates an Apple CoreHaptics (.ahap) JSON pattern synchronized to the motif's
/// Hunt-Crossley restitution, thermoelastic warmth, and multi-step envelope.
pub fn generate_ahap_json(
    material: &MaterialPreset,
    motif: &EarconMotif,
    params: &SynthParams,
) -> String {
    let sharpness_param = (1.0 - params.warmth * 0.55 + params.restitution * 0.45).clamp(0.15, 0.95);
    let mut pattern_events = Vec::new();

    for step in motif.steps {
        let time_sec = (step.offset_ms / 1000.0 * 1000.0).round() / 1000.0;
        let intensity = (step.velocity * (0.65 + params.restitution * 0.35)).clamp(0.2, 1.0);
        pattern_events.push(serde_json::json!({
            "Event": {
                "Time": time_sec,
                "EventType": "HapticTransient",
                "EventParameters": [
                    { "ParameterID": "HapticIntensity", "ParameterValue": (intensity * 100.0).round() / 100.0 },
                    { "ParameterID": "HapticSharpness", "ParameterValue": (sharpness_param * 100.0).round() / 100.0 }
                ]
            }
        }));

        if material.decay_ms * step.duration_scale > 75.0 {
            let tail_dur = ((material.decay_ms * step.duration_scale * 0.45) / 1000.0).clamp(0.03, 0.14);
            pattern_events.push(serde_json::json!({
                "Event": {
                    "Time": time_sec + 0.004,
                    "EventType": "HapticContinuous",
                    "EventDuration": (tail_dur * 1000.0).round() / 1000.0,
                    "EventParameters": [
                        { "ParameterID": "HapticIntensity", "ParameterValue": (intensity * 0.32 * 100.0).round() / 100.0 },
                        { "ParameterID": "HapticSharpness", "ParameterValue": (sharpness_param * 0.4 * 100.0).round() / 100.0 }
                    ]
                }
            }));
        }
    }

    serde_json::to_string_pretty(&serde_json::json!({
        "Version": 1.0,
        "Metadata": {
            "Project": "Forma Acoustic Lab",
            "Material": material.id,
            "Motif": motif.id
        },
        "Pattern": pattern_events
    }))
    .unwrap_or_default()
}
