/// Geometry-to-acoustics mapping for 2D circular clamped plate strike coordinates.
#[derive(Debug, Clone, Copy)]
pub struct PlateStrikeProfile {
    pub x: f64,
    pub y: f64,
    pub radial_norm: f64,
    pub pan_offset: f64,
    pub fundamental_gain: f64,
    pub overtone_gain: f64,
    pub doublet_gain: f64,
}

pub fn compute_plate_strike(x: f64, y: f64) -> PlateStrikeProfile {
    let cx = x.clamp(0.05, 0.95);
    let cy = y.clamp(0.05, 0.95);
    let dx = cx - 0.5;
    let dy = cy - 0.5;
    let radial_norm = ((dx * dx + dy * dy).sqrt() * 2.0).clamp(0.0, 1.0);

    // Center strike favors fundamental + warm cavity; edge strike excites Bessel overtones & doublets.
    let fundamental_gain = 1.16 - radial_norm * 0.28;
    let overtone_gain = 0.65 + radial_norm * 0.72;
    let doublet_gain = 0.45 + radial_norm * 0.95;
    let pan_offset = (dx * 1.15).clamp(-0.55, 0.55);

    PlateStrikeProfile {
        x: cx,
        y: cy,
        radial_norm,
        pan_offset,
        fundamental_gain,
        overtone_gain,
        doublet_gain,
    }
}
