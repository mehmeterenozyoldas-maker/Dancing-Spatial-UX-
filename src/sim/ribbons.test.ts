import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSilkRibbonBuffers,
  extractRibbonAnchors,
  resetSilkRibbonBuffers,
  stepSilkRibbons,
  type RibbonAnchorPoint,
} from './ribbons';
import { computeRigSegments, createSegmentPool } from './rigs';

test('silk ribbon ring buffers extrude finite triangle strips from extremity anchors', () => {
  const pool = createSegmentPool(24);
  const ribbons = createSilkRibbonBuffers(5, 32);
  const anchors: RibbonAnchorPoint[] = Array.from({ length: 5 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    width: 0.05,
  }));

  for (let frame = 0; frame < 16; frame++) {
    const count = computeRigSegments('humanoid', frame * 0.05, pool, 'breakdance', 124);
    extractRibbonAnchors('humanoid', pool, count, anchors);
    stepSilkRibbons(ribbons, anchors, 28, 0, 0.3, 6.0, 0.6, true);
  }

  for (let r = 0; r < 5; r++) {
    assert.equal(ribbons.filledCounts[r], 16);
  }

  let nonZeroAlpha = 0;
  for (let i = 0; i < ribbons.alphas.length; i++) {
    assert.ok(Number.isFinite(ribbons.vertices[i * 3]));
    assert.ok(Number.isFinite(ribbons.alphas[i]));
    if (ribbons.alphas[i] > 0.01) nonZeroAlpha++;
  }
  assert.ok(nonZeroAlpha > 20, 'Expected visible extruded ribbon trail samples');

  resetSilkRibbonBuffers(ribbons);
  assert.equal(ribbons.filledCounts[0], 0);
});
