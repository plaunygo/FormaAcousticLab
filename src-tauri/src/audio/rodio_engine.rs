use cpal::traits::{DeviceTrait, HostTrait};
use rodio::{OutputStream, Sink, Source};
use std::time::Duration;

/// Custom rodio::Source wrapping stereo interleaved f32 DSP samples.
pub struct SynthesizedWaveSource {
    interleaved: Vec<f32>,
    cursor: usize,
    sample_rate: u32,
}

impl SynthesizedWaveSource {
    pub fn from_stereo(left: &[f64], right: &[f64], sample_rate: u32) -> Self {
        let len = left.len().min(right.len());
        let mut interleaved = Vec::with_capacity(len * 2);
        for i in 0..len {
            interleaved.push(left[i] as f32);
            interleaved.push(right[i] as f32);
        }
        Self {
            interleaved,
            cursor: 0,
            sample_rate,
        }
    }
}

impl Iterator for SynthesizedWaveSource {
    type Item = f32;

    fn next(&mut self) -> Option<Self::Item> {
        if self.cursor < self.interleaved.len() {
            let sample = self.interleaved[self.cursor];
            self.cursor += 1;
            Some(sample)
        } else {
            None
        }
    }
}

impl Source for SynthesizedWaveSource {
    fn current_frame_len(&self) -> Option<usize> {
        Some(self.interleaved.len().saturating_sub(self.cursor))
    }

    fn channels(&self) -> u16 {
        2
    }

    fn sample_rate(&self) -> u32 {
        self.sample_rate
    }

    fn total_duration(&self) -> Option<Duration> {
        let frames = self.interleaved.len() / 2;
        Some(Duration::from_secs_f64(frames as f64 / self.sample_rate as f64))
    }
}

/// Queries the active macOS CoreAudio output device via cpal.
pub fn active_coreaudio_device_name() -> String {
    let host = cpal::default_host();
    host.default_output_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_else(|| "CoreAudio Default Output".to_string())
}

/// Plays synthesized stereo PCM via rodio on a dedicated background thread.
pub fn play_stereo_via_rodio(left: Vec<f64>, right: Vec<f64>, sample_rate: u32) -> Result<(), String> {
    std::thread::spawn(move || {
        if let Ok((_stream, stream_handle)) = OutputStream::try_default() {
            if let Ok(sink) = Sink::try_new(&stream_handle) {
                let source = SynthesizedWaveSource::from_stereo(&left, &right, sample_rate);
                sink.append(source);
                sink.sleep_until_end();
            }
        }
    });
    Ok(())
}
