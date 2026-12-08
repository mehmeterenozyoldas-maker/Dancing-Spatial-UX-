import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoise3D } from 'simplex-noise';
import { computeCurlDivergence, computeCurlVector } from './curlField';
import { computeBeatPulse, computeRigSegments, createSegmentPool, type DanceStyle } from './rigs';
import {
  createVerletBuffers,
  resetVerletBuffers,
  stepVerletSimulation,
} from './verlet';

test('procedural rigs emit expected segment counts and finite coordinates', () => {
  const pool = createSegmentPool(24);

  const hCount = computeRigSegments('humanoid', 1.25, pool);
  assert.equal(hCount, 14);
  for (let i = 0; i < hCount; i++) {
    assert.ok(Number.isFinite(pool[i].ax));
    assert.ok(Number.isFinite(pool[i].by));
    assert.ok(pool[i].radius > 0);
  }

  const spCount = computeRigSegments('spider', 2.5, pool);
  assert.equal(spCount, 18);

  const snCount = computeRigSegments('snake', 0.75, pool);
  assert.equal(snCount, 14);
});

test('3D curl-of-potential field is divergence-free (solenoidal)', () => {
  const noise3D = createNoise3D(() => 0.314159);
  const out = { x: 0, y: 0, z: 0 };

  computeCurlVector(0.4, -0.3, 0.8, 1.5, 1.2, noise3D, out);
  assert.ok(Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z));

  const div = computeCurlDivergence(0.4, -0.3, 0.8, 1.5, 1.2, noise3D);
  assert.ok(Math.abs(div) < 1e-3, `Expected near-zero solenoidal divergence, got ${div}`);
});

test('XPBD Verlet solver preserves constraints, emits finite curvature & energy telemetry', () => {
  const pool = createSegmentPool(24);
  const segCount = computeRigSegments('humanoid', 0, pool);
  const buf = createVerletBuffers(120, 8);
  resetVerletBuffers(buf, pool, segCount);

  const noise3D = createNoise3D(() => 0.42);

  for (let step = 0; step < 12; step++) {
    stepVerletSimulation(
      buf,
      pool,
      segCount,
      {
        activeStrings: 120,
        gravity: -0.01,
        drag: 0.95,
        turbulence: 0.015,
        noiseScale: 2.0,
        curlFrequency: 1.6,
        bendingStiffness: 0.45,
        time: step * 0.016,
        dtScale: 1,
      },
      [{ x: 1.0, y: 0.5, z: 0.0, strength: 0.02, radius: 4.0 }],
      noise3D
    );
  }

  assert.ok(Number.isFinite(buf.telemetry.kineticEnergy));
  assert.ok(buf.telemetry.kineticEnergy >= 0);
  assert.ok(Number.isFinite(buf.telemetry.meanCurvature));
  assert.ok(buf.telemetry.meanCurvature >= 0 && buf.telemetry.meanCurvature <= 1);

  for (let s = 0; s < 120; s++) {
    const restLen = buf.segLength[s];
    const base = s * buf.pointsPerString * 3;
    for (let p = 0; p < buf.pointsPerString - 1; p++) {
      const iA = base + p * 3;
      const iB = iA + 3;
      const dx = buf.pos[iB] - buf.pos[iA];
      const dy = buf.pos[iB + 1] - buf.pos[iA + 1];
      const dz = buf.pos[iB + 2] - buf.pos[iA + 2];
      const dist = Math.hypot(dx, dy, dz);
      assert.ok(Number.isFinite(dist), `Expected finite distance for string ${s}`);
      assert.ok(
        Math.abs(dist - restLen) < restLen * 0.35,
        `Segment ${p} of string ${s} stretched too far: ${dist} vs ${restLen}`
      );
    }
  }
});

test('all dance styles produce finite conserved-length articulated motion and BPM beat pulse', () => {
  const styles: DanceStyle[] = ['groove', 'breakdance', 'ballet', 'vogue'];
  const poolA = createSegmentPool(24);
  const poolB = createSegmentPool(24);

  for (const style of styles) {
    const countA = computeRigSegments('humanoid', 0.1, poolA, style, 128);
    const countB = computeRigSegments('humanoid', 0.45, poolB, style, 128);
    assert.equal(countA, 14);
    assert.equal(countB, 14);

    // Conserved upper-arm length (seg 3) and thigh length (seg 8)
    const upperArmLenA = Math.hypot(
      poolA[3].bx - poolA[3].ax,
      poolA[3].by - poolA[3].ay,
      poolA[3].bz - poolA[3].az
    );
    const upperArmLenB = Math.hypot(
      poolB[3].bx - poolB[3].ax,
      poolB[3].by - poolB[3].ay,
      poolB[3].bz - poolB[3].az
    );
    assert.ok(Math.abs(upperArmLenA - 0.48) < 1e-4, `Upper arm length drift in ${style}`);
    assert.ok(Math.abs(upperArmLenB - 0.48) < 1e-4, `Upper arm length drift in ${style}`);

    // Character moves noticeably between beats
    const handDelta = Math.hypot(
      poolB[4].bx - poolA[4].bx,
      poolB[4].by - poolA[4].by,
      poolB[4].bz - poolA[4].bz
    );
    assert.ok(handDelta > 0.05, `Expected clear hand choreography delta in ${style}, got ${handDelta}`);
  }

  const downbeat = computeBeatPulse(0.0, 120);
  const offbeat = computeBeatPulse(0.25, 120);
  assert.ok(downbeat > 0.95 && offbeat < 0.05);
});
