import type { RigSegment, RigType } from './rigs';

export interface RibbonAnchorPoint {
  x: number;
  y: number;
  z: number;
  width: number;
}

export interface SilkRibbonBuffers {
  ribbonCount: number;
  maxHistory: number;
  history: Float32Array; // [ribbon * maxHistory * 3]
  widths: Float32Array; // [ribbon * maxHistory]
  filledCounts: Uint16Array;
  vertices: Float32Array; // [ribbon * maxHistory * 2 * 3] (2 verts per sample)
  uvs: Float32Array; // [ribbon * maxHistory * 2 * 2]
  alphas: Float32Array; // [ribbon * maxHistory * 2]
  indices: Uint16Array;
}

export const SILK_RIBBON_COUNT = 5;
export const SILK_MAX_HISTORY = 48;

export function createSilkRibbonBuffers(
  ribbonCount = SILK_RIBBON_COUNT,
  maxHistory = SILK_MAX_HISTORY
): SilkRibbonBuffers {
  const vertsPerRibbon = maxHistory * 2;
  const quadsPerRibbon = maxHistory - 1;
  const indices = new Uint16Array(ribbonCount * quadsPerRibbon * 6);

  let idxPtr = 0;
  for (let r = 0; r < ribbonCount; r++) {
    const vBase = r * vertsPerRibbon;
    for (let s = 0; s < quadsPerRibbon; s++) {
      const a = vBase + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices[idxPtr++] = a;
      indices[idxPtr++] = b;
      indices[idxPtr++] = c;
      indices[idxPtr++] = b;
      indices[idxPtr++] = d;
      indices[idxPtr++] = c;
    }
  }

  const uvs = new Float32Array(ribbonCount * vertsPerRibbon * 2);
  for (let r = 0; r < ribbonCount; r++) {
    for (let s = 0; s < maxHistory; s++) {
      const u = s / (maxHistory - 1);
      const off = (r * vertsPerRibbon + s * 2) * 2;
      uvs[off] = u;
      uvs[off + 1] = 0;
      uvs[off + 2] = u;
      uvs[off + 3] = 1;
    }
  }

  return {
    ribbonCount,
    maxHistory,
    history: new Float32Array(ribbonCount * maxHistory * 3),
    widths: new Float32Array(ribbonCount * maxHistory),
    filledCounts: new Uint16Array(ribbonCount),
    vertices: new Float32Array(ribbonCount * vertsPerRibbon * 3),
    uvs,
    alphas: new Float32Array(ribbonCount * vertsPerRibbon),
    indices,
  };
}

export function resetSilkRibbonBuffers(buf: SilkRibbonBuffers): void {
  buf.filledCounts.fill(0);
  buf.alphas.fill(0);
  buf.vertices.fill(0);
}

/**
 * Extracts 5 key extremity/core anchor world positions from the active rig segments
 * (left hand, right hand, left ankle, right ankle, thoracic core — or radial/spine tips).
 */
export function extractRibbonAnchors(
  rigType: RigType,
  segments: RigSegment[],
  segCount: number,
  out: RibbonAnchorPoint[]
): void {
  if (segCount <= 0) return;

  if (rigType === 'humanoid' && segCount >= 14) {
    // Seg 4: L forearm end (wrist), Seg 6: R forearm end (wrist),
    // Seg 9: L shin end (ankle), Seg 11: R shin end (ankle), Seg 1: Upper Spine core
    const picks = [4, 6, 9, 11, 1];
    const baseWidths = [0.055, 0.055, 0.048, 0.048, 0.072];
    for (let i = 0; i < 5; i++) {
      const s = segments[picks[i]];
      out[i].x = picks[i] === 1 ? (s.ax + s.bx) * 0.5 : s.bx;
      out[i].y = picks[i] === 1 ? (s.ay + s.by) * 0.5 : s.by;
      out[i].z = picks[i] === 1 ? (s.az + s.bz) * 0.5 : s.bz;
      out[i].width = baseWidths[i];
    }
  } else if (rigType === 'spider' && segCount >= 10) {
    const picks = [3, 5, 7, 9, 0];
    for (let i = 0; i < 5; i++) {
      const s = segments[Math.min(picks[i], segCount - 1)];
      out[i].x = s.bx;
      out[i].y = s.by;
      out[i].z = s.bz;
      out[i].width = i === 4 ? 0.068 : 0.046;
    }
  } else {
    // Snake / general chain: distribute along chain head, mids, tail
    for (let i = 0; i < 5; i++) {
      const idx = Math.min(
        segCount - 1,
        Math.round((i / 4) * (segCount - 1))
      );
      const s = segments[idx];
      out[i].x = s.bx;
      out[i].y = s.by;
      out[i].z = s.bz;
      out[i].width = i === 0 ? 0.072 : 0.048;
    }
  }
}

/**
 * Advances the silk ribbon trail buffers using zero-GC circular shifting and
 * computes camera-facing extruded ribbon triangle strip vertices.
 */
export function stepSilkRibbons(
  buf: SilkRibbonBuffers,
  anchors: RibbonAnchorPoint[],
  activeHistoryLength: number,
  camX: number,
  camY: number,
  camZ: number,
  energyScale: number,
  advanceSamples: boolean
): void {
  const { ribbonCount, maxHistory, history, widths, filledCounts, vertices, alphas } = buf;
  const activeLen = Math.max(6, Math.min(maxHistory, Math.round(activeHistoryLength)));

  for (let r = 0; r < ribbonCount; r++) {
    const anchor = anchors[r];
    if (!anchor) continue;

    const hBase = r * maxHistory * 3;
    const wBase = r * maxHistory;

    if (advanceSamples) {
      const limit = Math.min(activeLen - 1, filledCounts[r]);
      for (let s = limit; s >= 1; s--) {
        const dst3 = hBase + s * 3;
        const src3 = hBase + (s - 1) * 3;
        history[dst3] = history[src3];
        history[dst3 + 1] = history[src3 + 1];
        history[dst3 + 2] = history[src3 + 2];
        widths[wBase + s] = widths[wBase + s - 1];
      }
      history[hBase] = anchor.x;
      history[hBase + 1] = anchor.y;
      history[hBase + 2] = anchor.z;

      // Measure instantaneous velocity to swell width on swift movements
      let speedBoost = 1.0;
      if (filledCounts[r] > 0) {
        const dx = anchor.x - history[hBase + 3];
        const dy = anchor.y - history[hBase + 4];
        const dz = anchor.z - history[hBase + 5];
        const dist = Math.hypot(dx, dy, dz);
        speedBoost = 0.85 + Math.min(1.65, dist * 9.5);
      }
      widths[wBase] = anchor.width * speedBoost * (0.88 + energyScale * 0.55);
      filledCounts[r] = Math.min(activeLen, filledCounts[r] + 1);
    }

    const filled = Math.min(activeLen, filledCounts[r]);
    const vBase = r * maxHistory * 2 * 3;
    const aBase = r * maxHistory * 2;

    for (let s = 0; s < maxHistory; s++) {
      const sampleIdx = Math.min(s, Math.max(0, filled - 1));
      const p3 = hBase + sampleIdx * 3;
      const px = filled > 0 ? history[p3] : anchor.x;
      const py = filled > 0 ? history[p3 + 1] : anchor.y;
      const pz = filled > 0 ? history[p3 + 2] : anchor.z;

      // Tangent along trail
      let tx = 0;
      let ty = 1;
      let tz = 0;
      if (filled >= 2) {
        const prevIdx = Math.max(0, sampleIdx - 1);
        const nextIdx = Math.min(filled - 1, sampleIdx + 1);
        const pPrev = hBase + prevIdx * 3;
        const pNext = hBase + nextIdx * 3;
        tx = history[pNext] - history[pPrev];
        ty = history[pNext + 1] - history[pPrev + 1];
        tz = history[pNext + 2] - history[pPrev + 2];
        const tLen = Math.hypot(tx, ty, tz);
        if (tLen > 1e-5) {
          tx /= tLen;
          ty /= tLen;
          tz /= tLen;
        }
      }

      // Camera view direction -> Sideways billboard binormal = normalize(cross(tangent, toCam))
      let vx = camX - px;
      let vy = camY - py;
      let vz = camZ - pz;
      const vLen = Math.hypot(vx, vy, vz) || 1;
      vx /= vLen;
      vy /= vLen;
      vz /= vLen;

      let sx = ty * vz - tz * vy;
      let sy = tz * vx - tx * vz;
      let sz = tx * vy - ty * vx;
      const sLen = Math.hypot(sx, sy, sz);
      if (sLen > 1e-5) {
        sx /= sLen;
        sy /= sLen;
        sz /= sLen;
      } else {
        sx = 1;
        sy = 0;
        sz = 0;
      }

      const ageNorm = activeLen > 1 ? Math.min(1, s / (activeLen - 1)) : 1;
      const headTaper = s === 0 ? 0.45 : Math.sin(Math.min(1, s / 4) * Math.PI * 0.5);
      const tailFade = Math.pow(1 - ageNorm, 1.55);
      const isVisibleSample = s < filled && filled >= 2;
      const halfW = isVisibleSample
        ? widths[wBase + sampleIdx] * 0.5 * tailFade * (0.65 + 0.35 * headTaper)
        : 0;

      const vOff = vBase + s * 6;
      vertices[vOff] = px - sx * halfW;
      vertices[vOff + 1] = py - sy * halfW;
      vertices[vOff + 2] = pz - sz * halfW;

      vertices[vOff + 3] = px + sx * halfW;
      vertices[vOff + 4] = py + sy * halfW;
      vertices[vOff + 5] = pz + sz * halfW;

      const alphaVal = isVisibleSample ? tailFade : 0;
      alphas[aBase + s * 2] = alphaVal;
      alphas[aBase + s * 2 + 1] = alphaVal;
    }
  }
}
