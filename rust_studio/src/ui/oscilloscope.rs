use egui::{Align2, Color32, FontId, Pos2, Rect, Rounding, Sense, Stroke, Vec2};

use crate::math::mindlin_fdtd::FdtdBakeResult;
use crate::tokens::palette::{INK_ON_DARK_MUTED, RADIUS_INNER, SCOPE_BG, SCOPE_FDTD, SCOPE_GRID, SCOPE_TRACE};

pub fn draw_oscilloscope(
    ui: &mut egui::Ui,
    mono: &[f64],
    window_ms: f64,
    note_markers_ms: &[f64],
    fdtd_bake: Option<&FdtdBakeResult>,
) {
    let desired = Vec2::new(ui.available_width(), 205.0);
    let (rect, _resp) = ui.allocate_exact_size(desired, Sense::hover());
    let painter = ui.painter_at(rect);

    painter.rect_filled(rect, Rounding::same(RADIUS_INNER), SCOPE_BG);
    painter.rect_stroke(rect, Rounding::same(RADIUS_INNER), Stroke::new(1.0_f32, SCOPE_GRID));

    let mid_y = rect.center().y;
    painter.line_segment(
        [Pos2::new(rect.left(), mid_y), Pos2::new(rect.right(), mid_y)],
        Stroke::new(1.0_f32, SCOPE_GRID),
    );

    let pad_left = rect.width() * 0.13;
    let draw_width = (rect.width() - pad_left - 24.0).max(40.0);

    for &ms in note_markers_ms {
        let x = rect.left() + pad_left + ((ms / window_ms.max(1.0)) as f32) * draw_width;
        painter.line_segment(
            [Pos2::new(x, rect.top() + 14.0), Pos2::new(x, rect.bottom() - 16.0)],
            Stroke::new(1.0_f32, Color32::from_rgb(71, 85, 105)),
        );
        painter.text(
            Pos2::new(x + 6.0, rect.top() + 16.0),
            Align2::LEFT_TOP,
            format!("{:.0} мс", ms),
            FontId::monospace(11.0),
            INK_ON_DARK_MUTED,
        );
    }

    if let Some(bake) = fdtd_bake {
        if !bake.impulse_left.is_empty() {
            let mut pts = Vec::with_capacity(draw_width as usize);
            let len = bake.impulse_left.len();
            for px in 0..(draw_width as usize) {
                let idx = ((px as f64 / draw_width as f64) * len as f64) as usize;
                let sample = bake.impulse_left[idx.min(len - 1)];
                let y = mid_y - (sample as f32) * (rect.height() * 0.34);
                pts.push(Pos2::new(rect.left() + pad_left + px as f32, y));
            }
            painter.add(egui::Shape::line(
                pts,
                Stroke::new(1.2_f32, Color32::from_rgba_unmultiplied(SCOPE_FDTD.r(), SCOPE_FDTD.g(), SCOPE_FDTD.b(), 80)),
            ));
        }
    }

    if mono.len() > 1 {
        let mut pts = Vec::with_capacity(draw_width as usize);
        let len = mono.len();
        for px in 0..(draw_width as usize) {
            let idx_start = ((px as f64 / draw_width as f64) * len as f64) as usize;
            let idx_end = ((((px + 1) as f64 / draw_width as f64) * len as f64) as usize).max(idx_start + 1).min(len);
            let mut peak_sample = 0.0_f64;
            let mut max_abs = -1.0_f64;
            for &s in &mono[idx_start..idx_end] {
                if s.abs() > max_abs {
                    max_abs = s.abs();
                    peak_sample = s;
                }
            }
            let y = mid_y - (peak_sample as f32) * (rect.height() * 0.41);
            pts.push(Pos2::new(rect.left() + pad_left + px as f32, y));
        }
        painter.add(egui::Shape::line(pts, Stroke::new(2.0_f32, SCOPE_TRACE)));
    }

    let summary = format!(
        "Окно: {:.0} мс · {} {}{}",
        window_ms,
        note_markers_ms.len(),
        if note_markers_ms.len() == 1 { "нота" } else { "ноты" },
        if fdtd_bake.is_some() { " · FDTD" } else { "" }
    );
    painter.text(
        Pos2::new(rect.right() - 14.0, rect.bottom() - 12.0),
        Align2::RIGHT_BOTTOM,
        summary,
        FontId::monospace(11.0),
        INK_ON_DARK_MUTED,
    );
    let _ = Rect::NOTHING;
}
