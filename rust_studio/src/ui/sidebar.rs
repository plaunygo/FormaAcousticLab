use egui::{Align, CursorIcon, Frame, Layout, RichText, Rounding, Stroke, Vec2};

use crate::audio::synth::SynthParams;
use crate::math::mindlin_fdtd::FdtdBakeResult;
use crate::tokens::materials::{MaterialCategory, MaterialPreset};
use crate::tokens::palette::{
    BORDER_ACTIVE, BORDER_HAIRLINE, INK_MUTED, INK_ON_DARK, INK_ON_DARK_MUTED, INK_PRIMARY,
    INK_SECONDARY, RADIUS_BTN, RADIUS_INNER, SURFACE_ACTIVE, SURFACE_BG, SURFACE_SUBTLE,
};
use crate::ui::plate_pad::draw_plate_pad;

pub struct SidebarActions {
    pub selected_material_id: Option<String>,
    pub bake_fdtd: bool,
    pub params_changed: bool,
    pub plate_clicked: bool,
    pub drag_scrub_speed: Option<f64>,
}

pub fn draw_sidebar(
    ui: &mut egui::Ui,
    materials: &[MaterialPreset],
    active_category: &mut MaterialCategory,
    selected_material_id: &str,
    params: &mut SynthParams,
    fdtd_bake: Option<&FdtdBakeResult>,
) -> SidebarActions {
    let mut actions = SidebarActions {
        selected_material_id: None,
        bake_fdtd: false,
        params_changed: false,
        plate_clicked: false,
        drag_scrub_speed: None,
    };

    ui.vertical(|ui| {
        let inner_w = ui.available_width();

        ui.label(
            RichText::new(format!("Материалы и физика ({})", materials.len()))
                .size(12.5)
                .strong()
                .color(INK_MUTED),
        );
        ui.add_space(8.0);

        let cat_w = ((inner_w - 6.0) / 2.0).max(120.0);
        egui::Grid::new("cat_grid")
            .num_columns(2)
            .spacing([6.0, 6.0])
            .show(ui, |ui| {
                for (idx, cat) in MaterialCategory::ALL.iter().enumerate() {
                    let selected = *cat == *active_category;
                    let btn = egui::Button::new(
                        RichText::new(cat.label())
                            .size(11.5)
                            .color(if selected { INK_PRIMARY } else { INK_SECONDARY }),
                    )
                    .fill(if selected { SURFACE_BG } else { SURFACE_SUBTLE })
                    .stroke(Stroke::new(
                        1.0_f32,
                        if selected { BORDER_ACTIVE } else { BORDER_HAIRLINE },
                    ))
                    .rounding(Rounding::same(RADIUS_BTN))
                    .min_size(Vec2::new(cat_w, 30.0));
                    if ui
                        .add(btn)
                        .on_hover_cursor(CursorIcon::PointingHand)
                        .clicked()
                    {
                        *active_category = *cat;
                    }
                    if idx % 2 == 1 {
                        ui.end_row();
                    }
                }
            });

        ui.add_space(10.0);

        for mat in materials.iter().filter(|m| m.category == *active_category) {
            let active = mat.id == selected_material_id;
            let fill = if active { SURFACE_ACTIVE } else { SURFACE_BG };
            let border = if active { SURFACE_ACTIVE } else { BORDER_HAIRLINE };
            let title_col = if active { INK_ON_DARK } else { INK_PRIMARY };
            let meta_col = if active { INK_ON_DARK_MUTED } else { INK_MUTED };

            let resp = Frame::none()
                .fill(fill)
                .stroke(Stroke::new(1.0_f32, border))
                .rounding(Rounding::same(RADIUS_INNER))
                .inner_margin(egui::Margin::symmetric(10.0, 8.0))
                .show(ui, |ui| {
                    let card_inner = (inner_w - 22.0).max(200.0);
                    ui.set_width(card_inner);
                    ui.horizontal(|ui| {
                        let title_max = (card_inner - 104.0).max(110.0);
                        ui.allocate_ui(Vec2::new(title_max, 18.0), |ui| {
                            ui.add(
                                egui::Label::new(
                                    RichText::new(mat.name).size(13.0).color(title_col),
                                )
                                .truncate(),
                            );
                        });
                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                            ui.label(
                                RichText::new(format!(
                                    "{:.0} Гц · {:.0} мс",
                                    mat.base_freq_hz, mat.decay_ms
                                ))
                                .size(11.0)
                                .monospace()
                                .color(meta_col),
                            );
                        });
                    });
                })
                .response
                .interact(egui::Sense::click())
                .on_hover_cursor(CursorIcon::PointingHand);

            if resp.clicked() {
                actions.selected_material_id = Some(mat.id.to_string());
            }
            ui.add_space(5.0);
        }

        ui.add_space(8.0);
        ui.separator();
        ui.add_space(8.0);

        ui.label(
            RichText::new("Точка удара и трение Stick–Slip")
                .size(12.5)
                .strong()
                .color(INK_MUTED),
        );
        ui.add_space(6.0);
        let pad_res = draw_plate_pad(ui, &mut params.strike_x, &mut params.strike_y);
        if pad_res.clicked {
            actions.plate_clicked = true;
            actions.params_changed = true;
        }
        if let Some(speed) = pad_res.dragged_speed {
            actions.drag_scrub_speed = Some(speed);
            actions.params_changed = true;
        }

        ui.add_space(8.0);
        ui.separator();
        ui.add_space(8.0);

        ui.label(
            RichText::new("Физика контакта и пластины")
                .size(12.5)
                .strong()
                .color(INK_MUTED),
        );
        ui.add_space(6.0);

        ui.spacing_mut().slider_width = (inner_w - 64.0).max(160.0);

        ui.label(
            RichText::new("Термоупругий спад (TED f²)")
                .size(12.0)
                .color(INK_SECONDARY),
        );
        if ui.add(egui::Slider::new(&mut params.warmth, 0.1..=1.0)).changed() {
            actions.params_changed = true;
        }
        ui.add_space(4.0);

        ui.label(
            RichText::new("Упругость Hunt–Crossley (e)")
                .size(12.0)
                .color(INK_SECONDARY),
        );
        if ui
            .add(egui::Slider::new(&mut params.restitution, 0.12..=0.78))
            .changed()
        {
            actions.params_changed = true;
        }
        ui.add_space(4.0);

        ui.label(
            RichText::new("Масштаб пластины")
                .size(12.0)
                .color(INK_SECONDARY),
        );
        if ui
            .add(egui::Slider::new(&mut params.plate_scale, 0.65..=1.45))
            .changed()
        {
            actions.params_changed = true;
        }
        ui.add_space(4.0);

        ui.label(
            RichText::new("Вязкое демпфирование")
                .size(12.0)
                .color(INK_SECONDARY),
        );
        if ui.add(egui::Slider::new(&mut params.damping, 0.15..=1.0)).changed() {
            actions.params_changed = true;
        }

        ui.add_space(8.0);
        ui.separator();
        ui.add_space(8.0);

        ui.label(
            RichText::new("Тракт macOS и FDTD-солвер")
                .size(12.5)
                .strong()
                .color(INK_MUTED),
        );
        ui.add_space(6.0);
        if ui
            .checkbox(&mut params.core_audio_limiter, "Лимитер CoreAudio (0 dBFS)")
            .changed()
        {
            actions.params_changed = true;
        }
        if ui
            .checkbox(
                &mut params.haptic_sync_enabled,
                format!("Force Touch отклик (+{} мс)", params.haptic_offset_ms),
            )
            .changed()
        {
            actions.params_changed = true;
        }

        ui.add_space(8.0);
        let bake_label = match fdtd_bake {
            Some(b) => format!(
                "FDTD запечён ({}×{} · {} мс)",
                b.grid_size, b.grid_size, b.elapsed_compute_ms
            ),
            None => "Запечь FDTD (Mindlin–Reissner)".to_string(),
        };
        let bake_btn = egui::Button::new(RichText::new(bake_label).size(12.5).color(INK_PRIMARY))
            .fill(SURFACE_SUBTLE)
            .stroke(Stroke::new(1.0_f32, BORDER_HAIRLINE))
            .rounding(Rounding::same(RADIUS_BTN))
            .min_size(Vec2::new(inner_w, 36.0));
        if ui
            .add(bake_btn)
            .on_hover_cursor(CursorIcon::PointingHand)
            .clicked()
        {
            actions.bake_fdtd = true;
        }
    });

    actions
}
