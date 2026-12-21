use egui::{Align2, Color32, CursorIcon, FontId, Pos2, Rounding, Sense, Stroke, Vec2};

use crate::math::plate_strike::compute_plate_strike;
use crate::tokens::palette::{
    BORDER_ACTIVE, INK_ON_DARK_MUTED, RADIUS_INNER, SCOPE_BG, SCOPE_FDTD, SCOPE_GRID, SCOPE_TRACE,
};

pub struct PlatePadOutcome {
    pub clicked: bool,
    pub dragged_speed: Option<f64>,
}

pub fn draw_plate_pad(
    ui: &mut egui::Ui,
    strike_x: &mut f64,
    strike_y: &mut f64,
) -> PlatePadOutcome {
    let mut outcome = PlatePadOutcome {
        clicked: false,
        dragged_speed: None,
    };

    let size = ui.available_width().min(220.0).max(140.0);
    let (rect, resp) = ui.allocate_exact_size(Vec2::new(ui.available_width(), 126.0), Sense::click_and_drag());
    let resp = resp.on_hover_cursor(CursorIcon::Crosshair);
    let painter = ui.painter_at(rect);

    painter.rect_filled(rect, Rounding::same(RADIUS_INNER), SCOPE_BG);
    painter.rect_stroke(rect, Rounding::same(RADIUS_INNER), Stroke::new(1.0_f32, SCOPE_GRID));

    let center = rect.center();
    let plate_r = (rect.height().min(size) * 0.42).max(36.0);

    painter.circle_stroke(center, plate_r, Stroke::new(1.2_f32, SCOPE_GRID));
    painter.circle_stroke(center, plate_r * 0.55, Stroke::new(1.0_f32, SCOPE_GRID));
    painter.line_segment(
        [Pos2::new(center.x - plate_r, center.y), Pos2::new(center.x + plate_r, center.y)],
        Stroke::new(1.0_f32, SCOPE_GRID),
    );
    painter.line_segment(
        [Pos2::new(center.x, center.y - plate_r), Pos2::new(center.x, center.y + plate_r)],
        Stroke::new(1.0_f32, SCOPE_GRID),
    );

    if let Some(pos) = resp.interact_pointer_pos() {
        if resp.clicked() || resp.dragged() {
            let nx = ((pos.x - (center.x - plate_r)) / (2.0 * plate_r)) as f64;
            let ny = ((pos.y - (center.y - plate_r)) / (2.0 * plate_r)) as f64;
            *strike_x = nx.clamp(0.08, 0.92);
            *strike_y = ny.clamp(0.08, 0.92);
            if resp.clicked() {
                outcome.clicked = true;
            } else if resp.dragged() {
                let delta = resp.drag_delta().length() as f64;
                if delta > 0.6 {
                    outcome.dragged_speed = Some((delta / 18.0).clamp(0.1, 1.0));
                }
            }
        }
    }

    let profile = compute_plate_strike(*strike_x, *strike_y);
    let px = center.x + ((profile.x - 0.5) as f32) * 2.0 * plate_r;
    let py = center.y + ((profile.y - 0.5) as f32) * 2.0 * plate_r;
    let dot = Pos2::new(px, py);

    painter.circle_filled(
        dot,
        11.0_f32,
        Color32::from_rgba_unmultiplied(SCOPE_FDTD.r(), SCOPE_FDTD.g(), SCOPE_FDTD.b(), 45),
    );
    painter.circle_filled(dot, 5.0_f32, SCOPE_TRACE);
    painter.circle_stroke(dot, 5.5_f32, Stroke::new(1.2_f32, BORDER_ACTIVE));

    painter.text(
        Pos2::new(rect.left() + 10.0, rect.top() + 8.0),
        Align2::LEFT_TOP,
        "2D пластина (клик / трение)",
        FontId::proportional(11.0),
        INK_ON_DARK_MUTED,
    );
    painter.text(
        Pos2::new(rect.right() - 10.0, rect.bottom() - 8.0),
        Align2::RIGHT_BOTTOM,
        format!("r={:.2} · обертоны ×{:.2}", profile.radial_norm, profile.overtone_gain),
        FontId::monospace(10.5),
        INK_ON_DARK_MUTED,
    );

    outcome
}
