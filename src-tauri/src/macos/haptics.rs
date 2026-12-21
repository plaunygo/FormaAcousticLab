/// Triggers native macOS Force Touch trackpad haptic feedback via NSHapticFeedbackManager.
/// Aligns with Altinsoy (2011) audio-tactile simultaneity window.
#[cfg(target_os = "macos")]
pub fn trigger_force_touch_haptic(pattern_kind: &str) {
    use objc2_app_kit::{
        NSHapticFeedbackManager, NSHapticFeedbackPattern, NSHapticFeedbackPerformanceTime,
        NSHapticFeedbackPerformer,
    };

    let pattern = match pattern_kind {
        "detent" | "toggle_on" | "toggle_off" => NSHapticFeedbackPattern::Alignment,
        "confirm" => NSHapticFeedbackPattern::LevelChange,
        _ => NSHapticFeedbackPattern::Generic,
    };

    unsafe {
        let performer = NSHapticFeedbackManager::defaultPerformer();
        performer.performFeedbackPattern_performanceTime(
            pattern,
            NSHapticFeedbackPerformanceTime::Now,
        );
    }
}

#[cfg(not(target_os = "macos"))]
pub fn trigger_force_touch_haptic(_pattern_kind: &str) {}
