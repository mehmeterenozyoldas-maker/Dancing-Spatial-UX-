import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIRECTOR_SHOT_SEQUENCE,
  createDirectorCameraState,
  extractRigCoreCenter,
  stepDirectorCamera,
} from './director';
import { computeRigSegments, createSegmentPool } from './rigs';

test('director sequencer advances through shots every barsPerCut bars', () => {
  const state = createDirectorCameraState(6.0);
  // At 120 BPM, 1 beat = 0.5s, 1 bar = 2.0s. With barsPerCut = 4, 1 shot = 8.0s.
  stepDirectorCamera(state, {
    time: 1.0,
    dt: 0.016,
    simSpeed: 1,
    isPlaying: true,
    bpm: 120,
    barsPerCut: 4,
    lockedShotId: null,
    baseRadius: 6.0,
    motionPreset: 'kinetic',
    mouseNDCX: 0,
    mouseNDCY: 0,
    beatPulse: 0.5,
    audioEnergy: 0.3,
    coreX: 0,
    coreY: 0,
    coreZ: 0,
  });
  assert.equal(state.barNumber, 1);
  assert.equal(state.activeShotId, DIRECTOR_SHOT_SEQUENCE[0].id);

  // Advance past 8.5s -> Bar 5 -> Shot index 1 (low-hero)
  for (let i = 0; i < 40; i++) {
    stepDirectorCamera(state, {
      time: 8.5 + i * 0.016,
      dt: 0.016,
      simSpeed: 1,
      isPlaying: true,
      bpm: 120,
      barsPerCut: 4,
      lockedShotId: null,
      baseRadius: 6.0,
      motionPreset: 'kinetic',
      mouseNDCX: 0,
      mouseNDCY: 0,
      beatPulse: 0.2,
      audioEnergy: 0.4,
      coreX: 0.1,
      coreY: 0.05,
      coreZ: -0.1,
    });
  }
  assert.equal(state.barNumber, 5);
  assert.equal(state.activeShotId, 'low-hero');
  assert.ok(state.focusDistance > 1.5 && Number.isFinite(state.focusDistance));
});

test('lockedShotId holds requested shot framing cleanly', () => {
  const state = createDirectorCameraState(6.0);
  for (let i = 0; i < 120; i++) {
    stepDirectorCamera(state, {
      time: 20 + i * 0.016,
      dt: 0.016,
      simSpeed: 1,
      isPlaying: true,
      bpm: 120,
      barsPerCut: 4,
      lockedShotId: 'zenith',
      baseRadius: 6.0,
      motionPreset: 'kinetic',
      mouseNDCX: 0,
      mouseNDCY: 0,
      beatPulse: 0,
      audioEnergy: 0,
      coreX: 0,
      coreY: 0,
      coreZ: 0,
    });
  }
  assert.equal(state.activeShotId, 'zenith');
  assert.ok(state.camY > 2.2, `Expected elevated zenith camY, got ${state.camY}`);
});

test('extractRigCoreCenter finds finite torso center for humanoid rig', () => {
  const pool = createSegmentPool(24);
  const count = computeRigSegments('humanoid', 0.8, pool, 'groove', 120);
  const core = { x: 0, y: 0, z: 0 };
  extractRigCoreCenter(pool, count, core);
  assert.ok(Number.isFinite(core.x) && Number.isFinite(core.y) && Number.isFinite(core.z));
});
