use egui::{Align2, Color32, FontId, Pos2, Rect, Rounding, Sense, Stroke, Vec2};

use crate::tokens::palette::{
    INK_ON_DARK_MUTED, RADIUS_INNER, SCOPE_BG, SCOPE_FDTD, SCOPE_GRID, SCOPE_TRACE, WARN_BORDER,
};

pub fn draw_bark_spectrum(ui: &mut egui::Ui, bark_bands: &[f64; 24], sharpness_acum: f64) {
    let desired = Vec2::new(ui.available_width(), 64.0);
    let (rect, _resp) = ui.allocate_exact_size(desired, Sense::hover());
    let painter = ui.painter_at(rect);

    painter.rect_filled(rect, Rounding::same(RADIUS_INNER), SCOPE_BG);
    painter.rect_stroke(rect, Rounding::same(RADIUS_INNER), Stroke::new(1.0_f32, SCOPE_GRID));

    let pad_x = 12.0_f32;
    let pad_y = 10.0_f32;
    let inner_w = (rect.width() - pad_x * 2.0).max(40.0);
    let inner_h = (rect.height() - pad_y * 2.0).max(16.0);
    let bar_slot = inner_w / 24.0;
    let bar_w = (bar_slot - 3.0).max(2.0);
    let base_y = rect.bottom() - pad_y;

    for (idx, &energy) in bark_bands.iter().enumerate() {
        let x = rect.left() + pad_x + (idx as f32) * bar_slot;
        let h = ((energy as f32) * inner_h).max(2.0);
        let bar_rect = Rect::from_min_max(Pos2::new(x, base_y - h), Pos2::new(x + bar_w, base_y));
        let color = if idx >= 16 {
            if sharpness_acum > 1.75 {
                WARN_BORDER
            } else {
                SCOPE_FDTD
            }
        } else {
            SCOPE_TRACE
        };
        painter.rect_filled(bar_rect, Rounding::same(2.0_f32), color);
    }

    // DIN 45692 critical threshold marker at 15.8 Bark (~3.2 kHz)
    let thresh_x = rect.left() + pad_x + (15.8_f32 / 24.0) * inner_w;
    painter.line_segment(
        [Pos2::new(thresh_x, rect.top() + 6.0), Pos2::new(thresh_x, rect.bottom() - 6.0)],
        Stroke::new(1.0_f32, Color32::from_rgb(148, 163, 184)),
    );
    painter.text(
        Pos2::new(thresh_x + 5.0, rect.top() + 6.0),
        Align2::LEFT_TOP,
        "15.8 Bark (DIN 45692)",
        FontId::monospace(10.0),
        INK_ON_DARK_MUTED,
    );
}
