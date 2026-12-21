use egui::{Frame, RichText, Rounding, Stroke};

use crate::audio::synth::SynthesizedMotif;
use crate::tokens::palette::{BORDER_HAIRLINE, INK_MUTED, INK_PRIMARY, RADIUS_INNER, SURFACE_BG, WARN_BG, WARN_BORDER};

pub fn draw_metrics_grid(
    ui: &mut egui::Ui,
    synth: &SynthesizedMotif,
    on_soften: &mut bool,
) {
    let m = &synth.metrics;
    let cards = [
        ("Центр масс", format!("{} Гц", m.centroid_hz), false),
        ("DIN 45692 (Acum)", format!("{:.2} acum", m.sharpness_acum), m.is_fatigue_risk),
        ("Zwicker PA", format!("{:.2} · {:.2} asp", m.zwicker_pa, m.roughness_asp), false),
        (
            "Hunt–Crossley (e / Tc)",
            format!("e={:.2} · {:.1} мс", synth.effective_restitution, synth.effective_contact_time_ms),
            false,
        ),
        ("Полоса >3.2 кГц", format!("{}%", m.high_band_percent), m.high_band_percent > 35),
        ("Индекс тепла", format!("{}/100 · {}", m.warmth_index, m.warmth_label), false),
    ];

    egui::Grid::new("metrics_grid")
        .num_columns(3)
        .spacing([10.0, 10.0])
        .show(ui, |ui| {
            let col_w = ((ui.available_width() - 26.0) / 3.0).max(150.0);
            for (idx, (label, val, alert)) in cards.iter().enumerate() {
                let bg = if *alert { WARN_BG } else { SURFACE_BG };
                let border = if *alert { WARN_BORDER } else { BORDER_HAIRLINE };
                let val_color = if *alert { WARN_BORDER } else { INK_PRIMARY };

                Frame::none()
                    .fill(bg)
                    .stroke(Stroke::new(1.0_f32, border))
                    .rounding(Rounding::same(RADIUS_INNER))
                    .inner_margin(egui::Margin::symmetric(12.0, 10.0))
                    .show(ui, |ui| {
                        ui.set_width((col_w - 24.0).max(120.0));
                        ui.vertical(|ui| {
                            ui.label(RichText::new(*label).size(11.5).color(INK_MUTED));
                            ui.label(RichText::new(val).size(15.0).strong().monospace().color(val_color));
                        });
                    });
                if idx % 3 == 2 {
                    ui.end_row();
                }
            }
        });

    if m.is_fatigue_risk || synth.erb_masking_risk {
        ui.add_space(6.0);
        Frame::none()
            .fill(WARN_BG)
            .stroke(Stroke::new(1.0_f32, WARN_BORDER))
            .rounding(Rounding::same(RADIUS_INNER))
            .inner_margin(egui::Margin::symmetric(12.0, 8.0))
            .show(ui, |ui| {
                ui.horizontal_wrapped(|ui| {
                    let msg = if m.is_fatigue_risk {
                        format!("Порог резкости DIN 45692 ({:.2} > 1.75 acum). ", m.sharpness_acum)
                    } else {
                        String::new()
                    };
                    let erb_msg = if synth.erb_masking_risk {
                        format!("Маскировка обертонов ({:.2} ERB < 1.0 ERB).", synth.min_separation_erb)
                    } else {
                        String::new()
                    };
                    ui.label(RichText::new(format!("{}{}", msg, erb_msg)).size(12.0).color(INK_PRIMARY));
                    if m.is_fatigue_risk && ui.button("Автосмягчение (ISO 226 + TED)").clicked() {
                        *on_soften = true;
                    }
                });
            });
    }
}
