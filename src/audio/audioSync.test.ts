import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSpectrumBins,
  createAudioTelemetry,
  createBeatDetectorState,
} from './audioEngine';

test('analyzeSpectrumBins computes bass/mid/high bands and triggers beat pulse on sub-bass peak', () => {
  const detector = createBeatDetectorState();
  const out = createAudioTelemetry();
  const quiet = new Uint8Array(64).fill(10);

  for (let i = 0; i < 10; i++) {
    analyzeSpectrumBins(quiet, 0.016, detector, out);
  }
  assert.ok(out.bass < 0.1);
  assert.equal(out.beatPulse, 0);

  // Inject strong sub-bass transient across low bins
  const kick = new Uint8Array(64).fill(20);
  for (let i = 0; i < 6; i++) kick[i] = 235;
  analyzeSpectrumBins(kick, 0.016, detector, out);
  assert.equal(out.beatPulse, 1.0);
  assert.ok(out.bass > 0.15);

  analyzeSpectrumBins(kick, 0.016, detector, out);
  assert.ok(out.bass > 0.3);
  assert.equal(out.isActive, true);
});
