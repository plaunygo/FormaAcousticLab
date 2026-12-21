use hound::{SampleFormat, WavSpec, WavWriter};
use std::fs::File;
use std::io::{BufWriter, Write};
use std::path::Path;

pub fn write_wav_file(
    path: &Path,
    left: &[f64],
    right: &[f64],
    sample_rate: u32,
    bit_depth: u16,
) -> Result<(), String> {
    let spec = WavSpec {
        channels: 2,
        sample_rate,
        bits_per_sample: bit_depth,
        sample_format: SampleFormat::Int,
    };
    let mut writer = WavWriter::create(path, spec).map_err(|e| e.to_string())?;
    let frames = left.len().min(right.len());

    for i in 0..frames {
        let l = left[i].clamp(-1.0, 1.0);
        let r = right[i].clamp(-1.0, 1.0);
        if bit_depth == 24 {
            writer.write_sample((l * 8_388_607.0).round() as i32).map_err(|e| e.to_string())?;
            writer.write_sample((r * 8_388_607.0).round() as i32).map_err(|e| e.to_string())?;
        } else {
            writer.write_sample((l * 32_767.0).round() as i16).map_err(|e| e.to_string())?;
            writer.write_sample((r * 32_767.0).round() as i16).map_err(|e| e.to_string())?;
        }
    }
    writer.finalize().map_err(|e| e.to_string())
}

/// Writes an Apple Core Audio Format (.caf) stereo LPCM file directly in Rust.
pub fn write_caf_file(
    path: &Path,
    left: &[f64],
    right: &[f64],
    sample_rate: u32,
    bit_depth: u16,
) -> Result<(), String> {
    let file = File::create(path).map_err(|e| e.to_string())?;
    let mut w = BufWriter::new(file);

    let frames = left.len().min(right.len());
    let bytes_per_sample = (bit_depth / 8) as u32;
    let bytes_per_packet = 2 * bytes_per_sample;
    let pcm_bytes = (frames as u64) * (bytes_per_packet as u64);

    // CAFFileHeader
    w.write_all(b"caff").map_err(|e| e.to_string())?;
    w.write_all(&1u16.to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&0u16.to_be_bytes()).map_err(|e| e.to_string())?;

    // 'desc' chunk
    w.write_all(b"desc").map_err(|e| e.to_string())?;
    w.write_all(&32i64.to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&(sample_rate as f64).to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(b"lpcm").map_err(|e| e.to_string())?;
    w.write_all(&0u32.to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&bytes_per_packet.to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&1u32.to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&2u32.to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&(bit_depth as u32).to_be_bytes()).map_err(|e| e.to_string())?;

    // 'data' chunk
    w.write_all(b"data").map_err(|e| e.to_string())?;
    w.write_all(&((4 + pcm_bytes) as i64).to_be_bytes()).map_err(|e| e.to_string())?;
    w.write_all(&0u32.to_be_bytes()).map_err(|e| e.to_string())?;

    for i in 0..frames {
        let l = left[i].clamp(-1.0, 1.0);
        let r = right[i].clamp(-1.0, 1.0);
        if bit_depth == 24 {
            let li = (l * 8_388_607.0).round() as i32;
            let ri = (r * 8_388_607.0).round() as i32;
            w.write_all(&li.to_be_bytes()[1..4]).map_err(|e| e.to_string())?;
            w.write_all(&ri.to_be_bytes()[1..4]).map_err(|e| e.to_string())?;
        } else {
            let li = (l * 32_767.0).round() as i16;
            let ri = (r * 32_767.0).round() as i16;
            w.write_all(&li.to_be_bytes()).map_err(|e| e.to_string())?;
            w.write_all(&ri.to_be_bytes()).map_err(|e| e.to_string())?;
        }
    }
    w.flush().map_err(|e| e.to_string())
}
