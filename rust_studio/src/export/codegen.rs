use crate::audio::synth::SynthParams;
use crate::export::ahap::generate_ahap_json;
use crate::tokens::materials::MaterialPreset;
use crate::tokens::motifs::EARCON_MOTIFS;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CodegenTarget {
    Swift,
    Kotlin,
    TypeScript,
    Json,
    Ahap,
}

impl CodegenTarget {
    pub fn label(self) -> &'static str {
        match self {
            Self::Swift => "Swift",
            Self::Kotlin => "Kotlin",
            Self::TypeScript => "TS",
            Self::Json => "JSON",
            Self::Ahap => "AHAP",
        }
    }
    pub fn filename(self) -> &'static str {
        match self {
            Self::Swift => "FormaSounds.swift",
            Self::Kotlin => "FormaSounds.kt",
            Self::TypeScript => "formaSounds.ts",
            Self::Json => "SoundManifest.json",
            Self::Ahap => "forma_haptic.ahap",
        }
    }
}

pub fn generate_integration_code(
    target: CodegenTarget,
    material: &MaterialPreset,
    params: &SynthParams,
    ext: &str,
    active_motif_id: &str,
) -> String {
    let prefix = material.id;
    let haptic_ms = if params.haptic_sync_enabled {
        params.haptic_offset_ms
    } else {
        0
    };
    let active_motif = EARCON_MOTIFS
        .iter()
        .find(|m| m.id == active_motif_id)
        .unwrap_or(&EARCON_MOTIFS[0]);

    match target {
        CodegenTarget::Ahap => generate_ahap_json(material, active_motif, params),
        CodegenTarget::Json => {
            let items: Vec<_> = EARCON_MOTIFS
                .iter()
                .map(|m| {
                    serde_json::json!({
                        "id": m.id,
                        "file": format!("{}_{}.{}", prefix, m.id, ext),
                        "ahapFile": format!("{}_{}.ahap", prefix, m.id),
                        "windowMs": m.window_ms
                    })
                })
                .collect();
            serde_json::to_string_pretty(&serde_json::json!({
                "materialId": material.id,
                "materialName": material.name,
                "sampleRate": params.sample_rate,
                "bitDepth": params.bit_depth,
                "format": ext,
                "iso226": params.iso226_enabled,
                "hapticOffsetMs": haptic_ms,
                "motifs": items
            }))
            .unwrap_or_default()
        }
        CodegenTarget::Swift => {
            let cases: String = EARCON_MOTIFS
                .iter()
                .map(|m| format!("    case {} = \"{}_{}.{}\"", m.id, prefix, m.id, ext))
                .collect::<Vec<_>>()
                .join("\n");
            format!(
                "import AVFoundation\nimport AppKit\n\npublic enum FormaSoundEvent: String, CaseIterable {{\n{}\n}}\n\npublic final class FormaSoundPlayer {{\n    public static let hapticOffsetMs: Double = {}\n    public func play(_ event: FormaSoundEvent) {{\n        NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)\n        DispatchQueue.main.asyncAfter(deadline: .now() + Self.hapticOffsetMs / 1000.0) {{\n            guard let url = Bundle.main.url(forResource: event.rawValue, withExtension: nil) else {{ return }}\n            let p = try? AVAudioPlayer(contentsOf: url)\n            p?.volume = {:.2}\n            p?.play()\n        }}\n    }}\n}}",
                cases, haptic_ms, params.volume
            )
        }
        CodegenTarget::Kotlin => {
            let entries: String = EARCON_MOTIFS
                .iter()
                .map(|m| format!("    {}(\"{}_{}.{}\"),", m.id.to_uppercase(), prefix, m.id, ext))
                .collect::<Vec<_>>()
                .join("\n");
            format!(
                "package io.forma.acoustics\n\nenum class FormaSoundEvent(val assetName: String) {{\n{}\n}}",
                entries
            )
        }
        CodegenTarget::TypeScript => {
            let entries: String = EARCON_MOTIFS
                .iter()
                .map(|m| format!("  {}: '{}_{}.{}',", m.id, prefix, m.id, ext))
                .collect::<Vec<_>>()
                .join("\n");
            format!("export const FORMA_SOUNDS = {{\n{}\n}} as const;", entries)
        }
    }
}
