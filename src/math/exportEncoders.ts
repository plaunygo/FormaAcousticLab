import { EARCON_MOTIFS, type MotifId } from '../tokens/motifs';
import { type MaterialPreset } from '../tokens/materials';
import { type SynthParams } from './earconSynth';

/**
 * Encodes stereo PCM buffers to standard RIFF WAV (16-bit or 24-bit).
 */
export function encodeWavBinary(
  left: Float64Array,
  right: Float64Array,
  sampleRate: number,
  bitDepth: 16 | 24,
): Uint8Array {
  const numChannels = 2;
  const numFrames = Math.min(left.length, right.length);
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = numFrames * blockAlign;
  const totalBytes = 44 + dataByteLength;

  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1.0, Math.min(1.0, left[i]));
    const r = Math.max(-1.0, Math.min(1.0, right[i]));
    if (bitDepth === 16) {
      view.setInt16(offset, Math.round(l * 32767), true);
      view.setInt16(offset + 2, Math.round(r * 32767), true);
      offset += 4;
    } else {
      writeInt24LE(view, offset, Math.round(l * 8388607));
      writeInt24LE(view, offset + 3, Math.round(r * 8388607));
      offset += 6;
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Encodes stereo PCM buffers to Apple Core Audio Format (.caf)
 * using big-endian CAF header, 'desc' AudioStreamBasicDescription, and 'data' chunk.
 */
export function encodeCafBinary(
  left: Float64Array,
  right: Float64Array,
  sampleRate: number,
  bitDepth: 16 | 24,
): Uint8Array {
  const numChannels = 2;
  const numFrames = Math.min(left.length, right.length);
  const bytesPerSample = bitDepth / 8;
  const bytesPerPacket = numChannels * bytesPerSample;
  const pcmDataBytes = numFrames * bytesPerPacket;

  // Header (8) + 'desc' chunk (12 + 32) + 'data' chunk (12 + 4 + pcmDataBytes)
  const totalBytes = 8 + 44 + 16 + pcmDataBytes;
  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);

  // CAFFileHeader
  writeAscii(view, 0, 'caff');
  view.setUint16(4, 1, false); // version 1
  view.setUint16(6, 0, false); // flags

  // 'desc' chunk
  let pos = 8;
  writeAscii(view, pos, 'desc');
  writeUint64BE(view, pos + 4, 32);
  pos += 12;

  view.setFloat64(pos, sampleRate, false); // mSampleRate
  writeAscii(view, pos + 8, 'lpcm'); // mFormatID
  view.setUint32(pos + 12, 0, false); // big-endian signed int PCM flags
  view.setUint32(pos + 16, bytesPerPacket, false); // mBytesPerPacket
  view.setUint32(pos + 20, 1, false); // mFramesPerPacket
  view.setUint32(pos + 24, numChannels, false); // mChannelsPerFrame
  view.setUint32(pos + 28, bitDepth, false); // mBitsPerChannel
  pos += 32;

  // 'data' chunk
  writeAscii(view, pos, 'data');
  writeUint64BE(view, pos + 4, 4 + pcmDataBytes);
  pos += 12;
  view.setUint32(pos, 0, false); // mEditCount
  pos += 4;

  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1.0, Math.min(1.0, left[i]));
    const r = Math.max(-1.0, Math.min(1.0, right[i]));
    if (bitDepth === 16) {
      view.setInt16(pos, Math.round(l * 32767), false);
      view.setInt16(pos + 2, Math.round(r * 32767), false);
      pos += 4;
    } else {
      writeInt24BE(view, pos, Math.round(l * 8388607));
      writeInt24BE(view, pos + 3, Math.round(r * 8388607));
      pos += 6;
    }
  }

  return new Uint8Array(buffer);
}

export type CodegenTarget = 'swift' | 'kotlin' | 'typescript' | 'json' | 'ahap';

export function generateAhapJson(
  material: MaterialPreset,
  motifId: MotifId,
  params: SynthParams,
): string {
  const motif = EARCON_MOTIFS.find((m) => m.id === motifId) ?? EARCON_MOTIFS[0];
  const sharpnessParam = Math.min(
    0.95,
    Math.max(0.15, 1.0 - params.warmth * 0.55 + params.restitution * 0.45),
  );
  const events: Array<Record<string, unknown>> = [];

  for (const step of motif.steps) {
    const timeSec = Number((step.offsetMs / 1000).toFixed(3));
    const intensity = Number(
      Math.min(1.0, Math.max(0.2, step.velocity * (0.65 + params.restitution * 0.35))).toFixed(2),
    );
    events.push({
      Event: {
        Time: timeSec,
        EventType: 'HapticTransient',
        EventParameters: [
          { ParameterID: 'HapticIntensity', ParameterValue: intensity },
          { ParameterID: 'HapticSharpness', ParameterValue: Number(sharpnessParam.toFixed(2)) },
        ],
      },
    });
    if (material.decayMs * step.durationScale > 75) {
      const tailDur = Math.min(
        0.14,
        Math.max(0.03, (material.decayMs * step.durationScale * 0.45) / 1000),
      );
      events.push({
        Event: {
          Time: Number((timeSec + 0.004).toFixed(3)),
          EventType: 'HapticContinuous',
          EventDuration: Number(tailDur.toFixed(3)),
          EventParameters: [
            { ParameterID: 'HapticIntensity', ParameterValue: Number((intensity * 0.32).toFixed(2)) },
            { ParameterID: 'HapticSharpness', ParameterValue: Number((sharpnessParam * 0.4).toFixed(2)) },
          ],
        },
      });
    }
  }

  return JSON.stringify(
    {
      Version: 1.0,
      Metadata: {
        Project: 'Forma Acoustic Lab',
        Material: material.id,
        Motif: motif.id,
      },
      Pattern: events,
    },
    null,
    2,
  );
}

export function generateIntegrationCode(
  target: CodegenTarget,
  material: MaterialPreset,
  params: SynthParams,
  formatExt: 'wav' | 'caf',
  activeMotifId: MotifId = 'confirm',
): string {
  const prefix = material.id;
  if (target === 'ahap') {
    return generateAhapJson(material, activeMotifId, params);
  }
  if (target === 'json') {
    return JSON.stringify(
      {
        materialId: material.id,
        materialName: material.name,
        sampleRate: params.sampleRate,
        bitDepth: params.bitDepth,
        format: formatExt,
        iso226Compensation: params.iso226Enabled,
        hapticOffsetMs: params.hapticSyncEnabled ? params.hapticOffsetMs : 0,
        physics: {
          baseFreqHz: material.baseFreqHz,
          warmth: params.warmth,
          restitution: params.restitution,
          plateScale: params.plateScale,
          damping: params.damping,
        },
        motifs: EARCON_MOTIFS.map((m) => ({
          id: m.id,
          file: `${prefix}_${m.id}.${formatExt}`,
          ahapFile: `${prefix}_${m.id}.ahap`,
          windowMs: m.windowMs,
        })),
      },
      null,
      2,
    );
  }

  if (target === 'swift') {
    const cases = EARCON_MOTIFS.map(
      (m: { id: MotifId }) => `    case ${toCamelCase(m.id)} = "${prefix}_${m.id}.${formatExt}"`,
    ).join('\n');
    return `import AVFoundation
import AppKit

public enum FormaSoundEvent: String, CaseIterable {
${cases}
}

public final class FormaSoundPlayer {
    public static let hapticOffsetMs: Double = ${params.hapticSyncEnabled ? params.hapticOffsetMs : 0}
    private var players: [FormaSoundEvent: AVAudioPlayer] = [:]

    public func play(_ event: FormaSoundEvent, withHaptic: Bool = true) {
        if withHaptic {
            NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.hapticOffsetMs / 1000.0) {
            guard let url = Bundle.main.url(
                forResource: event.rawValue,
                withExtension: nil
            ) else { return }
            let player = try? AVAudioPlayer(contentsOf: url)
            player?.volume = ${params.volume.toFixed(2)}
            player?.play()
        }
    }
}`;
  }

  if (target === 'kotlin') {
    const entries = EARCON_MOTIFS.map(
      (m) => `    ${m.id.toUpperCase()}("${prefix}_${m.id}.${formatExt}"),`,
    ).join('\n');
    return `package io.forma.acoustics

import android.content.Context
import android.media.SoundPool

enum class FormaSoundEvent(val assetName: String) {
${entries}
}

class FormaAudioHapticClock(context: Context) {
    private val pool = SoundPool.Builder().setMaxStreams(4).build()
    private val hapticDelayMs = ${params.hapticSyncEnabled ? params.hapticOffsetMs : 0}L

    fun trigger(event: FormaSoundEvent, soundId: Int) {
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
            pool.play(soundId, ${params.volume.toFixed(2)}f, ${params.volume.toFixed(2)}f, 1, 0, 1.0f)
        }, hapticDelayMs)
    }
}`;
  }

  const tsEntries = EARCON_MOTIFS.map(
    (m) => `  ${m.id}: '${prefix}_${m.id}.${formatExt}',`,
  ).join('\n');
  return `export const FORMA_SOUND_ASSETS = {
${tsEntries}
} as const;

export type FormaSoundId = keyof typeof FORMA_SOUND_ASSETS;

export async function playFormaSound(
  ctx: AudioContext,
  id: FormaSoundId,
  baseUrl = '/sounds/',
): Promise<void> {
  const res = await fetch(\`\${baseUrl}\${FORMA_SOUND_ASSETS[id]}\`);
  const buf = await ctx.decodeAudioData(await res.arrayBuffer());
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start(ctx.currentTime + ${(params.hapticSyncEnabled ? params.hapticOffsetMs : 0) / 1000});
}`;
}

function toCamelCase(snake: string): string {
  return snake.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function writeUint64BE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, 0, false);
  view.setUint32(offset + 4, value >>> 0, false);
}

function writeInt24LE(view: DataView, offset: number, val: number): void {
  const clamped = Math.max(-8388608, Math.min(8388607, val));
  view.setUint8(offset, clamped & 0xff);
  view.setUint8(offset + 1, (clamped >> 8) & 0xff);
  view.setUint8(offset + 2, (clamped >> 16) & 0xff);
}

function writeInt24BE(view: DataView, offset: number, val: number): void {
  const clamped = Math.max(-8388608, Math.min(8388607, val));
  view.setUint8(offset, (clamped >> 16) & 0xff);
  view.setUint8(offset + 1, (clamped >> 8) & 0xff);
  view.setUint8(offset + 2, clamped & 0xff);
}
