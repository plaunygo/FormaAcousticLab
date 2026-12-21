use cpal::traits::{DeviceTrait, HostTrait};
use rodio::{OutputStream, Sink, Source};
use std::sync::mpsc::{self, Sender};
use std::thread;
use std::time::Duration;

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
            let s = self.interleaved[self.cursor];
            self.cursor += 1;
            Some(s)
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
        Some(Duration::from_secs_f64(
            (self.interleaved.len() / 2) as f64 / self.sample_rate as f64,
        ))
    }
}

struct PlaybackJob {
    left: Vec<f64>,
    right: Vec<f64>,
    sample_rate: u32,
    delay_ms: u64,
}

pub struct RodioAudioEngine {
    tx: Sender<PlaybackJob>,
    pub device_name: String,
}

impl RodioAudioEngine {
    pub fn new() -> Self {
        let device_name = cpal::default_host()
            .default_output_device()
            .and_then(|d| d.name().ok())
            .unwrap_or_else(|| "CoreAudio Default Output".to_string());

        let (tx, rx) = mpsc::channel::<PlaybackJob>();
        thread::spawn(move || {
            let Ok((_stream, stream_handle)) = OutputStream::try_default() else {
                return;
            };
            while let Ok(job) = rx.recv() {
                if job.delay_ms > 0 {
                    thread::sleep(Duration::from_millis(job.delay_ms));
                }
                if let Ok(sink) = Sink::try_new(&stream_handle) {
                    let source =
                        SynthesizedWaveSource::from_stereo(&job.left, &job.right, job.sample_rate);
                    sink.append(source);
                    sink.detach();
                }
            }
        });

        Self { tx, device_name }
    }

    pub fn play(&self, left: Vec<f64>, right: Vec<f64>, sample_rate: u32, delay_ms: u64) {
        let _ = self.tx.send(PlaybackJob {
            left,
            right,
            sample_rate,
            delay_ms,
        });
    }
}
