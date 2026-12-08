export type MotionPreset = 'kinetic' | 'orbit-pulse' | 'zero-g' | 'vortex';

export type ColorGradePreset =
  | 'obsidian-amber'
  | 'nordic-cyan'
  | 'crimson-ash'
  | 'monolith';

export interface ColorPalette {
  baseHex: number;
  midHex: number;
  accentHex: number;
  rimHex: number;
  specHex: number;
}

export const COLOR_PALETTES: Record<ColorGradePreset, ColorPalette> = {
  'obsidian-amber': {
    baseHex: 0x131720,
    midHex: 0x414c5e,
    accentHex: 0xf5a623,
    rimHex: 0xffc266,
    specHex: 0x6ba6ff,
  },
  'nordic-cyan': {
    baseHex: 0x0e151f,
    midHex: 0x334b63,
    accentHex: 0x38bdf8,
    rimHex: 0x7dd3fc,
    specHex: 0xc084fc,
  },
  'crimson-ash': {
    baseHex: 0x1a1216,
    midHex: 0x4b3640,
    accentHex: 0xf43f5e,
    rimHex: 0xfb7185,
    specHex: 0xf59e0b,
  },
  monolith: {
    baseHex: 0x131316,
    midHex: 0x4a4a54,
    accentHex: 0xe4e4e7,
    rimHex: 0xffffff,
    specHex: 0x94a3b8,
  },
};

export interface CameraChoreoState {
  orbitAngle: number;
  camX: number;
  camY: number;
  camZ: number;
  lookY: number;
  fov: number;
  roll: number;
  parallaxX: number;
  parallaxY: number;
}

export function createCameraChoreoState(initialRadius = 6.0): CameraChoreoState {
  return {
    orbitAngle: 0.25,
    camX: Math.sin(0.25) * initialRadius,
    camY: 0.2,
    camZ: Math.cos(0.25) * initialRadius,
    lookY: 0.05,
    fov: 45,
    roll: 0,
    parallaxX: 0,
    parallaxY: 0,
  };
}

/**
 * Advances frame-rate-independent spring-damped camera choreography.
 */
export function stepCameraChoreography(
  state: CameraChoreoState,
  preset: MotionPreset,
  time: number,
  dt: number,
  simSpeed: number,
  isPlaying: boolean,
  baseRadius: number,
  mouseNDCX: number,
  mouseNDCY: number
): void {
  const damp = 1 - Math.exp(-5.5 * dt);
  state.parallaxX += (mouseNDCX * 0.7 - state.parallaxX) * damp;
  state.parallaxY += (mouseNDCY * 0.45 - state.parallaxY) * damp;

  let orbitRate = 0.24;
  let radiusBreath = 0;
  let elevationBase = 0.22;
  let elevationAmp = 0.14;
  let targetFov = 45;
  let targetRoll = -state.parallaxX * 0.025;

  if (preset === 'orbit-pulse') {
    orbitRate = 0.42;
    radiusBreath = Math.sin(time * 1.4) * 0.65;
    elevationBase = 0.35;
    elevationAmp = 0.38;
    targetFov = 45 + Math.sin(time * 1.4) * 3.2;
    targetRoll = Math.sin(time * 0.9) * 0.055 - state.parallaxX * 0.03;
  } else if (preset === 'zero-g') {
    orbitRate = 0.12;
    radiusBreath = Math.sin(time * 0.55) * 0.35;
    elevationBase = 0.1;
    elevationAmp = 0.55;
    targetFov = 42;
    targetRoll = Math.sin(time * 0.45) * 0.08;
  } else if (preset === 'vortex') {
    orbitRate = 0.58;
    radiusBreath = Math.cos(time * 1.8) * 0.45;
    elevationBase = 0.55;
    elevationAmp = 0.25;
    targetFov = 48;
    targetRoll = -0.045 + Math.sin(time * 1.6) * 0.02;
  } else {
    // 'kinetic'
    radiusBreath = Math.sin(time * 0.8) * 0.2;
    targetFov = 45 + Math.sin(time * 0.8) * 1.2;
  }

  if (isPlaying) {
    state.orbitAngle += dt * orbitRate * simSpeed;
  }

  const r = Math.max(2.0, Math.min(20.0, baseRadius + radiusBreath));
  const angle = state.orbitAngle + state.parallaxX * 0.38;
  const targetX = Math.sin(angle) * r;
  const targetY =
    elevationBase + Math.sin(time * 0.75) * elevationAmp + state.parallaxY * 0.65;
  const targetZ = Math.cos(angle) * r;

  state.camX += (targetX - state.camX) * damp;
  state.camY += (targetY - state.camY) * damp;
  state.camZ += (targetZ - state.camZ) * damp;
  state.fov += (targetFov - state.fov) * damp;
  state.roll += (targetRoll - state.roll) * damp;
}

export interface ShockwaveState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  radius: number;
  maxRadius: number;
  strength: number;
}

export function stepShockwave(
  wave: ShockwaveState,
  dt: number
): void {
  if (!wave.active) return;
  wave.radius += dt * 7.5;
  if (wave.radius >= wave.maxRadius) {
    wave.active = false;
    wave.radius = 0;
  }
}
