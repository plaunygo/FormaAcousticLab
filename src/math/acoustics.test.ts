import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL_PRESETS, DEFAULT_SYNTH_PARAMS } from '../tokens/materials';
import { solveHuntCrossleyPulse } from './huntCrossley';
import { synthesizeMinnaertMeniscus } from './minnaert';
import { computeModeDecayRate } from './thermoelastic';
import { bakeMindlinReissnerPlate } from './mindlinFdtd';
import { hzToBark, hzToErb, checkOvertoneMasking } from './erb';
import { computeIso226Gain } from './iso226';
import { synthesizeMotif } from './earconSynth';
import { encodeCafBinary, encodeWavBinary, generateIntegrationCode } from './exportEncoders';
import { synthesizeWaveguideString } from './waveguideString';
import { synthesizeHelmholtzCavity } from './helmholtzCavity';
import { synthesizeStickSlipFriction } from './stickSlipFriction';
import { synthesizeBesselDoublet } from './besselDoublet';

test('Hunt-Crossley contact pulse produces smooth pre-touch cushion and positive force', () => {
  const res = solveHuntCrossleyPulse(44100, 0.27, 6.4, 1.0);
  assert.ok(res.excitation.length > 100);
  assert.equal(res.excitation[0], 0);
  const peak = Math.max(...res.excitation);
  assert.ok(peak > 0.2 && peak <= 1.01);
});

test('Thermoelastic f^2 decay increases loss rate for higher frequencies', () => {
  const lowRate = computeModeDecayRate(300, 120, 0.85, 0.7);
  const highRate = computeModeDecayRate(3000, 120, 0.85, 0.7);
  assert.ok(highRate > lowRate * 3);
});

test('ERB and ISO 226 preserve cochlear separation and tame 3.5 kHz resonance', () => {
  assert.ok(hzToErb(1000) > 100);
  assert.ok(hzToBark(3000) > 15);
  const clean = checkOvertoneMasking([392, 588, 900, 1450]);
  assert.equal(clean.hasMaskingRisk, false);
  const masked = checkOvertoneMasking([1000, 1040]);
  assert.equal(masked.hasMaskingRisk, true);
  assert.ok(computeIso226Gain(3550, true) < 0.7);
  assert.ok(computeIso226Gain(180, true) > 1.1);
});

test('Mindlin-Reissner FDTD bakes bounded stereo impulse', () => {
  const bake = bakeMindlinReissnerPlate(44100, 392, 1.0, 0.88, 0.72, 60);
  assert.ok(bake.impulseLeft.length > 1000);
  assert.equal(bake.impulseLeft.length, bake.impulseRight.length);
  for (let i = 0; i < bake.impulseLeft.length; i++) {
    assert.ok(Number.isFinite(bake.impulseLeft[i]));
    assert.ok(Math.abs(bake.impulseLeft[i]) <= 1.0);
  }
});

test('New physical models (Waveguide, Helmholtz, Stick-Slip, Bessel Doublet) produce bounded energy across all 16 materials', () => {
  assert.equal(MATERIAL_PRESETS.length, 16);
  const exc = solveHuntCrossleyPulse(44100, 0.5, 3.0, 1.0).excitation;
  const wg = synthesizeWaveguideString(44100, 523, 110, 0.6, exc, 0.68);
  const hh = synthesizeHelmholtzCavity(44100, 340, 68, 0.72);
  const ss = synthesizeStickSlipFriction(44100, 245, 52, 0.52);
  const bd = synthesizeBesselDoublet(44100, 784, 160, 2.2, 0.58);

  for (const buf of [wg, hh, ss, bd]) {
    assert.ok(buf.length > 500);
    const maxAmp = Math.max(...buf.map((x) => Math.abs(x)));
    assert.ok(maxAmp > 0.01 && maxAmp <= 1.0);
  }

  for (const preset of MATERIAL_PRESETS) {
    const out = synthesizeMotif(preset, 'click', { ...DEFAULT_SYNTH_PARAMS }, null, 0);
    assert.ok(Number.isFinite(out.metrics.sharpnessAcum));
    assert.ok(out.left.length > 1000);
  }
});

test('Full synthesizer computes valid psychoacoustics and exports WAV + CAF + Swift code', () => {
  const glass = MATERIAL_PRESETS[0];
  const synth = synthesizeMotif(glass, 'confirm', { ...DEFAULT_SYNTH_PARAMS }, null, 0);
  assert.equal(synth.noteMarkersMs.length, 2);
  assert.ok(synth.metrics.centroidHz > 100);
  assert.ok(synth.metrics.sharpnessAcum > 0.1 && synth.metrics.sharpnessAcum < 4.0);
  assert.ok(synth.metrics.warmthIndex >= 20 && synth.metrics.warmthIndex <= 99);

  const wav16 = encodeWavBinary(synth.left, synth.right, 44100, 16);
  assert.equal(String.fromCharCode(wav16[0], wav16[1], wav16[2], wav16[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav16[8], wav16[9], wav16[10], wav16[11]), 'WAVE');

  const caf24 = encodeCafBinary(synth.left, synth.right, 44100, 24);
  assert.equal(String.fromCharCode(caf24[0], caf24[1], caf24[2], caf24[3]), 'caff');

  const swift = generateIntegrationCode('swift', glass, { ...DEFAULT_SYNTH_PARAMS }, 'caf');
  assert.ok(swift.includes('NSHapticFeedbackManager'));
  assert.ok(swift.includes('liquid_glass_silk_confirm.caf'));

  const minnaert = synthesizeMinnaertMeniscus(44100, 460, 80, 0.7);
  assert.ok(minnaert.length > 1000);
});

test('14 UI motifs, speaker targets, 2D plate strike, Bark bands, and AHAP CoreHaptics work end-to-end', async () => {
  const { EARCON_MOTIFS } = await import('../tokens/motifs');
  const { generateAhapJson } = await import('./exportEncoders');
  const { computePlateStrike } = await import('./plateStrike');
  assert.equal(EARCON_MOTIFS.length, 14);

  const mat = MATERIAL_PRESETS[0];
  for (const motif of EARCON_MOTIFS) {
    const out = synthesizeMotif(
      mat,
      motif.id,
      { ...DEFAULT_SYNTH_PARAMS, speakerTarget: 'iphone', strikeX: 0.85, strikeY: 0.2 },
      null,
      2,
    );
    assert.equal(out.metrics.barkBands.length, 24);
    assert.ok(out.left.length > 1000);
  }

  const center = computePlateStrike(0.5, 0.5);
  const edge = computePlateStrike(0.9, 0.5);
  assert.ok(edge.overtoneGain > center.overtoneGain);
  assert.ok(edge.doubletGain > center.doubletGain);

  const ahap = JSON.parse(generateAhapJson(mat, 'warning', { ...DEFAULT_SYNTH_PARAMS }));
  assert.equal(ahap.Version, 1.0);
  assert.equal(ahap.Metadata.Motif, 'warning');
  assert.ok(Array.isArray(ahap.Pattern) && ahap.Pattern.length >= 2);
});

