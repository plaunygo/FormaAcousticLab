use eframe::egui;
use egui::{CursorIcon, Frame, RichText, Rounding, ScrollArea, Stroke};
use std::time::Instant;

use crate::audio::rodio_engine::RodioAudioEngine;
use crate::audio::synth::{synthesize_drag_scrub, synthesize_motif, SynthParams, SynthesizedMotif};
use crate::export::ahap::generate_ahap_json;
use crate::export::wav_caf::write_wav_file;
use crate::macos::haptics::trigger_force_touch_haptic;
use crate::math::mindlin_fdtd::{bake_mindlin_reissner_plate, FdtdBakeResult};
use crate::tokens::materials::{all_materials, MaterialCategory, MaterialPreset};
use crate::tokens::motifs::EARCON_MOTIFS;
use crate::tokens::palette::{
    BORDER_ACTIVE, BORDER_HAIRLINE, CANVAS_BG, INK_MUTED, INK_ON_DARK, INK_ON_DARK_MUTED,
    INK_PRIMARY, INK_SECONDARY, RADIUS_BTN, RADIUS_INNER, RADIUS_OUTER, SURFACE_ACTIVE, SURFACE_BG,
    SURFACE_SUBTLE,
};
use crate::tokens::speaker::SpeakerTarget;
use crate::ui::export_view::{draw_export_view, ExportViewState};
use crate::ui::metrics::draw_metrics_grid;
use crate::ui::oscilloscope::draw_oscilloscope;
use crate::ui::sidebar::draw_sidebar;
use crate::ui::spectrum_view::draw_bark_spectrum;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum AppTab {
    Studio,
    Export,
}

pub struct FormaStudioApp {
    materials: Vec<MaterialPreset>,
    active_category: MaterialCategory,
    selected_material_id: String,
    active_motif_id: String,
    params: SynthParams,
    fdtd_bake: Option<FdtdBakeResult>,
    synthesized: SynthesizedMotif,
    audio: RodioAudioEngine,
    active_tab: AppTab,
    export_state: ExportViewState,
    status_toast: Option<String>,
    variation_seed: u32,
    auto_round_robin: bool,
    last_scrub_at: Instant,
}

impl FormaStudioApp {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        let mut visuals = egui::Visuals::light();
        visuals.window_fill = CANVAS_BG;
        visuals.panel_fill = CANVAS_BG;
        cc.egui_ctx.set_visuals(visuals);

        let materials = all_materials();
        let first = &materials[0];
        let params = SynthParams {
            warmth: first.thermoelastic_factor,
            restitution: first.restitution,
            ..SynthParams::default()
        };
        let synthesized = synthesize_motif(first, "confirm", &params, None, 0);
        let audio = RodioAudioEngine::new();

        Self {
            selected_material_id: first.id.to_string(),
            active_category: first.category,
            materials,
            active_motif_id: "confirm".to_string(),
            params,
            fdtd_bake: None,
            synthesized,
            audio,
            active_tab: AppTab::Studio,
            export_state: ExportViewState::default(),
            status_toast: None,
            variation_seed: 0,
            auto_round_robin: false,
            last_scrub_at: Instant::now(),
        }
    }

    fn current_material(&self) -> &MaterialPreset {
        self.materials
            .iter()
            .find(|m| m.id == self.selected_material_id)
            .unwrap_or(&self.materials[0])
    }

    fn resynthesize(&mut self, play_sound: bool) {
        if play_sound && self.auto_round_robin {
            self.variation_seed = (self.variation_seed + 1) % 4;
        }
        let mat = self.current_material().clone();
        self.synthesized = synthesize_motif(
            &mat,
            &self.active_motif_id,
            &self.params,
            self.fdtd_bake.as_ref(),
            self.variation_seed,
        );
        if play_sound {
            let delay = if self.params.haptic_sync_enabled {
                trigger_force_touch_haptic(&self.active_motif_id);
                self.params.haptic_offset_ms
            } else {
                0
            };
            self.audio.play(
                self.synthesized.left.clone(),
                self.synthesized.right.clone(),
                self.synthesized.sample_rate,
                delay,
            );
        }
    }
}

impl eframe::App for FormaStudioApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        if !ctx.wants_keyboard_input() {
            if ctx.input(|i| i.key_pressed(egui::Key::Space)) {
                self.resynthesize(true);
            }
            if ctx.input(|i| i.modifiers.command && i.key_pressed(egui::Key::E)) {
                self.active_tab = AppTab::Export;
            }
        }

        egui::TopBottomPanel::top("top_bar")
            .frame(
                Frame::none()
                    .fill(SURFACE_BG)
                    .stroke(Stroke::new(1.0_f32, BORDER_HAIRLINE))
                    .inner_margin(egui::Margin::symmetric(20.0, 10.0)),
            )
            .show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.label(
                        RichText::new("Forma Acoustic Lab")
                            .size(17.0)
                            .strong()
                            .color(INK_PRIMARY),
                    );
                    ui.add_space(24.0);
                    if ui
                        .selectable_label(self.active_tab == AppTab::Studio, "Синтез и мотивы")
                        .clicked()
                    {
                        self.active_tab = AppTab::Studio;
                    }
                    if ui
                        .selectable_label(self.active_tab == AppTab::Export, "Пакетный экспорт")
                        .clicked()
                    {
                        self.active_tab = AppTab::Export;
                    }

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let cta =
                            egui::Button::new(RichText::new("Экспорт пакета").color(INK_ON_DARK))
                                .fill(SURFACE_ACTIVE)
                                .rounding(Rounding::same(RADIUS_BTN));
                        if ui
                            .add(cta)
                            .on_hover_cursor(CursorIcon::PointingHand)
                            .clicked()
                        {
                            self.active_tab = AppTab::Export;
                        }
                        ui.add_space(12.0);
                        ui.label(
                            RichText::new(format!("CoreAudio: {}", self.audio.device_name))
                                .size(11.5)
                                .color(INK_MUTED),
                        );
                    });
                });
            });

        if self.active_tab == AppTab::Studio {
            egui::SidePanel::left("sidebar_panel")
                .resizable(false)
                .exact_width(356.0)
                .frame(
                    Frame::none()
                        .fill(SURFACE_BG)
                        .stroke(Stroke::new(1.0_f32, BORDER_HAIRLINE))
                        .inner_margin(egui::Margin::same(14.0)),
                )
                .show(ctx, |ui| {
                    ScrollArea::vertical().show(ui, |ui| {
                        let actions = draw_sidebar(
                            ui,
                            &self.materials,
                            &mut self.active_category,
                            &self.selected_material_id,
                            &mut self.params,
                            self.fdtd_bake.as_ref(),
                        );

                        if let Some(id) = actions.selected_material_id {
                            self.selected_material_id = id;
                            self.fdtd_bake = None;
                            let mat = self.current_material().clone();
                            self.params.restitution = mat.restitution;
                            self.params.warmth = mat.thermoelastic_factor;
                            self.resynthesize(true);
                        } else if actions.bake_fdtd {
                            let mat = self.current_material().clone();
                            self.fdtd_bake = Some(bake_mindlin_reissner_plate(
                                self.params.sample_rate,
                                mat.base_freq_hz,
                                self.params.plate_scale,
                                self.params.warmth,
                                self.params.damping,
                                140.0,
                            ));
                            self.resynthesize(true);
                        } else if let Some(speed) = actions.drag_scrub_speed {
                            self.resynthesize(false);
                            if self.last_scrub_at.elapsed().as_millis() >= 55 {
                                self.last_scrub_at = Instant::now();
                                let mat = self.current_material().clone();
                                let (l, r) = synthesize_drag_scrub(
                                    &mat,
                                    &self.params,
                                    speed,
                                    self.params.strike_x,
                                );
                                self.audio.play(l, r, self.params.sample_rate, 0);
                            }
                        } else if actions.plate_clicked {
                            self.resynthesize(true);
                        } else if actions.params_changed {
                            self.resynthesize(false);
                        }
                    });
                });
        }

        egui::CentralPanel::default()
            .frame(Frame::none().fill(CANVAS_BG).inner_margin(egui::Margin::same(16.0)))
            .show(ctx, |ui| {
                ScrollArea::vertical().show(ui, |ui| {
                    if self.active_tab == AppTab::Export {
                        let mat = self.current_material().clone();
                        draw_export_view(
                            ui,
                            &mat,
                            &mut self.params,
                            self.fdtd_bake.as_ref(),
                            &self.active_motif_id,
                            &mut self.export_state,
                        );
                        return;
                    }

                    Frame::none()
                        .fill(SURFACE_BG)
                        .stroke(Stroke::new(1.0_f32, BORDER_HAIRLINE))
                        .rounding(Rounding::same(RADIUS_OUTER))
                        .inner_margin(egui::Margin::same(18.0))
                        .show(ui, |ui| {
                            ui.vertical(|ui| {
                                ui.set_width(ui.available_width());
                                let mat = self.current_material().clone();

                                ui.horizontal(|ui| {
                                    ui.label(
                                        RichText::new("Осциллограмма, спектр Bark и 14 мотивов UI")
                                            .size(16.0)
                                            .strong()
                                            .color(INK_PRIMARY),
                                    );
                                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                        let mut vol_pct = (self.params.volume * 100.0).round();
                                        if ui
                                            .add(
                                                egui::Slider::new(&mut vol_pct, 10.0..=100.0)
                                                    .suffix("%")
                                                    .text("Громкость"),
                                            )
                                            .changed()
                                        {
                                            self.params.volume = vol_pct / 100.0;
                                            self.resynthesize(false);
                                        }
                                        if ui
                                            .checkbox(&mut self.params.iso226_enabled, "ISO 226")
                                            .changed()
                                        {
                                            self.resynthesize(false);
                                        }
                                    });
                                });

                                ui.add_space(4.0);
                                ui.horizontal_wrapped(|ui| {
                                    ui.label(
                                        RichText::new("Динамик:")
                                            .size(12.0)
                                            .color(INK_MUTED),
                                    );
                                    for target in SpeakerTarget::ALL {
                                        let selected = self.params.speaker_target == target;
                                        let btn = egui::Button::new(
                                            RichText::new(target.short_label())
                                                .size(11.5)
                                                .color(if selected { INK_ON_DARK } else { INK_SECONDARY }),
                                        )
                                        .fill(if selected { SURFACE_ACTIVE } else { SURFACE_SUBTLE })
                                        .rounding(Rounding::same(RADIUS_BTN));
                                        if ui
                                            .add(btn)
                                            .on_hover_cursor(CursorIcon::PointingHand)
                                            .clicked()
                                        {
                                            self.params.speaker_target = target;
                                            self.resynthesize(true);
                                        }
                                    }

                                    ui.add_space(12.0);
                                    ui.label(
                                        RichText::new("Вариация:")
                                            .size(12.0)
                                            .color(INK_MUTED),
                                    );
                                    for (seed, lbl) in [(0u32, "Ориг"), (1, "v1"), (2, "v2"), (3, "v3")] {
                                        let active = !self.auto_round_robin && self.variation_seed == seed;
                                        if ui.selectable_label(active, lbl).clicked() {
                                            self.auto_round_robin = false;
                                            self.variation_seed = seed;
                                            self.resynthesize(true);
                                        }
                                    }
                                    if ui
                                        .selectable_label(self.auto_round_robin, "Авто RR")
                                        .clicked()
                                    {
                                        self.auto_round_robin = !self.auto_round_robin;
                                        self.resynthesize(true);
                                    }
                                });

                                ui.add_space(4.0);
                                ui.label(
                                    RichText::new(format!(
                                        "Профиль: {} · {} (Пробел — повтор · Cmd+E — экспорт)",
                                        mat.name,
                                        self.params.speaker_target.label()
                                    ))
                                    .size(11.5)
                                    .color(INK_MUTED),
                                );
                                ui.add_space(8.0);

                                draw_oscilloscope(
                                    ui,
                                    &self.synthesized.mono,
                                    self.synthesized.window_ms,
                                    &self.synthesized.note_markers_ms,
                                    self.fdtd_bake.as_ref(),
                                );
                                ui.add_space(6.0);
                                draw_bark_spectrum(
                                    ui,
                                    &self.synthesized.metrics.bark_bands,
                                    self.synthesized.metrics.sharpness_acum,
                                );
                                ui.add_space(12.0);

                                let mut soften_clicked = false;
                                draw_metrics_grid(ui, &self.synthesized, &mut soften_clicked);
                                if soften_clicked {
                                    self.params.iso226_enabled = true;
                                    self.params.warmth = (self.params.warmth + 0.16).clamp(0.85, 1.0);
                                    self.params.damping = (self.params.damping + 0.1).clamp(0.75, 1.0);
                                    self.resynthesize(true);
                                }

                                ui.add_space(12.0);

                                let mut triggered_motif: Option<String> = None;
                                let mut export_single_wav = false;
                                let mut export_single_ahap = false;

                                let grid_w = ui.available_width();
                                let card_w = ((grid_w - 30.0) / 4.0).max(120.0);
                                egui::Grid::new("motif_grid")
                                    .num_columns(4)
                                    .spacing([8.0, 8.0])
                                    .show(ui, |ui| {
                                        for (idx, motif) in EARCON_MOTIFS.iter().enumerate() {
                                            let is_active = motif.id == self.active_motif_id;
                                            let resp = Frame::none()
                                                .fill(SURFACE_BG)
                                                .stroke(Stroke::new(
                                                    if is_active { 1.5_f32 } else { 1.0_f32 },
                                                    if is_active {
                                                        BORDER_ACTIVE
                                                    } else {
                                                        BORDER_HAIRLINE
                                                    },
                                                ))
                                                .rounding(Rounding::same(RADIUS_INNER))
                                                .inner_margin(egui::Margin::symmetric(12.0, 9.0))
                                                .show(ui, |ui| {
                                                    ui.set_width((card_w - 24.0).max(90.0));
                                                    ui.vertical(|ui| {
                                                        ui.label(
                                                            RichText::new(motif.label)
                                                                .size(13.5)
                                                                .strong()
                                                                .color(INK_PRIMARY),
                                                        );
                                                        ui.label(
                                                            RichText::new(motif.subtitle)
                                                                .size(11.5)
                                                                .color(INK_MUTED),
                                                        );
                                                    });
                                                })
                                                .response
                                                .interact(egui::Sense::click())
                                                .on_hover_cursor(CursorIcon::PointingHand);
                                            if resp.clicked() {
                                                triggered_motif = Some(motif.id.to_string());
                                            }
                                            if idx % 4 == 3 {
                                                ui.end_row();
                                            }
                                        }

                                        let wav_btn = Frame::none()
                                            .fill(SURFACE_ACTIVE)
                                            .rounding(Rounding::same(RADIUS_INNER))
                                            .inner_margin(egui::Margin::symmetric(12.0, 9.0))
                                            .show(ui, |ui| {
                                                ui.set_width((card_w - 24.0).max(90.0));
                                                ui.vertical(|ui| {
                                                    ui.label(
                                                        RichText::new("Скачать WAV")
                                                            .size(13.5)
                                                            .strong()
                                                            .color(INK_ON_DARK),
                                                    );
                                                    ui.label(
                                                        RichText::new(format!(
                                                            "{}-bit · {:.1} кГц",
                                                            self.params.bit_depth,
                                                            self.params.sample_rate as f64 / 1000.0
                                                        ))
                                                        .size(11.5)
                                                        .monospace()
                                                        .color(INK_ON_DARK_MUTED),
                                                    );
                                                });
                                            })
                                            .response
                                            .interact(egui::Sense::click())
                                            .on_hover_cursor(CursorIcon::PointingHand);
                                        if wav_btn.clicked() {
                                            export_single_wav = true;
                                        }

                                        let ahap_btn = Frame::none()
                                            .fill(SURFACE_SUBTLE)
                                            .stroke(Stroke::new(1.0_f32, BORDER_ACTIVE))
                                            .rounding(Rounding::same(RADIUS_INNER))
                                            .inner_margin(egui::Margin::symmetric(12.0, 9.0))
                                            .show(ui, |ui| {
                                                ui.set_width((card_w - 24.0).max(90.0));
                                                ui.vertical(|ui| {
                                                    ui.label(
                                                        RichText::new("Скачать AHAP")
                                                            .size(13.5)
                                                            .strong()
                                                            .color(INK_PRIMARY),
                                                    );
                                                    ui.label(
                                                        RichText::new("Apple CoreHaptics")
                                                            .size(11.5)
                                                            .color(INK_MUTED),
                                                    );
                                                });
                                            })
                                            .response
                                            .interact(egui::Sense::click())
                                            .on_hover_cursor(CursorIcon::PointingHand);
                                        if ahap_btn.clicked() {
                                            export_single_ahap = true;
                                        }
                                    });

                                if let Some(m_id) = triggered_motif {
                                    self.active_motif_id = m_id;
                                    self.resynthesize(true);
                                }
                                if export_single_wav {
                                    let default_name =
                                        format!("{}_{}.wav", mat.id, self.active_motif_id);
                                    if let Some(path) =
                                        rfd::FileDialog::new().set_file_name(&default_name).save_file()
                                    {
                                        let mut clean_params = self.params.clone();
                                        clean_params.speaker_target = SpeakerTarget::Studio;
                                        let clean_synth = synthesize_motif(
                                            &mat,
                                            &self.active_motif_id,
                                            &clean_params,
                                            self.fdtd_bake.as_ref(),
                                            self.variation_seed,
                                        );
                                        if write_wav_file(
                                            &path,
                                            &clean_synth.left,
                                            &clean_synth.right,
                                            clean_synth.sample_rate,
                                            clean_params.bit_depth,
                                        )
                                        .is_ok()
                                        {
                                            self.status_toast =
                                                Some(format!("Сохранён {}", path.display()));
                                        }
                                    }
                                }
                                if export_single_ahap {
                                    let default_name =
                                        format!("{}_{}.ahap", mat.id, self.active_motif_id);
                                    if let Some(path) =
                                        rfd::FileDialog::new().set_file_name(&default_name).save_file()
                                    {
                                        let motif = EARCON_MOTIFS
                                            .iter()
                                            .find(|m| m.id == self.active_motif_id)
                                            .unwrap_or(&EARCON_MOTIFS[0]);
                                        let json = generate_ahap_json(&mat, motif, &self.params);
                                        if std::fs::write(&path, json).is_ok() {
                                            self.status_toast =
                                                Some(format!("Сохранён {}", path.display()));
                                        }
                                    }
                                }

                                ui.add_space(10.0);
                                ui.label(
                                    RichText::new(format!("Профиль: {} — {}", mat.name, mat.description))
                                        .size(12.0)
                                        .color(INK_SECONDARY),
                                );
                                if let Some(toast) = &self.status_toast {
                                    ui.add_space(4.0);
                                    ui.label(RichText::new(toast).size(12.0).color(BORDER_ACTIVE));
                                }
                            });
                        });
                });
            });
    }
}
