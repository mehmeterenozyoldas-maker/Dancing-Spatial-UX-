export type Noise3DFn = (x: number, y: number, z: number) => number;

export interface Vec3Out {
  x: number;
  y: number;
  z: number;
}

/**
 * Evaluates a 3-component vector potential psi(x, y, z) using uncorrelated
 * coordinate offsets on a scalar 3D simplex noise field, then computes its
 * analytical central-difference curl in world space:
 *   v = ∇ × ψ = (∂ψz/∂y - ∂ψy/∂z, ∂ψx/∂z - ∂ψz/∂x, ∂ψy/∂x - ∂ψx/∂y)
 * Because mixed partials of C2-continuous quintic simplex noise commute,
 * ∇ · (∇ × ψ) = 0 (incompressible solenoidal eddies with zero sinks/sources).
 */
export function computeCurlVector(
  x: number,
  y: number,
  z: number,
  scale: number,
  time: number,
  noise3D: Noise3DFn,
  out: Vec3Out,
  eps = 0.0015
): void {
  const sx = x * scale;
  const sy = y * scale + time * 0.28;
  const sz = z * scale - time * 0.14;
  const d = eps * scale;
  const inv2Eps = 1 / (2 * eps);

  // Offsets separating the 3 components of vector potential ψ = (ψx, ψy, ψz)
  const ox = 31.416;
  const oy = -17.321;
  const oz = 53.719;

  // ∂ψz/∂y - ∂ψy/∂z -> curl.x
  const pzPy = noise3D(sx + oz, sy + d, sz);
  const pzMy = noise3D(sx + oz, sy - d, sz);
  const pyPz = noise3D(sx + oy, sy, sz + d);
  const pyMz = noise3D(sx + oy, sy, sz - d);
  out.x = ((pzPy - pzMy) - (pyPz - pyMz)) * inv2Eps;

  // ∂ψx/∂z - ∂ψz/∂x -> curl.y
  const pxPz = noise3D(sx + ox, sy, sz + d);
  const pxMz = noise3D(sx + ox, sy, sz - d);
  const pzPx = noise3D(sx + oz + d, sy, sz);
  const pzMx = noise3D(sx + oz - d, sy, sz);
  out.y = ((pxPz - pxMz) - (pzPx - pzMx)) * inv2Eps;

  // ∂ψy/∂x - ∂ψx/∂y -> curl.z
  const pyPx = noise3D(sx + oy + d, sy, sz);
  const pyMx = noise3D(sx + oy - d, sy, sz);
  const pxPy = noise3D(sx + ox, sy + d, sz);
  const pxMy = noise3D(sx + ox, sy - d, sz);
  out.z = ((pyPx - pyMx) - (pxPy - pxMy)) * inv2Eps;
}

const _vPos = { x: 0, y: 0, z: 0 };
const _vNeg = { x: 0, y: 0, z: 0 };

/**
 * Diagnostic helper verifying numerical solenoidal divergence ∇ · v ≈ 0
 * around a point (x, y, z) using central finite differences.
 */
export function computeCurlDivergence(
  x: number,
  y: number,
  z: number,
  scale: number,
  time: number,
  noise3D: Noise3DFn,
  h = 0.002
): number {
  const inv2H = 1 / (2 * h);

  computeCurlVector(x + h, y, z, scale, time, noise3D, _vPos);
  computeCurlVector(x - h, y, z, scale, time, noise3D, _vNeg);
  const dvxDx = (_vPos.x - _vNeg.x) * inv2H;

  computeCurlVector(x, y + h, z, scale, time, noise3D, _vPos);
  computeCurlVector(x, y - h, z, scale, time, noise3D, _vNeg);
  const dvyDy = (_vPos.y - _vNeg.y) * inv2H;

  computeCurlVector(x, y, z + h, scale, time, noise3D, _vPos);
  computeCurlVector(x, y, z - h, scale, time, noise3D, _vNeg);
  const dvzDz = (_vPos.z - _vNeg.z) * inv2H;

  return dvxDx + dvyDy + dvzDz;
}
