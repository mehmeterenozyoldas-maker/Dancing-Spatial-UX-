import type { MotionPreset } from './motionDesign';
import type { RigSegment } from './rigs';

export type DirectorShotId =
  | 'establishing'
  | 'low-hero'
  | 'portrait'
  | 'zenith'
  | 'sweep'
  | 'profile';

export interface DirectorShotSpec {
  id: DirectorShotId;
  label: string;
  shortLabel: string;
  radiusMul: number;
  elevation: number;
  azimuthSpeed: number;
  azimuthBase: number;
  targetYOffset: number;
  fov: number;
  roll: number;
}

export const DIRECTOR_SHOT_SEQUENCE: DirectorShotSpec[] = [
  {
    id: 'establishing',
    label: 'Wide Establishing',
    shortLabel: 'ESTAB',
    radiusMul: 1.08,
    elevation: 0.35,
    azimuthSpeed: 0.22,
    azimuthBase: 0.32,
    targetYOffset: -0.08,
    fov: 46,
    roll: 0.0,
  },
  {
    id: 'low-hero',
    label: 'Low-Angle Hero',
    shortLabel: 'HERO',
    radiusMul: 0.78,
    elevation: -0.78,
    azimuthSpeed: 0.34,
    azimuthBase: 1.15,
    targetYOffset: 0.12,
    fov: 52,
    roll: -0.045,
  },
  {
    id: 'portrait',
    label: 'Thoracic Close-Up',
    shortLabel: 'CLOSE',
    radiusMul: 0.56,
    elevation: 0.22,
    azimuthSpeed: 0.16,
    azimuthBase: -0.55,
    targetYOffset: 0.18,
    fov: 34,
    roll: 0.025,
  },
  {
    id: 'zenith',
    label: 'Overhead Mandala',
    shortLabel: 'ZENITH',
    radiusMul: 0.88,
    elevation: 3.15,
    azimuthSpeed: 0.28,
    azimuthBase: 0.7,
    targetYOffset: -0.25,
    fov: 50,
    roll: 0.0,
  },
  {
    id: 'sweep',
    label: 'Dynamic Orbit Sweep',
    shortLabel: 'SWEEP',
    radiusMul: 0.94,
    elevation: 0.68,
    azimuthSpeed: 0.58,
    azimuthBase: 2.2,
    targetYOffset: 0.0,
    fov: 48,
    roll: 0.055,
  },
  {
    id: 'profile',
    label: 'Architectural Profile',
    shortLabel: 'PROFILE',
    radiusMul: 0.74,
    elevation: -0.18,
    azimuthSpeed: 0.12,
    azimuthBase: Math.PI * 0.52,
    targetYOffset: 0.06,
    fov: 38,
    roll: -0.02,
  },
];

export interface DirectorCameraState {
  camX: number;
  camY: number;
  camZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
  roll: number;
  orbitAccum: number;
  activeShotId: DirectorShotId;
  activeShotIndex: number;
  barNumber: number;
  beatInBar: number;
  shotProgress: number;
  focusDistance: number;
  parallaxX: number;
  parallaxY: number;
  lastCutSlot: number;
}

export function createDirectorCameraState(initialRadius = 6.0): DirectorCameraState {
  return {
    camX: Math.sin(0.32) * initialRadius,
    camY: 0.35,
    camZ: Math.cos(0.32) * initialRadius,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 46,
    roll: 0,
    orbitAccum: 0.32,
    activeShotId: 'establishing',
    activeShotIndex: 0,
    barNumber: 1,
    beatInBar: 1,
    shotProgress: 0,
    focusDistance: initialRadius,
    parallaxX: 0,
    parallaxY: 0,
    lastCutSlot: -1,
  };
}

export interface DirectorStepInput {
  time: number;
  dt: number;
  simSpeed: number;
  isPlaying: boolean;
  bpm: number;
  barsPerCut: number;
  lockedShotId: DirectorShotId | null;
  baseRadius: number;
  motionPreset: MotionPreset;
  mouseNDCX: number;
  mouseNDCY: number;
  beatPulse: number;
  audioEnergy: number;
  coreX: number;
  coreY: number;
  coreZ: number;
}

/**
 * Extracts thoracic core world coordinates for accurate camera framing and Bokeh focus lock.
 */
export function extractRigCoreCenter(
  segments: RigSegment[],
  segCount: number,
  out: { x: number; y: number; z: number }
): void {
  if (segCount <= 0) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    return;
  }
  const idx = Math.min(1, segCount - 1);
  const seg = segments[idx];
  out.x = (seg.ax + seg.bx) * 0.5;
  out.y = (seg.ay + seg.by) * 0.5;
  out.z = (seg.az + seg.bz) * 0.5;
}

/**
 * Computes deterministic musical bar/beat and steps the automated multi-shot
 * director camera with exponential damping and smooth editorial cut transitions.
 */
export function stepDirectorCamera(
  state: DirectorCameraState,
  input: DirectorStepInput
): void {
  const safeBpm = Math.max(40, Math.min(200, input.bpm));
  const beatsTotal = Math.max(0, input.time * (safeBpm / 60));
  const barsTotal = beatsTotal / 4;
  const safeBarsPerCut = Math.max(1, Math.round(input.barsPerCut));

  state.barNumber = Math.floor(barsTotal) + 1;
  state.beatInBar = (Math.floor(beatsTotal) % 4) + 1;

  const cutSlot = Math.floor(barsTotal / safeBarsPerCut);
  let shotIndex = cutSlot % DIRECTOR_SHOT_SEQUENCE.length;
  if (input.lockedShotId) {
    const found = DIRECTOR_SHOT_SEQUENCE.findIndex(
      (s) => s.id === input.lockedShotId
    );
    if (found >= 0) shotIndex = found;
    state.shotProgress = (barsTotal % safeBarsPerCut) / safeBarsPerCut;
  } else {
    state.shotProgress = (barsTotal % safeBarsPerCut) / safeBarsPerCut;
  }

  const shot = DIRECTOR_SHOT_SEQUENCE[shotIndex];
  const isNewCut =
    state.lastCutSlot !== cutSlot || state.activeShotId !== shot.id;
  state.lastCutSlot = cutSlot;
  state.activeShotId = shot.id;
  state.activeShotIndex = shotIndex;

  // On hard cut boundaries, subtly advance base angle for fresh camera framing
  if (isNewCut && !input.lockedShotId) {
    state.orbitAccum = shot.azimuthBase + cutSlot * 0.55;
  }

  const presetSpeedMul =
    input.motionPreset === 'vortex'
      ? 1.35
      : input.motionPreset === 'zero-g'
        ? 0.55
        : input.motionPreset === 'orbit-pulse'
          ? 1.15
          : 1.0;

  if (input.isPlaying) {
    state.orbitAccum +=
      input.dt * shot.azimuthSpeed * presetSpeedMul * input.simSpeed;
  }

  // Smooth exponential damping (tighter during transitions, silken on drift)
  const dampPos = 1 - Math.exp(-4.6 * input.dt);
  const dampTarget = 1 - Math.exp(-6.2 * input.dt);

  state.parallaxX += (input.mouseNDCX * 0.45 - state.parallaxX) * dampTarget;
  state.parallaxY += (input.mouseNDCY * 0.28 - state.parallaxY) * dampTarget;

  const energyKick = input.beatPulse * 0.14 + input.audioEnergy * 0.18;
  const r = Math.max(
    2.0,
    Math.min(
      20.0,
      input.baseRadius * shot.radiusMul -
        energyKick * 0.25 +
        Math.sin(input.time * 0.9) * 0.14
    )
  );

  const azimuth = state.orbitAccum + state.parallaxX * 0.32;
  const desiredCamX = Math.sin(azimuth) * r;
  const desiredCamY =
    shot.elevation +
    Math.sin(input.time * 0.65) * 0.12 +
    state.parallaxY * 0.48;
  const desiredCamZ = Math.cos(azimuth) * r;

  const desiredTargetX = input.coreX * 0.65;
  const desiredTargetY = input.coreY * 0.65 + shot.targetYOffset;
  const desiredTargetZ = input.coreZ * 0.65;

  const desiredFov =
    shot.fov + input.beatPulse * 1.15 + input.audioEnergy * 1.4;
  const desiredRoll = shot.roll - state.parallaxX * 0.02;

  state.camX += (desiredCamX - state.camX) * dampPos;
  state.camY += (desiredCamY - state.camY) * dampPos;
  state.camZ += (desiredCamZ - state.camZ) * dampPos;

  state.targetX += (desiredTargetX - state.targetX) * dampTarget;
  state.targetY += (desiredTargetY - state.targetY) * dampTarget;
  state.targetZ += (desiredTargetZ - state.targetZ) * dampTarget;

  state.fov += (desiredFov - state.fov) * dampPos;
  state.roll += (desiredRoll - state.roll) * dampPos;

  const dx = state.camX - input.coreX;
  const dy = state.camY - input.coreY;
  const dz = state.camZ - input.coreZ;
  state.focusDistance = Math.max(1.5, Math.hypot(dx, dy, dz));
}
