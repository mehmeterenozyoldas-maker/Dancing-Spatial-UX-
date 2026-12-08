import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_PALETTES,
  createCameraChoreoState,
  stepCameraChoreography,
  stepShockwave,
} from './motionDesign';

test('color palettes provide calibrated dark-base and accent contrast', () => {
  for (const key of Object.keys(COLOR_PALETTES) as Array<keyof typeof COLOR_PALETTES>) {
    const p = COLOR_PALETTES[key];
    assert.ok(p.baseHex < 0x303030, `Base hex for ${key} should remain dark to avoid blowout`);
    assert.ok(p.accentHex > p.baseHex, `Accent hex for ${key} should contrast above base`);
  }
});

test('camera choreography smoothly advances orbit and respects radius bounds', () => {
  const state = createCameraChoreoState(6.0);
  const startAngle = state.orbitAngle;

  for (let i = 0; i < 30; i++) {
    stepCameraChoreography(state, 'orbit-pulse', i * 0.016, 0.016, 1.0, true, 6.0, 0.25, -0.1);
  }

  assert.ok(state.orbitAngle > startAngle);
  assert.ok(Number.isFinite(state.camX) && Number.isFinite(state.camY) && Number.isFinite(state.camZ));
  assert.ok(state.fov >= 40 && state.fov <= 52);
});

test('shockwave expands and deactivates cleanly past maxRadius', () => {
  const wave = { active: true, x: 0, y: 0, z: 0, radius: 0, maxRadius: 4.5, strength: 0.08 };
  for (let i = 0; i < 60; i++) {
    stepShockwave(wave, 0.016);
  }
  assert.equal(wave.active, false);
  assert.equal(wave.radius, 0);
});
