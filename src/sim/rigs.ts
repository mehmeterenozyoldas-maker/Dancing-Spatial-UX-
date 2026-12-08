export type RigType = 'humanoid' | 'spider' | 'snake';
export type DanceStyle = 'groove' | 'breakdance' | 'ballet' | 'vogue';

export interface RigSegment {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
}

export function createSegmentPool(capacity = 24): RigSegment[] {
  const pool: RigSegment[] = [];
  for (let i = 0; i < capacity; i++) {
    pool.push({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, radius: 0.1 });
  }
  return pool;
}

function setSeg(
  seg: RigSegment,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  radius: number
): void {
  seg.ax = ax;
  seg.ay = ay;
  seg.az = az;
  seg.bx = bx;
  seg.by = by;
  seg.bz = bz;
  seg.radius = radius;
}

// Snap easing for crisp rhythmic pop/lock & vogue accents
function snapSin(phase: number, sharpness = 2.6): number {
  return Math.tanh(Math.sin(phase) * sharpness) / Math.tanh(sharpness);
}

// Pre-allocated scratch for anatomical 2-bone limb solving (zero GC)
const _limbOut = {
  midX: 0,
  midY: 0,
  midZ: 0,
  endX: 0,
  endY: 0,
  endZ: 0,
};

function solveTwoBoneLimb(
  rootX: number,
  rootY: number,
  rootZ: number,
  uDirX: number,
  uDirY: number,
  uDirZ: number,
  upperLen: number,
  lDirX: number,
  lDirY: number,
  lDirZ: number,
  lowerLen: number
): void {
  const uLen = Math.hypot(uDirX, uDirY, uDirZ) || 1;
  const midX = rootX + (uDirX / uLen) * upperLen;
  const midY = rootY + (uDirY / uLen) * upperLen;
  const midZ = rootZ + (uDirZ / uLen) * upperLen;

  const lLen = Math.hypot(lDirX, lDirY, lDirZ) || 1;
  _limbOut.midX = midX;
  _limbOut.midY = midY;
  _limbOut.midZ = midZ;
  _limbOut.endX = midX + (lDirX / lLen) * lowerLen;
  _limbOut.endY = midY + (lDirY / lLen) * lowerLen;
  _limbOut.endZ = midZ + (lDirZ / lLen) * lowerLen;
}

/**
 * Returns normalized 0..1 downbeat pulse intensity synchronized to BPM.
 */
export function computeBeatPulse(time: number, bpm = 120): number {
  const beatPhase = (time * (bpm / 60)) % 1;
  return Math.pow(0.5 + 0.5 * Math.cos(beatPhase * Math.PI * 2), 3.0);
}

/**
 * Populates `out` with the bone segments for the selected procedural rig & dance choreography.
 * Returns the number of active segments written into `out`.
 */
export function computeRigSegments(
  rigType: RigType,
  time: number,
  out: RigSegment[],
  danceStyle: DanceStyle = 'groove',
  danceBpm = 120
): number {
  const beatHz = Math.max(40, Math.min(200, danceBpm)) / 60;
  const beat = time * beatHz;
  const bRad = beat * Math.PI * 2; // 1 full cycle per beat

  if (rigType === 'humanoid') {
    // 14 bone segments with true spherical kinematics & conserved limb lengths
    let rootX = 0;
    let rootY = -0.18;
    let rootZ = 0;
    let bodyYaw = 0;
    let hipSwayX = 0;
    let spineRollX = 0;
    let spineTiltZ = 0;
    let chestTwist = 0;
    let headBobY = 0;
    let headTiltX = 0;

    // Arm direction vectors (pre-normalized inside solveTwoBoneLimb)
    let lUArmX = -0.5, lUArmY = -0.6, lUArmZ = 0.25;
    let lLArmX = -0.2, lLArmY = -0.4, lLArmZ = 0.7;
    let rUArmX = 0.5, rUArmY = -0.6, rUArmZ = 0.25;
    let rLArmX = 0.2, rLArmY = -0.4, rLArmZ = 0.7;

    // Leg direction vectors
    let lThighX = -0.15, lThighY = -0.9, lThighZ = 0.2;
    let lShinX = -0.05, lShinY = -0.95, lShinZ = -0.15;
    let rThighX = 0.15, rThighY = -0.9, rThighZ = -0.2;
    let rShinX = 0.05, rShinY = -0.95, rShinZ = 0.15;

    if (danceStyle === 'groove') {
      // Rhythmic contemporary hip-hop / house groove
      const bounce = -Math.abs(Math.sin(bRad * 0.5)) * 0.14 + Math.cos(bRad) * 0.05;
      rootX = Math.sin(bRad * 0.25) * 0.36;
      rootY = -0.18 + bounce;
      rootZ = Math.sin(bRad * 0.5) * 0.2;
      bodyYaw = Math.sin(bRad * 0.125) * 0.55;

      hipSwayX = Math.sin(bRad * 0.5) * 0.16;
      spineRollX = Math.sin(bRad * 0.5 - 0.5) * 0.22;
      spineTiltZ = Math.cos(bRad * 0.5) * 0.14;
      chestTwist = Math.sin(bRad * 0.25) * 0.45;
      headBobY = Math.sin(bRad) * 0.05;
      headTiltX = Math.cos(bRad * 0.5) * 0.1;

      const waveL = Math.sin(bRad * 0.5);
      const waveR = Math.sin(bRad * 0.5 + Math.PI * 0.75);
      lUArmX = -0.65 - waveL * 0.28;
      lUArmY = -0.25 + Math.cos(bRad * 0.5) * 0.55;
      lUArmZ = 0.35 + waveL * 0.35;
      lLArmX = 0.18 + Math.sin(bRad) * 0.45;
      lLArmY = 0.35 + Math.cos(bRad * 0.5) * 0.55;
      lLArmZ = 0.65;

      rUArmX = 0.65 + waveR * 0.28;
      rUArmY = -0.25 + Math.cos(bRad * 0.5 + 2.2) * 0.55;
      rUArmZ = 0.35 + waveR * 0.35;
      rLArmX = -0.18 - Math.sin(bRad) * 0.45;
      rLArmY = 0.35 + Math.cos(bRad * 0.5 + 2.2) * 0.55;
      rLArmZ = 0.65;

      const stepL = Math.sin(bRad * 0.5);
      const stepR = -stepL;
      const liftL = Math.max(0, stepL);
      const liftR = Math.max(0, stepR);

      lThighX = -0.24 - liftL * 0.22;
      lThighY = -0.82 + liftL * 0.52;
      lThighZ = 0.18 + stepL * 0.58;
      lShinX = -0.05;
      lShinY = -0.88 - liftL * 0.12;
      lShinZ = -0.35 - liftL * 0.42;

      rThighX = 0.24 + liftR * 0.22;
      rThighY = -0.82 + liftR * 0.52;
      rThighZ = 0.18 + stepR * 0.58;
      rShinX = 0.05;
      rShinY = -0.88 - liftR * 0.12;
      rShinZ = -0.35 - liftR * 0.42;
    } else if (danceStyle === 'breakdance') {
      // Snappy top-rock isolations, sweeping kicks, crouch drops & spin turns
      const pop = snapSin(bRad * 0.5, 3.2);
      const drop = Math.max(0, Math.sin(bRad * 0.25)) * 0.28;
      rootX = snapSin(bRad * 0.25, 2.2) * 0.48;
      rootY = -0.22 - drop + Math.abs(Math.cos(bRad)) * 0.08;
      rootZ = Math.cos(bRad * 0.25) * 0.28;
      bodyYaw = beat * 0.55 + pop * 0.42;

      hipSwayX = pop * 0.2;
      spineRollX = snapSin(bRad * 0.5 - 0.35, 3.0) * 0.32;
      spineTiltZ = Math.cos(bRad * 0.25) * 0.26;
      chestTwist = pop * 0.68;
      headBobY = snapSin(bRad, 3.4) * 0.07;
      headTiltX = -pop * 0.14;

      const armSnap = snapSin(bRad * 0.5, 3.0);
      lUArmX = -0.78;
      lUArmY = 0.32 + armSnap * 0.68;
      lUArmZ = 0.22 - armSnap * 0.35;
      lLArmX = -0.3 + Math.cos(bRad) * 0.65;
      lLArmY = 0.55 - armSnap * 0.7;
      lLArmZ = 0.55;

      rUArmX = 0.78;
      rUArmY = 0.32 - armSnap * 0.68;
      rUArmZ = 0.22 + armSnap * 0.35;
      rLArmX = 0.3 - Math.cos(bRad) * 0.65;
      rLArmY = 0.55 + armSnap * 0.7;
      rLArmZ = 0.55;

      const kickL = Math.max(0, Math.sin(bRad * 0.5));
      const kickR = Math.max(0, -Math.sin(bRad * 0.5));
      lThighX = -0.32 - kickL * 0.45;
      lThighY = -0.72 + kickL * 0.85;
      lThighZ = 0.25 + kickL * 0.62;
      lShinX = -0.15 - kickL * 0.25;
      lShinY = -0.78 + kickL * 0.55;
      lShinZ = kickL > 0.2 ? 0.55 : -0.35;

      rThighX = 0.32 + kickR * 0.45;
      rThighY = -0.72 + kickR * 0.85;
      rThighZ = 0.25 + kickR * 0.62;
      rShinX = 0.15 + kickR * 0.25;
      rShinY = -0.78 + kickR * 0.55;
      rShinZ = kickR > 0.2 ? 0.55 : -0.35;
    } else if (danceStyle === 'ballet') {
      // Zero-G contemporary ballet: sweeping pirouettes, arabesque extensions & port-de-bras
      const hover = Math.sin(bRad * 0.25) * 0.16;
      rootX = Math.cos(bRad * 0.125) * 0.28;
      rootY = -0.08 + hover;
      rootZ = Math.sin(bRad * 0.125) * 0.28;
      bodyYaw = beat * 0.95;

      hipSwayX = Math.sin(bRad * 0.25) * 0.12;
      spineRollX = Math.sin(bRad * 0.25) * 0.18;
      spineTiltZ = 0.18 + Math.cos(bRad * 0.25) * 0.12; // graceful chest arch
      chestTwist = Math.sin(bRad * 0.25) * 0.35;
      headBobY = Math.sin(bRad * 0.5) * 0.03;
      headTiltX = -0.06;

      // High arched overhead port-de-bras arms
      const port = Math.sin(bRad * 0.25);
      lUArmX = -0.55 - port * 0.25;
      lUArmY = 0.62 + port * 0.32;
      lUArmZ = 0.22;
      lLArmX = 0.42;
      lLArmY = 0.72;
      lLArmZ = 0.18;

      rUArmX = 0.68;
      rUArmY = 0.42 - port * 0.28;
      rUArmZ = 0.32;
      rLArmX = 0.65;
      rLArmY = 0.18 - port * 0.3;
      rLArmZ = 0.45;

      // Extended arabesque leg vs standing pointe leg
      const arabesque = 0.5 + 0.5 * Math.sin(bRad * 0.25);
      lThighX = -0.08;
      lThighY = -0.96;
      lThighZ = 0.05;
      lShinX = -0.04;
      lShinY = -0.98;
      lShinZ = -0.05;

      rThighX = 0.18;
      rThighY = -0.55 + arabesque * 0.65;
      rThighZ = -0.65 - arabesque * 0.35;
      rShinX = 0.12;
      rShinY = -0.38 + arabesque * 0.55;
      rShinZ = -0.78 - arabesque * 0.25;
    } else {
      // 'vogue': angular geometric framing, runway catwalk stride & shoulder pops
      const snap = snapSin(bRad * 0.5, 4.0);
      rootX = snapSin(bRad * 0.25, 2.5) * 0.24;
      rootY = -0.15 + Math.abs(Math.sin(bRad * 0.5)) * -0.09;
      rootZ = Math.sin(bRad * 0.5) * 0.14;
      bodyYaw = snap * 0.52;

      hipSwayX = snap * 0.22;
      spineRollX = -snap * 0.18;
      spineTiltZ = -0.14 + Math.cos(bRad * 0.5) * 0.14; // runway lean-back
      chestTwist = snapSin(bRad * 0.5 + 0.7, 3.6) * 0.62;
      headBobY = Math.sin(bRad) * 0.03;
      headTiltX = snap * 0.16;

      // Geometric vogue arm framing around crown & shoulders
      const frame = snapSin(bRad * 0.5, 4.2);
      lUArmX = -0.72;
      lUArmY = 0.55 + frame * 0.45;
      lUArmZ = 0.15;
      lLArmX = 0.85;
      lLArmY = 0.45 - frame * 0.4;
      lLArmZ = 0.25;

      rUArmX = 0.72;
      rUArmY = 0.55 - frame * 0.45;
      rUArmZ = 0.15;
      rLArmX = -0.85;
      rLArmY = 0.45 + frame * 0.4;
      rLArmZ = 0.25;

      const catwalk = Math.sin(bRad * 0.5);
      lThighX = 0.12 * catwalk - 0.1;
      lThighY = -0.88 + Math.max(0, catwalk) * 0.35;
      lThighZ = catwalk * 0.55;
      lShinX = -0.06;
      lShinY = -0.94;
      lShinZ = -0.22;

      rThighX = -0.12 * catwalk + 0.1;
      rThighY = -0.88 + Math.max(0, -catwalk) * 0.35;
      rThighZ = -catwalk * 0.55;
      rShinX = 0.06;
      rShinY = -0.94;
      rShinZ = -0.22;
    }

    // Helper to rotate horizontal vector by bodyYaw so the whole dance turns smoothly in 3D space
    const cosY = Math.cos(bodyYaw);
    const sinY = Math.sin(bodyYaw);
    const rotX = (x: number, z: number) => x * cosY - z * sinY;
    const rotZ = (x: number, z: number) => x * sinY + z * cosY;

    // Spine hierarchy
    const pelvisX = rootX + rotX(hipSwayX, 0);
    const pelvisY = rootY;
    const pelvisZ = rootZ + rotZ(hipSwayX, 0);

    const spineX = rootX + rotX(spineRollX, -0.04);
    const spineY = rootY + 0.54;
    const spineZ = rootZ + rotZ(spineRollX, -0.04);

    const chestX = rootX + rotX(spineRollX * 1.35, spineTiltZ);
    const chestY = rootY + 1.12;
    const chestZ = rootZ + rotZ(spineRollX * 1.35, spineTiltZ);

    const headX = chestX + rotX(headTiltX, 0.06);
    const headY = chestY + 0.46 + headBobY;
    const headZ = chestZ + rotZ(headTiltX, 0.06);

    const totalTwist = bodyYaw + chestTwist;
    const cosT = Math.cos(totalTwist);
    const sinT = Math.sin(totalTwist);

    const shW = 0.42;
    const lShX = chestX - shW * cosT;
    const lShY = chestY - 0.04;
    const lShZ = chestZ - shW * sinT;

    const rShX = chestX + shW * cosT;
    const rShY = chestY - 0.04;
    const rShZ = chestZ + shW * sinT;

    // Solve Left Arm with conserved lengths (0.48 upper, 0.44 forearm)
    solveTwoBoneLimb(
      lShX,
      lShY,
      lShZ,
      rotX(lUArmX, lUArmZ),
      lUArmY,
      rotZ(lUArmX, lUArmZ),
      0.48,
      rotX(lLArmX, lLArmZ),
      lLArmY,
      rotZ(lLArmX, lLArmZ),
      0.44
    );
    const lElbX = _limbOut.midX, lElbY = _limbOut.midY, lElbZ = _limbOut.midZ;
    const lHandX = _limbOut.endX, lHandY = _limbOut.endY, lHandZ = _limbOut.endZ;

    // Solve Right Arm
    solveTwoBoneLimb(
      rShX,
      rShY,
      rShZ,
      rotX(rUArmX, rUArmZ),
      rUArmY,
      rotZ(rUArmX, rUArmZ),
      0.48,
      rotX(rLArmX, rLArmZ),
      rLArmY,
      rotZ(rLArmX, rLArmZ),
      0.44
    );
    const rElbX = _limbOut.midX, rElbY = _limbOut.midY, rElbZ = _limbOut.midZ;
    const rHandX = _limbOut.endX, rHandY = _limbOut.endY, rHandZ = _limbOut.endZ;

    const hipCos = Math.cos(bodyYaw + hipSwayX * 0.8);
    const hipSin = Math.sin(bodyYaw + hipSwayX * 0.8);
    const hipW = 0.23;
    const lHipX = pelvisX - hipW * hipCos;
    const lHipY = pelvisY - 0.07;
    const lHipZ = pelvisZ - hipW * hipSin;

    const rHipX = pelvisX + hipW * hipCos;
    const rHipY = pelvisY - 0.07;
    const rHipZ = pelvisZ + hipW * hipSin;

    // Solve Left Leg with conserved lengths (0.62 thigh, 0.64 shin)
    solveTwoBoneLimb(
      lHipX,
      lHipY,
      lHipZ,
      rotX(lThighX, lThighZ),
      lThighY,
      rotZ(lThighX, lThighZ),
      0.62,
      rotX(lShinX, lShinZ),
      lShinY,
      rotZ(lShinX, lShinZ),
      0.64
    );
    const lKneeX = _limbOut.midX, lKneeY = _limbOut.midY, lKneeZ = _limbOut.midZ;
    const lFootX = _limbOut.endX, lFootY = _limbOut.endY, lFootZ = _limbOut.endZ;

    // Solve Right Leg
    solveTwoBoneLimb(
      rHipX,
      rHipY,
      rHipZ,
      rotX(rThighX, rThighZ),
      rThighY,
      rotZ(rThighX, rThighZ),
      0.62,
      rotX(rShinX, rShinZ),
      rShinY,
      rotZ(rShinX, rShinZ),
      0.64
    );
    const rKneeX = _limbOut.midX, rKneeY = _limbOut.midY, rKneeZ = _limbOut.midZ;
    const rFootX = _limbOut.endX, rFootY = _limbOut.endY, rFootZ = _limbOut.endZ;

    setSeg(out[0], pelvisX, pelvisY, pelvisZ, spineX, spineY, spineZ, 0.2);
    setSeg(out[1], spineX, spineY, spineZ, chestX, chestY, chestZ, 0.24);
    setSeg(out[2], chestX, chestY, chestZ, headX, headY, headZ, 0.18);
    setSeg(out[3], lShX, lShY, lShZ, lElbX, lElbY, lElbZ, 0.11);
    setSeg(out[4], lElbX, lElbY, lElbZ, lHandX, lHandY, lHandZ, 0.08);
    setSeg(out[5], rShX, rShY, rShZ, rElbX, rElbY, rElbZ, 0.11);
    setSeg(out[6], rElbX, rElbY, rElbZ, rHandX, rHandY, rHandZ, 0.08);
    setSeg(out[7], pelvisX, pelvisY, pelvisZ, lHipX, lHipY, lHipZ, 0.15);
    setSeg(out[8], lHipX, lHipY, lHipZ, lKneeX, lKneeY, lKneeZ, 0.13);
    setSeg(out[9], lKneeX, lKneeY, lKneeZ, lFootX, lFootY, lFootZ, 0.09);
    setSeg(out[10], pelvisX, pelvisY, pelvisZ, rHipX, rHipY, rHipZ, 0.15);
    setSeg(out[11], rHipX, rHipY, rHipZ, rKneeX, rKneeY, rKneeZ, 0.13);
    setSeg(out[12], rKneeX, rKneeY, rKneeZ, rFootX, rFootY, rFootZ, 0.09);
    setSeg(out[13], headX, headY, headZ, headX, headY + 0.34, headZ - 0.04, 0.16);
    return 14;
  }

  if (rigType === 'spider') {
    // Rhythmic beat-synced dancing arachnid (18 segments)
    const energy = danceStyle === 'breakdance' ? 1.4 : danceStyle === 'ballet' ? 0.75 : 1.0;
    const bodyY = -Math.abs(Math.sin(bRad * 0.5)) * 0.18 * energy + 0.12;
    const bodyTilt = Math.sin(bRad * 0.25) * 0.22;
    const yaw = beat * (danceStyle === 'ballet' ? 0.85 : 0.35);
    const cx = Math.sin(bRad * 0.25) * 0.26;
    const cz = Math.cos(bRad * 0.25) * 0.18;

    setSeg(out[0], cx, bodyY, cz - 0.25, cx, bodyY + 0.08, cz + 0.35, 0.28);
    setSeg(out[1], cx, bodyY + 0.08, cz + 0.35, cx, bodyY + 0.22 + bodyTilt * 0.5, cz + 1.05, 0.4);

    let idx = 2;
    const legAngles = [
      -2.35, -1.8, -1.3, -0.75,
      2.35, 1.8, 1.3, 0.75,
    ];

    for (let leg = 0; leg < 8; leg++) {
      const side = leg < 4 ? -1 : 1;
      const baseAngle = legAngles[leg] + yaw;
      const gaitPhase = bRad * 0.5 + (leg % 2 === 0 ? 0 : Math.PI) + (leg % 4) * 0.45;
      const isFrontLeg = leg === 3 || leg === 7;
      const lift = Math.max(0, Math.sin(gaitPhase)) * (isFrontLeg ? 0.72 : 0.42);
      const sweep = Math.cos(gaitPhase) * 0.28;

      const rootX = cx + Math.sin(baseAngle) * 0.28;
      const rootY = bodyY + 0.05;
      const rootZ = cz + Math.cos(baseAngle) * 0.32;

      const dirX = Math.sin(baseAngle + sweep * side * 0.35);
      const dirZ = Math.cos(baseAngle + sweep * side * 0.35);

      const kneeX = rootX + dirX * 0.92;
      const kneeY = rootY + 0.75 + lift * 0.65;
      const kneeZ = rootZ + dirZ * 0.92;

      const footX = kneeX + dirX * 0.72;
      const footY = -0.88 + lift * 1.1;
      const footZ = kneeZ + dirZ * 0.72;

      setSeg(out[idx++], rootX, rootY, rootZ, kneeX, kneeY, kneeZ, 0.09);
      setSeg(out[idx++], kneeX, kneeY, kneeZ, footX, footY, footZ, 0.06);
    }
    return idx;
  }

  // 'snake': 14 undulating musical wave-dancing spine segments
  const segCount = 14;
  let prevX = 0;
  let prevY = 0;
  let prevZ = 0;
  const amp = danceStyle === 'breakdance' ? 1.05 : danceStyle === 'vogue' ? 0.92 : 0.85;

  for (let i = 0; i <= segCount; i++) {
    const phase = bRad * 0.5 - i * 0.38;
    const x = Math.sin(phase) * (amp - i * 0.025) + Math.cos(bRad * 0.25 - i * 0.15) * 0.32;
    const y = Math.cos(phase * 0.65) * 0.52 + Math.sin(bRad * 0.5 - i * 0.2) * 0.26;
    const z = (i - segCount * 0.5) * 0.26 + Math.sin(phase * 0.5) * 0.2;

    if (i > 0) {
      const taper = 1.0 - (i / segCount) * 0.65;
      setSeg(out[i - 1], prevX, prevY, prevZ, x, y, z, 0.22 * taper);
    }
    prevX = x;
    prevY = y;
    prevZ = z;
  }

  return segCount;
}

export function sampleSegmentRoot(
  seg: RigSegment,
  t: number,
  angle: number,
  radialScale: number,
  out: { x: number; y: number; z: number }
): void {
  const cx = seg.ax + (seg.bx - seg.ax) * t;
  const cy = seg.ay + (seg.by - seg.ay) * t;
  const cz = seg.az + (seg.bz - seg.az) * t;

  const dx = seg.bx - seg.ax;
  const dy = seg.by - seg.ay;
  const dz = seg.bz - seg.az;
  const len = Math.hypot(dx, dy, dz) || 1;
  const nx = dx / len;
  const ny = dy / len;
  const nz = dz / len;

  // Orthonormal basis perpendicular to bone axis
  let ux = 0;
  let uy = 1;
  let uz = 0;
  if (Math.abs(ny) > 0.9) {
    ux = 1;
    uy = 0;
  }
  // v = n x u
  let vx = ny * uz - nz * uy;
  let vy = nz * ux - nx * uz;
  let vz = nx * uy - ny * ux;
  const vLen = Math.hypot(vx, vy, vz) || 1;
  vx /= vLen;
  vy /= vLen;
  vz /= vLen;

  // w = n x v
  const wx = ny * vz - nz * vy;
  const wy = nz * vx - nx * vz;
  const wz = nx * vy - ny * vx;

  const r = seg.radius * radialScale;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  out.x = cx + (vx * cosA + wx * sinA) * r;
  out.y = cy + (vy * cosA + wy * sinA) * r;
  out.z = cz + (vz * cosA + wz * sinA) * r;
}
