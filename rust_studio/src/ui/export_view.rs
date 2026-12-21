use egui::{Frame, RichText, Rounding, ScrollArea, Stroke, Vec2};

use crate::audio::synth::{synthesize_motif, SynthParams};
use crate::export::ahap::generate_ahap_json;
use crate::export::codegen::{generate_integration_code, CodegenTarget};
use crate::export::wav_caf::{write_caf_file, write_wav_file};
use crate::math::mindlin_fdtd::FdtdBakeResult;
use crate::tokens::materials::MaterialPreset;
use crate::tokens::motifs::EARCON_MOTIFS;
use crate::tokens::palette::{
    BORDER_ACTIVE, BORDER_HAIRLINE, INK_MUTED, INK_ON_DARK, INK_PRIMARY, RADIUS_BTN, RADIUS_INNER,
    RADIUS_OUTER, SCOPE_BG, SURFACE_ACTIVE, SURFACE_BG, SURFACE_SUBTLE,
};
use crate::tokens::speaker::SpeakerTarget;

pub struct ExportViewState {
    pub use_caf: bool,
    pub include_ahap: bool,
    pub code_target: CodegenTarget,
    pub humanize_variations: u32,
    pub status_message: Option<String>,
}

impl Default for ExportViewState {
    fn default() -> Self {
        Self {
            use_caf: false,
            include_ahap: true,
            code_target: CodegenTarget::Swift,
            humanize_variations: 1,
            status_message: None,
        }
    }
}

pub fn draw_export_view(
    ui: &mut egui::Ui,
    material: &MaterialPreset,
    params: &mut SynthParams,
    fdtd_bake: Option<&FdtdBakeResult>,
    active_motif_id: &str,
    state: &mut ExportViewState,
) {
    let ext = if state.use_caf { "caf" } else { "wav" };
    let code_str =
        generate_integration_code(state.code_target, material, params, ext, active_motif_id);

    ui.columns(2, |cols| {
        Frame::none()
            .fill(SURFACE_BG)
            .stroke(Stroke::new(1.0_f32, BORDER_HAIRLINE))
            .rounding(Rounding::same(RADIUS_OUTER))
            .inner_margin(egui::Margin::same(16.0))
            .show(&mut cols[0], |ui| {
                ui.vertical(|ui| {
                    ui.label(
                        RichText::new("Параметры пакета WAV / CAF / AHAP")
                            .size(16.0)
                            .strong()
                            .color(INK_PRIMARY),
                    );
                    ui.label(
                        RichText::new(format!(
                            "Профиль: {} · {} мотивов · Прямой бинарный экспорт (ровная АЧХ)",
                            material.name,
                            EARCON_MOTIFS.len()
                        ))
                        .size(12.0)
                        .color(INK_MUTED),
                    );
                    ui.add_space(10.0);

                    ui.horizontal(|ui| {
                        if ui.selectable_label(!state.use_caf, "RIFF WAV").clicked() {
                            state.use_caf = false;
                        }
                        if ui
                            .selectable_label(state.use_caf, "Apple CAF (macOS / iOS)")
                            .clicked()
                        {
                            state.use_caf = true;
                        }
                    });

                    ui.add_space(8.0);
                    ui.horizontal(|ui| {
                        ui.label("Частота:");
                        for sr in [44100u32, 48000, 96000] {
                            if ui
                                .selectable_label(params.sample_rate == sr, format!("{} Гц", sr))
                                .clicked()
                            {
                                params.sample_rate = sr;
                            }
                        }
                    });
                    ui.horizontal(|ui| {
                        ui.label("Разрядность:");
                        for bits in [16u16, 24] {
                            if ui
                                .selectable_label(params.bit_depth == bits, format!("{}-bit", bits))
                                .clicked()
                            {
                                params.bit_depth = bits;
                            }
                        }
                    });

                    ui.add_space(6.0);
                    ui.checkbox(
                        &mut state.include_ahap,
                        "Включить паттерны Apple CoreHaptics (.ahap)",
                    );
                    ui.add(
                        egui::Slider::new(&mut state.humanize_variations, 1..=4)
                            .text("Вариации Round-Robin"),
                    );
                    ui.add_space(12.0);

                    let export_btn = egui::Button::new(
                        RichText::new(format!(
                            "Экспортировать весь пакет ({}) + код в папку...",
                            ext.to_uppercase()
                        ))
                        .size(13.0)
                        .color(INK_ON_DARK),
                    )
                    .fill(SURFACE_ACTIVE)
                    .rounding(Rounding::same(RADIUS_BTN))
                    .min_size(Vec2::new(ui.available_width(), 42.0));

                    if ui.add(export_btn).clicked() {
                        if let Some(folder) = rfd::FileDialog::new().pick_folder() {
                            let mut export_params = params.clone();
                            export_params.speaker_target = SpeakerTarget::Studio;

                            let mut count = 0usize;
                            let mut ahap_count = 0usize;
                            for motif in EARCON_MOTIFS {
                                for v in 0..state.humanize_variations {
                                    let synth = synthesize_motif(
                                        material,
                                        motif.id,
                                        &export_params,
                                        fdtd_bake,
                                        v,
                                    );
                                    let suffix = if state.humanize_variations > 1 {
                                        format!("_v{}", v + 1)
                                    } else {
                                        String::new()
                                    };
                                    let path = folder.join(format!(
                                        "{}_{}{}.{}",
                                        material.id, motif.id, suffix, ext
                                    ));
                                    let res = if state.use_caf {
                                        write_caf_file(
                                            &path,
                                            &synth.left,
                                            &synth.right,
                                            synth.sample_rate,
                                            export_params.bit_depth,
                                        )
                                    } else {
                                        write_wav_file(
                                            &path,
                                            &synth.left,
                                            &synth.right,
                                            synth.sample_rate,
                                            export_params.bit_depth,
                                        )
                                    };
                                    if res.is_ok() {
                                        count += 1;
                                    }
                                }

                                if state.include_ahap {
                                    let ahap_path =
                                        folder.join(format!("{}_{}.ahap", material.id, motif.id));
                                    let ahap_json =
                                        generate_ahap_json(material, motif, &export_params);
                                    if std::fs::write(&ahap_path, ahap_json).is_ok() {
                                        ahap_count += 1;
                                    }
                                }
                            }
                            let code_path = folder.join(state.code_target.filename());
                            let _ = std::fs::write(&code_path, &code_str);
                            state.status_message = Some(format!(
                                "Сохранено {} аудио, {} .ahap и {} в {}",
                                count,
                                ahap_count,
                                state.code_target.filename(),
                                folder.display()
                            ));
                        }
                    }

                    if let Some(msg) = &state.status_message {
                        ui.add_space(8.0);
                        ui.label(RichText::new(msg).size(12.0).color(BORDER_ACTIVE));
                    }
                });
            });

        Frame::none()
            .fill(SURFACE_BG)
            .stroke(Stroke::new(1.0_f32, BORDER_HAIRLINE))
            .rounding(Rounding::same(RADIUS_OUTER))
            .inner_margin(egui::Margin::same(16.0))
            .show(&mut cols[1], |ui| {
                ui.vertical(|ui| {
                    ui.horizontal_wrapped(|ui| {
                        ui.label(
                            RichText::new("Код-обёртка и .ahap")
                                .size(16.0)
                                .strong()
                                .color(INK_PRIMARY),
                        );
                        ui.add_space(12.0);
                        for target in [
                            CodegenTarget::Swift,
                            CodegenTarget::Kotlin,
                            CodegenTarget::TypeScript,
                            CodegenTarget::Json,
                            CodegenTarget::Ahap,
                        ] {
                            if ui
                                .selectable_label(state.code_target == target, target.label())
                                .clicked()
                            {
                                state.code_target = target;
                            }
                        }
                    });
                    ui.add_space(8.0);
                    Frame::none()
                        .fill(SCOPE_BG)
                        .rounding(Rounding::same(RADIUS_INNER))
                        .inner_margin(egui::Margin::same(12.0))
                        .show(ui, |ui| {
                            ScrollArea::vertical().max_height(380.0).show(ui, |ui| {
                                ui.add(
                                    egui::TextEdit::multiline(&mut code_str.as_str())
                                        .font(egui::TextStyle::Monospace)
                                        .text_color(INK_ON_DARK)
                                        .desired_width(f32::INFINITY),
                                );
                            });
                        });
                });
            });
    });
    let _ = SURFACE_SUBTLE;
}
