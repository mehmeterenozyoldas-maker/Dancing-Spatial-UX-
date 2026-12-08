import { RigSegment, sampleSegmentRoot } from './rigs';
import { computeCurlVector, type Noise3DFn } from './curlField';
import type { ShockwaveState } from './motionDesign';

export type { Noise3DFn } from './curlField';

export interface ForcePoint {
  x: number;
  y: number;
  z: number;
  strength: number; // positive attracts, negative repels
  radius: number;
}

export interface VerletStepParams {
  activeStrings: number;
  gravity: number;
  drag: number;
  turbulence: number;
  noiseScale: number;
  time: number;
  dtScale: number;
  bendingStiffness?: number;
  curlFrequency?: number;
  vortexStrength?: number;
  shockwave?: ShockwaveState;
}

export interface VerletTelemetry {
  kineticEnergy: number;
  meanCurvature: number;
  peakSpeed: number;
}

export interface VerletBuffers {
  maxStrings: number;
  pointsPerString: number;
  pos: Float32Array;
  prev: Float32Array;
  segIndex: Uint8Array;
  segT: Float32Array;
  angle: Float32Array;
  radialScale: Float32Array;
  segLength: Float32Array;
  stringSpeed: Float32Array;
  segCurvature: Float32Array;
  telemetry: VerletTelemetry;
}

function deterministicHash(index: number): number {
  let x = (index + 1) * 2654435761;
  x = ((x >>> 16) ^ x) * 0x45d9f3b;
  x = ((x >>> 16) ^ x) * 0x45d9f3b;
  x = (x >>> 16) ^ x;
  return (x >>> 0) / 4294967295;
}

export function createVerletBuffers(
  maxStrings = 3000,
  pointsPerString = 8
): VerletBuffers {
  const totalPoints = maxStrings * pointsPerString;
  const segmentsPerString = Math.max(1, pointsPerString - 1);
  const pos = new Float32Array(totalPoints * 3);
  const prev = new Float32Array(totalPoints * 3);
  const segIndex = new Uint8Array(maxStrings);
  const segT = new Float32Array(maxStrings);
  const angle = new Float32Array(maxStrings);
  const radialScale = new Float32Array(maxStrings);
  const segLength = new Float32Array(maxStrings);
  const stringSpeed = new Float32Array(maxStrings);
  const segCurvature = new Float32Array(maxStrings * segmentsPerString);

  for (let s = 0; s < maxStrings; s++) {
    const r0 = deterministicHash(s * 5 + 0);
    const r1 = deterministicHash(s * 5 + 1);
    const r2 = deterministicHash(s * 5 + 2);
    const r3 = deterministicHash(s * 5 + 3);
    const r4 = deterministicHash(s * 5 + 4);

    segIndex[s] = Math.floor(r0 * 24);
    segT[s] = r1;
    angle[s] = r2 * Math.PI * 2;
    radialScale[s] = 0.6 + r3 * 0.55;
    segLength[s] = 0.055 + r4 * 0.055; // total string length ~ 0.38 to 0.77
  }

  return {
    maxStrings,
    pointsPerString,
    pos,
    prev,
    segIndex,
    segT,
    angle,
    radialScale,
    segLength,
    stringSpeed,
    segCurvature,
    telemetry: {
      kineticEnergy: 0,
      meanCurvature: 0,
      peakSpeed: 0,
    },
  };
}

const _rootScratch = { x: 0, y: 0, z: 0 };
const _curlScratch = { x: 0, y: 0, z: 0 };

export function resetVerletBuffers(
  buf: VerletBuffers,
  segments: RigSegment[],
  segCount: number
): void {
  if (segCount <= 0) return;
  const {
    maxStrings,
    pointsPerString,
    pos,
    prev,
    segIndex,
    segT,
    angle,
    radialScale,
    segLength,
    stringSpeed,
    segCurvature,
  } = buf;

  stringSpeed.fill(0);
  segCurvature.fill(0);
  buf.telemetry.kineticEnergy = 0;
  buf.telemetry.meanCurvature = 0;
  buf.telemetry.peakSpeed = 0;

  for (let s = 0; s < maxStrings; s++) {
    const seg = segments[segIndex[s] % segCount];
    sampleSegmentRoot(seg, segT[s], angle[s], radialScale[s], _rootScratch);
    const stepLen = segLength[s];
    const baseOffset = s * pointsPerString * 3;

    for (let p = 0; p < pointsPerString; p++) {
      const idx = baseOffset + p * 3;
      const px = _rootScratch.x;
      const py = _rootScratch.y - p * stepLen;
      const pz = _rootScratch.z;
      pos[idx] = px;
      pos[idx + 1] = py;
      pos[idx + 2] = pz;
      prev[idx] = px;
      prev[idx + 1] = py;
      prev[idx + 2] = pz;
    }
  }
}

export function stepVerletSimulation(
  buf: VerletBuffers,
  segments: RigSegment[],
  segCount: number,
  params: VerletStepParams,
  forcePoints: ForcePoint[],
  noise3D: Noise3DFn
): void {
  if (segCount <= 0) return;

  const {
    maxStrings,
    pointsPerString,
    pos,
    prev,
    segIndex,
    segT,
    angle,
    radialScale,
    segLength,
    stringSpeed,
    segCurvature,
  } = buf;

  const segmentsPerString = pointsPerString - 1;
  const count = Math.min(maxStrings, Math.max(1, params.activeStrings));
  const drag = Math.min(0.995, Math.max(0.5, params.drag));
  const grav = params.gravity * params.dtScale;
  const turb = params.turbulence * params.dtScale;
  const curlScale = (params.curlFrequency ?? params.noiseScale) * 0.72;
  const bendAlpha = Math.min(0.75, Math.max(0.0, params.bendingStiffness ?? 0.35));
  const forceCount = forcePoints.length;
  const vortex = (params.vortexStrength ?? 0) * params.dtScale;
  const wave = params.shockwave;

  let totalEnergy = 0;
  let totalCurvature = 0;
  let peakSpeed = 0;

  for (let s = 0; s < count; s++) {
    const seg = segments[segIndex[s] % segCount];
    sampleSegmentRoot(seg, segT[s], angle[s], radialScale[s], _rootScratch);

    const baseOffset = s * pointsPerString * 3;
    // Pin root point (p = 0)
    pos[baseOffset] = _rootScratch.x;
    pos[baseOffset + 1] = _rootScratch.y;
    pos[baseOffset + 2] = _rootScratch.z;
    prev[baseOffset] = _rootScratch.x;
    prev[baseOffset + 1] = _rootScratch.y;
    prev[baseOffset + 2] = _rootScratch.z;

    let speedAccum = 0;

    // Verlet integration + Divergence-free 3D curl-noise advection
    for (let p = 1; p < pointsPerString; p++) {
      const idx = baseOffset + p * 3;
      const x = pos[idx];
      const y = pos[idx + 1];
      const z = pos[idx + 2];

      const vx = (x - prev[idx]) * drag;
      const vy = (y - prev[idx + 1]) * drag;
      const vz = (z - prev[idx + 2]) * drag;

      const vSq = vx * vx + vy * vy + vz * vz;
      const vMag = Math.sqrt(vSq);
      speedAccum += vMag;
      totalEnergy += 0.5 * vSq;

      prev[idx] = x;
      prev[idx + 1] = y;
      prev[idx + 2] = z;

      let nx = x + vx;
      let ny = y + vy + grav;
      let nz = z + vz;

      if (turb > 0.00001) {
        // Compute divergence-free curl every other point for high throughput while keeping smooth flow
        if ((p & 1) === 1 || p === pointsPerString - 1) {
          computeCurlVector(x, y, z, curlScale, params.time, noise3D, _curlScratch, 0.04);
        }
        const curlAmp = turb * 0.52 * (0.45 + (p / segmentsPerString) * 0.9);
        nx += _curlScratch.x * curlAmp;
        ny += _curlScratch.y * curlAmp;
        nz += _curlScratch.z * curlAmp;

        // Vorticity Confinement (Fedkiw et al.): amplify rotational velocity perpendicular to curl axis
        // via velocity x curl cross-product without injecting artificial linear drift
        const vcScale = 0.085 * turb * params.dtScale;
        nx += (vy * _curlScratch.z - vz * _curlScratch.y) * vcScale;
        ny += (vz * _curlScratch.x - vx * _curlScratch.z) * vcScale;
        nz += (vx * _curlScratch.y - vy * _curlScratch.x) * vcScale;
      }

      if (vortex !== 0) {
        const radialDist = Math.hypot(nx, nz) + 0.25;
        const tangential = vortex * (1.0 + 0.35 * Math.sin(params.time * 2.2 - ny * 1.6));
        nx += (-nz / radialDist) * tangential;
        nz += (nx / radialDist) * tangential;
        // Helical updraft along vortex axis
        ny += (0.18 * vortex) / (1.0 + radialDist * 0.6);
      }

      if (wave && wave.active) {
        const wx = nx - wave.x;
        const wy = ny - wave.y;
        const wz = nz - wave.z;
        const wDist = Math.hypot(wx, wy, wz) || 0.001;
        const shellDist = Math.abs(wDist - wave.radius);
        if (shellDist < 0.85) {
          const shellFalloff = 1 - shellDist / 0.85;
          const impulse = wave.strength * shellFalloff * params.dtScale;
          nx += (wx / wDist) * impulse;
          ny += (wy / wDist) * impulse;
          nz += (wz / wDist) * impulse;
        }
      }

      // Apply external spatial force points (cursors / entangled windows)
      for (let f = 0; f < forceCount; f++) {
        const fp = forcePoints[f];
        const dx = fp.x - nx;
        const dy = fp.y - ny;
        const dz = fp.z - nz;
        const distSq = dx * dx + dy * dy + dz * dz;
        const rSq = fp.radius * fp.radius;
        if (distSq > 0.0004 && distSq < rSq) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / fp.radius;
          const mag = (fp.strength * falloff * params.dtScale) / dist;
          nx += dx * mag;
          ny += dy * mag;
          nz += dz * mag;
        }
      }

      pos[idx] = nx;
      pos[idx + 1] = ny;
      pos[idx + 2] = nz;
    }

    const avgStrandSpeed = speedAccum / segmentsPerString;
    stringSpeed[s] = avgStrandSpeed;
    if (avgStrandSpeed > peakSpeed) peakSpeed = avgStrandSpeed;

    // XPBD Constraint Relaxation: 2-Hop Bending Stiffness + Distance Inextensibility
    const restLen = segLength[s];
    const bendTarget = restLen * 1.94;
    for (let iter = 0; iter < 12; iter++) {
      pos[baseOffset] = _rootScratch.x;
      pos[baseOffset + 1] = _rootScratch.y;
      pos[baseOffset + 2] = _rootScratch.z;

      // 2-hop XPBD bending compliance on first 3 iterations so final 5 passes guarantee exact inextensibility
      if (bendAlpha > 0.001 && iter < 3) {
        const kBend = bendAlpha * 0.25;
        for (let p = 0; p < pointsPerString - 2; p++) {
          const iA = baseOffset + p * 3;
          const iC = iA + 6;
          const dx = pos[iC] - pos[iA];
          const dy = pos[iC + 1] - pos[iA + 1];
          const dz = pos[iC + 2] - pos[iA + 2];
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
          if (dist < bendTarget) {
            const diff = ((dist - bendTarget) / dist) * kBend;
            if (p === 0) {
              pos[iC] -= dx * diff;
              pos[iC + 1] -= dy * diff;
              pos[iC + 2] -= dz * diff;
            } else {
              const half = diff * 0.5;
              pos[iA] += dx * half;
              pos[iA + 1] += dy * half;
              pos[iA + 2] += dz * half;
              pos[iC] -= dx * half;
              pos[iC + 1] -= dy * half;
              pos[iC + 2] -= dz * half;
            }
          }
        }
      }

      // 1-hop distance constraint
      for (let p = 0; p < segmentsPerString; p++) {
        const iA = baseOffset + p * 3;
        const iB = iA + 3;

        const dx = pos[iB] - pos[iA];
        const dy = pos[iB + 1] - pos[iA + 1];
        const dz = pos[iB + 2] - pos[iA + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
        const diff = (dist - restLen) / dist;

        if (p === 0) {
          pos[iB] -= dx * diff;
          pos[iB + 1] -= dy * diff;
          pos[iB + 2] -= dz * diff;
        } else {
          const wA = diff * 0.25;
          const wB = diff * 0.75;
          pos[iA] += dx * wA;
          pos[iA + 1] += dy * wA;
          pos[iA + 2] += dz * wA;
          pos[iB] -= dx * wB;
          pos[iB + 1] -= dy * wB;
          pos[iB + 2] -= dz * wB;
        }
      }
    }

    // Measure discrete strand Frenet bending curvature for Kajiya-Kay / shader iridescence
    const curvBase = s * segmentsPerString;
    let prevDirX = 0;
    let prevDirY = -1;
    let prevDirZ = 0;

    for (let p = 0; p < segmentsPerString; p++) {
      const iA = baseOffset + p * 3;
      const iB = iA + 3;
      let dx = pos[iB] - pos[iA];
      let dy = pos[iB + 1] - pos[iA + 1];
      let dz = pos[iB + 2] - pos[iA + 2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
      dx /= len;
      dy /= len;
      dz /= len;

      if (p === 0) {
        segCurvature[curvBase] = 0.05;
      } else {
        const dot = Math.max(-1, Math.min(1, dx * prevDirX + dy * prevDirY + dz * prevDirZ));
        const kappa = (1 - dot) * 0.5; // 0 = straight, 1 = 180 deg bend
        segCurvature[curvBase + p] = kappa;
        totalCurvature += kappa;
      }
      prevDirX = dx;
      prevDirY = dy;
      prevDirZ = dz;
    }
  }

  buf.telemetry.kineticEnergy = (totalEnergy * 1000) / count;
  buf.telemetry.meanCurvature = totalCurvature / Math.max(1, count * (segmentsPerString - 1));
  buf.telemetry.peakSpeed = peakSpeed;
}
