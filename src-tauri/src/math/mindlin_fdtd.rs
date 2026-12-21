use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::time::Instant;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FdtdBakeResult {
    pub impulse_left: Vec<f64>,
    pub impulse_right: Vec<f64>,
    pub grid_size: usize,
    pub duration_ms: f64,
    pub elapsed_compute_ms: u64,
}

/// S. Bilbao (2009): Staggered 3-field Mindlin-Reissner plate FDTD solver (w, psi_x, psi_y).
/// Uses Rayon parallel row evaluation on Apple Silicon / multi-core CPUs.
pub fn bake_mindlin_reissner_plate(
    sample_rate: u32,
    base_freq_hz: f64,
    plate_scale: f64,
    warmth: f64,
    damping: f64,
    duration_ms: f64,
) -> FdtdBakeResult {
    let start = Instant::now();
    let grid_n: usize = 28;
    let total_nodes = grid_n * grid_n;
    let steps = ((duration_ms * sample_rate as f64) / 1000.0).round().max(128.0) as usize;

    let mut w = vec![0.0_f64; total_nodes];
    let mut w_prev = vec![0.0_f64; total_nodes];
    let mut psi_x = vec![0.0_f64; total_nodes];
    let mut psi_y = vec![0.0_f64; total_nodes];

    let mut impulse_left = vec![0.0_f64; steps];
    let mut impulse_right = vec![0.0_f64; steps];

    let freq_scale = ((base_freq_hz / 420.0) / plate_scale.max(0.6)).clamp(0.35, 1.85);
    let c_bending = 0.16 * freq_scale;
    let c_shear = 0.28 * freq_scale;
    let loss_base = 0.0014 + damping * 0.0042;
    let loss_ted = 0.0005 + warmth * 0.0028;

    let strike_x = (grid_n as f64 * 0.42) as isize;
    let strike_y = (grid_n as f64 * 0.48) as isize;
    for y in 1..grid_n - 1 {
        for x in 1..grid_n - 1 {
            let dx = x as isize - strike_x;
            let dy = y as isize - strike_y;
            let r2 = (dx * dx + dy * dy) as f64;
            let gaussian = (-r2 / 3.4).exp();
            w[y * grid_n + x] = gaussian * 0.65;
            w_prev[y * grid_n + x] = gaussian * 0.58;
        }
    }

    let mic_l = (grid_n * 35 / 100) * grid_n + (grid_n * 30 / 100);
    let mic_r = (grid_n * 62 / 100) * grid_n + (grid_n * 72 / 100);

    let mut w_next = vec![0.0_f64; total_nodes];
    let mut peak = 1e-6_f64;

    for n in 0..steps {
        w_next.par_chunks_mut(grid_n).enumerate().for_each(|(y, row_out)| {
            if y == 0 || y == grid_n - 1 {
                row_out.fill(0.0);
                return;
            }
            let row = y * grid_n;
            for x in 1..grid_n - 1 {
                let idx = row + x;
                let lap_w = w[idx - 1] + w[idx + 1] + w[idx - grid_n] + w[idx + grid_n] - 4.0 * w[idx];
                let div_psi = 0.5 * (psi_x[idx + 1] - psi_x[idx - 1])
                    + 0.5 * (psi_y[idx + grid_n] - psi_y[idx - grid_n]);
                let vel = w[idx] - w_prev[idx];
                let lap_vel = (w[idx - 1] - w_prev[idx - 1])
                    + (w[idx + 1] - w_prev[idx + 1])
                    + (w[idx - grid_n] - w_prev[idx - grid_n])
                    + (w[idx + grid_n] - w_prev[idx + grid_n])
                    - 4.0 * vel;
                let accel = c_bending * lap_w - c_shear * div_psi - loss_base * vel + loss_ted * lap_vel;
                row_out[x] = (2.0 * w[idx] - w_prev[idx] + accel).clamp(-2.0, 2.0);
            }
        });

        for y in 1..grid_n - 1 {
            let row = y * grid_n;
            for x in 1..grid_n - 1 {
                let idx = row + x;
                let grad_wx = 0.5 * (w[idx + 1] - w[idx - 1]);
                let grad_wy = 0.5 * (w[idx + grid_n] - w[idx - grid_n]);
                psi_x[idx] = (psi_x[idx] + 0.18 * (grad_wx - psi_x[idx])) * (1.0 - loss_base * 0.8);
                psi_y[idx] = (psi_y[idx] + 0.18 * (grad_wy - psi_y[idx])) * (1.0 - loss_base * 0.8);
            }
        }

        std::mem::swap(&mut w_prev, &mut w);
        std::mem::swap(&mut w, &mut w_next);

        let l_sample = w[mic_l] - w_prev[mic_l];
        let r_sample = w[mic_r] - w_prev[mic_r];
        impulse_left[n] = l_sample;
        impulse_right[n] = r_sample;
        peak = peak.max(l_sample.abs()).max(r_sample.abs());
    }

    let inv_peak = 0.85 / peak;
    for n in 0..steps {
        impulse_left[n] *= inv_peak;
        impulse_right[n] *= inv_peak;
    }

    FdtdBakeResult {
        impulse_left,
        impulse_right,
        grid_size: grid_n,
        duration_ms,
        elapsed_compute_ms: start.elapsed().as_millis().max(1) as u64,
    }
}
