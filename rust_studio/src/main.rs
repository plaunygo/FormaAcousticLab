mod audio;
mod export;
mod macos;
mod math;
mod tokens;
mod ui;

use eframe::egui;
use ui::app::FormaStudioApp;

fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Forma Acoustic Lab — Native Rust Studio")
            .with_inner_size([1340.0, 860.0])
            .with_min_inner_size([1024.0, 700.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Forma Acoustic Lab",
        options,
        Box::new(|cc| Ok(Box::new(FormaStudioApp::new(cc)))),
    )
}
