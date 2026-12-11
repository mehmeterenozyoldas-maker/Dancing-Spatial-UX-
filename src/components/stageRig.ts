import * as THREE from 'three';
import type { RigSegment } from '../sim/rigs';
import { computeCurlVector, type Noise3DFn } from '../sim/curlField';

// Pre-allocated scratch math objects for zero-GC per-frame updates
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _curlOut = { x: 0, y: 0, z: 0 };

export interface ExoskeletonRig {
  group: THREE.Group;
  boneMesh: THREE.InstancedMesh;
  jointMesh: THREE.InstancedMesh;
  coreGroup: THREE.Group;
  coreCrystalMat: THREE.MeshStandardMaterial;
  coreShellMat: THREE.MeshBasicMaterial;
  maxBones: number;
  dispose: () => void;
}

/**
 * Builds an articulated carbon-obsidian & brushed-titanium sculptural Exoskeleton Core
 * with faceted octagonal bone struts, glowing articulated joint capsules, and an animated
 * thoracic harmonic core prism anchored inside the fibrous rig.
 */
export function createExoskeletonRig(maxBones = 24): ExoskeletonRig {
  const group = new THREE.Group();

  const boneGeo = new THREE.CylinderGeometry(0.42, 0.58, 1.0, 8, 1, false);
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x1a202c,
    roughness: 0.28,
    metalness: 0.78,
  });
  const boneMesh = new THREE.InstancedMesh(boneGeo, boneMat, maxBones);
  boneMesh.frustumCulled = false;
  boneMesh.castShadow = true;
  boneMesh.receiveShadow = true;
  boneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const jointGeo = new THREE.OctahedronGeometry(1.0, 1);
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x8fa0ba,
    emissive: 0xf5a623,
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.85,
  });
  const jointMesh = new THREE.InstancedMesh(jointGeo, jointMat, maxBones * 2);
  jointMesh.frustumCulled = false;
  jointMesh.castShadow = true;
  jointMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // Nested core harmonic crystal + geodesic wireframe cage
  const coreGroup = new THREE.Group();
  const coreCrystalGeo = new THREE.OctahedronGeometry(0.085, 0);
  const coreCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf5a623,
    emissiveIntensity: 1.45,
    roughness: 0.15,
    metalness: 0.25,
  });
  const coreCrystal = new THREE.Mesh(coreCrystalGeo, coreCrystalMat);

  const coreShellGeo = new THREE.IcosahedronGeometry(0.145, 0);
  const coreShellMat = new THREE.MeshBasicMaterial({
    color: 0xf5a623,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });
  const coreShell = new THREE.Mesh(coreShellGeo, coreShellMat);
  coreGroup.add(coreCrystal, coreShell);

  group.add(boneMesh, jointMesh, coreGroup);

  return {
    group,
    boneMesh,
    jointMesh,
    coreGroup,
    coreCrystalMat,
    coreShellMat,
    maxBones,
    dispose: () => {
      boneGeo.dispose();
      boneMat.dispose();
      jointGeo.dispose();
      jointMat.dispose();
      coreCrystalGeo.dispose();
      coreCrystalMat.dispose();
      coreShellGeo.dispose();
      coreShellMat.dispose();
    },
  };
}

export function updateExoskeletonRig(
  rig: ExoskeletonRig,
  segments: RigSegment[],
  segCount: number,
  accentColor: THREE.Color,
  pulseIntensity: number,
  time: number
): void {
  const active = Math.min(rig.maxBones, segCount);
  let jIdx = 0;

  for (let i = 0; i < active; i++) {
    const seg = segments[i];
    _vecA.set(seg.ax, seg.ay, seg.az);
    _vecB.set(seg.bx, seg.by, seg.bz);
    _dir.subVectors(_vecB, _vecA);
    const len = _dir.length() || 0.001;
    _dir.divideScalar(len);

    _mid.addVectors(_vecA, _vecB).multiplyScalar(0.5);
    _quat.setFromUnitVectors(_up, _dir);

    const rad = Math.max(0.025, seg.radius * 0.58);
    _scale.set(rad, len * 0.94, rad);
    _mat4.compose(_mid, _quat, _scale);
    rig.boneMesh.setMatrixAt(i, _mat4);

    // Subtle metallic sheen gradient along spine/limbs
    _color.setHex(i < 3 ? 0x262f3f : 0x1b222e).lerp(accentColor, i === 1 ? 0.25 : 0.08);
    rig.boneMesh.setColorAt(i, _color);

    // Joint end-cap spheres
    const jointRad = rad * 0.82;
    _scale.setScalar(jointRad);
    _mat4.compose(_vecA, _quat, _scale);
    rig.jointMesh.setMatrixAt(jIdx++, _mat4);

    _scale.setScalar(jointRad * 0.85);
    _mat4.compose(_vecB, _quat, _scale);
    rig.jointMesh.setMatrixAt(jIdx++, _mat4);
  }

  rig.boneMesh.count = active;
  rig.boneMesh.instanceMatrix.needsUpdate = true;
  if (rig.boneMesh.instanceColor) rig.boneMesh.instanceColor.needsUpdate = true;

  rig.jointMesh.count = jIdx;
  rig.jointMesh.instanceMatrix.needsUpdate = true;

  const jointMat = rig.jointMesh.material as THREE.MeshStandardMaterial;
  jointMat.emissive.copy(accentColor);
  jointMat.emissiveIntensity = 0.28 + pulseIntensity * 0.3;

  // Anchor reactor core to central torso/body bone (index 1 or 0)
  const coreSeg = segments[Math.min(1, Math.max(0, active - 1))];
  if (coreSeg) {
    rig.coreGroup.position.set(
      (coreSeg.ax + coreSeg.bx) * 0.5,
      (coreSeg.ay + coreSeg.by) * 0.5,
      (coreSeg.az + coreSeg.bz) * 0.5
    );
    rig.coreGroup.rotation.set(time * 0.85, time * 1.35, time * 0.42);
    const pulseScale = 0.92 + 0.14 * Math.sin(time * 3.4);
    rig.coreGroup.scale.setScalar(pulseScale);
    rig.coreCrystalMat.emissive.copy(accentColor);
    rig.coreCrystalMat.emissiveIntensity = 1.0 + pulseIntensity * 0.85;
    rig.coreShellMat.color.copy(accentColor);
  }
}

export interface GyroscopeCage {
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringMid: THREE.Mesh;
  ringInner: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * 3-Axis Machined Containment Gyroscope / Astrolabe Cage with nested tilted orbital rings,
 * vernier tick calibrations, and glowing orbital beacon nodes framing the figure in 3D space.
 */
export function createGyroscopeCage(): GyroscopeCage {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Outer anodized matte carbon ring
  const outerGeo = new THREE.TorusGeometry(3.25, 0.015, 10, 120);
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x202736,
    roughness: 0.62,
    metalness: 0.48,
  });
  const ringOuter = new THREE.Mesh(outerGeo, outerMat);
  ringOuter.rotation.set(0.42, 0.25, -0.18);
  ringOuter.castShadow = true;
  group.add(ringOuter);

  // Mid brushed-titanium calibrated gimbal ring + vernier ticks
  const midGeo = new THREE.TorusGeometry(2.85, 0.013, 10, 108);
  const midMat = new THREE.MeshStandardMaterial({
    color: 0x6f8099,
    roughness: 0.24,
    metalness: 0.88,
  });
  const ringMid = new THREE.Mesh(midGeo, midMat);
  ringMid.rotation.set(-0.58, 0.35, 0.32);
  ringMid.castShadow = true;

  const tickGeo = new THREE.BoxGeometry(0.014, 0.068, 0.014);
  const tickMat = new THREE.MeshStandardMaterial({
    color: 0x8b9bb3,
    roughness: 0.32,
    metalness: 0.82,
  });
  const tickCount = 24;
  const tickInst = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
  for (let i = 0; i < tickCount; i++) {
    const theta = (i / tickCount) * Math.PI * 2;
    _vecA.set(Math.cos(theta) * 2.85, Math.sin(theta) * 2.85, 0);
    _quat.setFromAxisAngle(_up.set(0, 0, 1), theta + Math.PI / 2);
    _scale.set(1, i % 6 === 0 ? 1.7 : 1.0, 1);
    _mat4.compose(_vecA, _quat, _scale);
    tickInst.setMatrixAt(i, _mat4);
  }
  _up.set(0, 1, 0);
  tickInst.instanceMatrix.needsUpdate = true;
  ringMid.add(tickInst);
  group.add(ringMid);

  // Inner slender dark-steel resonance ring
  const innerGeo = new THREE.TorusGeometry(2.42, 0.01, 8, 96);
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x3b475c,
    roughness: 0.34,
    metalness: 0.78,
  });
  const ringInner = new THREE.Mesh(innerGeo, innerMat);
  ringInner.rotation.set(0.88, -0.42, 0.15);
  ringInner.castShadow = true;
  group.add(ringInner);

  // Glowing orbital beacon satellites mounted on the tilted rings
  const beaconGeo = new THREE.OctahedronGeometry(0.036, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf5a623,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.25,
  });

  const mountBeacons = (parent: THREE.Mesh, radius: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const b = new THREE.Mesh(beaconGeo, beaconMat);
      b.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      parent.add(b);
    }
  };
  mountBeacons(ringOuter, 3.25, 2);
  mountBeacons(ringMid, 2.85, 2);
  mountBeacons(ringInner, 2.42, 2);

  geometries.push(outerGeo, midGeo, tickGeo, innerGeo, beaconGeo);
  materials.push(outerMat, midMat, tickMat, innerMat, beaconMat);

  return {
    group,
    ringOuter,
    ringMid,
    ringInner,
    beaconMat,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export function updateGyroscopeCage(
  cage: GyroscopeCage,
  time: number,
  accentColor: THREE.Color,
  pulseIntensity: number
): void {
  cage.ringOuter.rotation.y = time * 0.09;
  cage.ringOuter.rotation.z = -0.18 + Math.sin(time * 0.15) * 0.08;

  cage.ringMid.rotation.x = -0.58 + time * 0.12;
  cage.ringMid.rotation.y = 0.35 - time * 0.08;

  cage.ringInner.rotation.y = -0.42 + time * 0.19;
  cage.ringInner.rotation.z = 0.15 + time * 0.11;

  cage.beaconMat.emissive.copy(accentColor);
  cage.beaconMat.emissiveIntensity = 0.9 + pulseIntensity * 0.65;
}

/**
 * Creates a smooth volumetric multi-beam projector god-ray array (primary overhead shaft +
 * 3 angled sweeping truss shafts) with view-angle Fresnel edge falloff and audio-reactive caustics.
 */
export function createVolumetricProjectorArray(): {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
  rimMaterial: THREE.ShaderMaterial;
  sideShafts: THREE.Mesh[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  const mainGeo = new THREE.CylinderGeometry(0.42, 3.55, 6.6, 48, 1, true);
  const sideGeo = new THREE.CylinderGeometry(0.16, 1.95, 7.2, 32, 1, true);

  const makeShaftMat = (baseIntensity: number, isAccentWeighted: boolean) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAccentColor: { value: new THREE.Color(0xf5a623) },
        uRimColor: { value: new THREE.Color(0x6395ff) },
        uIntensity: { value: baseIntensity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = mvPos.xyz;
          vViewNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uAccentColor;
        uniform vec3 uRimColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;

        void main() {
          vec3 viewDir = normalize(-vViewPos);
          // View-angle Fresnel edge fade removes hard silhouette lines on every cone
          float ndv = abs(dot(normalize(vViewNormal), viewDir));
          float edgeFade = pow(ndv, 1.65);

          // Smooth top-to-bottom atmospheric attenuation with bright upper projector emitter apex
          float verticalFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.74, vUv.y);
          float apexBoost = 1.0 + smoothstep(0.35, 1.0, vUv.y) * 0.55;

          // Animated atmospheric dust & caustic light curtains
          float rayA = 0.5 + 0.5 * sin(vUv.x * 37.699 + uTime * 0.48);
          float rayB = 0.5 + 0.5 * cos(vUv.x * 18.849 - uTime * 0.34);
          float shafts = 0.44 + 0.56 * rayA * rayB;

          vec3 tint = ${
            isAccentWeighted
              ? 'mix(uAccentColor, uRimColor, 0.34)'
              : 'mix(uRimColor, uAccentColor, 0.48)'
          };
          float alpha = edgeFade * verticalFade * apexBoost * shafts * uIntensity;
          gl_FragColor = vec4(tint, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

  const material = makeShaftMat(0.28, false);
  const rimMaterial = makeShaftMat(0.22, true);

  const mainMesh = new THREE.Mesh(mainGeo, material);
  mainMesh.position.set(0, 1.56, 0);
  mainMesh.frustumCulled = false;
  group.add(mainMesh);

  // 3 angled architectural truss spotlight cones slicing diagonally across the stage
  const sideShafts: THREE.Mesh[] = [];
  const angles = [0.4, 2.5, 4.6];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    const shaft = new THREE.Mesh(sideGeo, rimMaterial);
    shaft.position.set(Math.cos(a) * 1.45, 1.45, Math.sin(a) * 1.45);
    shaft.rotation.z = Math.cos(a) * 0.36;
    shaft.rotation.x = -Math.sin(a) * 0.36;
    shaft.frustumCulled = false;
    group.add(shaft);
    sideShafts.push(shaft);
  }

  return {
    group,
    material,
    rimMaterial,
    sideShafts,
    dispose: () => {
      mainGeo.dispose();
      sideGeo.dispose();
      material.dispose();
      rimMaterial.dispose();
    },
  };
}

// Keep legacy export alias so existing imports remain intact if referenced
export const createVolumetricLightCone = createVolumetricProjectorArray;

export interface SilkRibbonMeshObject {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

/**
 * Builds the GPU triangle-strip ShaderMaterial & BufferGeometry for flowing extremity silk ribbons.
 */
export function createSilkRibbonMesh(
  maxVertices: number,
  indices: Uint16Array,
  uvs: Float32Array
): SilkRibbonMeshObject {
  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(maxVertices * 3), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const alphaAttr = new THREE.BufferAttribute(new Float32Array(maxVertices), 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);

  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('aAlpha', alphaAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.86 },
      uAccentColor: { value: new THREE.Color(0xf5a623) },
      uRimColor: { value: new THREE.Color(0x6395ff) },
    },
    vertexShader: `
      attribute float aAlpha;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uAccentColor;
      uniform vec3 uRimColor;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.004) discard;
        // Soft silky cross-sectional core falloff (vUv.y = 0..1 across width)
        float edgeMask = sin(vUv.y * 3.14159265);
        float coreSheen = pow(edgeMask, 0.72);
        // Subtle iridescent hue drift along trail length
        float flow = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 4.5);
        vec3 col = mix(uAccentColor, uRimColor, vUv.x * 0.65 + flow * 0.15);
        col += vec3(0.9, 0.95, 1.0) * pow(edgeMask, 3.0) * (1.0 - vUv.x) * 0.45;
        float alpha = vAlpha * coreSheen * uOpacity * 0.72;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  return {
    mesh,
    geometry,
    material,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * 3D Volumetric Fresnel Plasma Shockwave Sphere replacing flat 2D RingGeometry discs.
 */
export function createPlasmaShockwaveSphere(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.IcosahedronGeometry(1.0, 3);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAccentColor: { value: new THREE.Color(0xf5a623) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        float disp = sin(position.x * 7.5 + uTime * 7.0) *
                     cos(position.y * 6.5 - uTime * 5.5) * 0.045;
        vec3 displaced = position + normal * disp;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = mvPos.xyz;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uAccentColor;
      uniform float uOpacity;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 viewDir = normalize(-vViewPos);
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vViewNormal), viewDir)), 0.0, 1.0), 2.1);
        float bands = 0.55 + 0.45 * cos(length(vLocalPos.xz) * 14.0 - uTime * 10.0);
        vec3 col = mix(uAccentColor, vec3(1.0, 0.96, 0.9), fresnel * 0.45);
        float alpha = fresnel * bands * uOpacity;
        if (alpha <= 0.002) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.visible = false;
  mesh.frustumCulled = false;

  return {
    mesh,
    material,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

export interface CurlShardField {
  mesh: THREE.InstancedMesh;
  count: number;
  positions: Float32Array;
  phases: Float32Array;
  dispose: () => void;
}

/**
 * Replaces 1px WebGL debug lines with GPU-instanced 3D tapered prism flow shards
 * oriented continuously along the divergence-free curl velocity field.
 */
export function createCurlShardField(count = 144): CurlShardField {
  const geo = new THREE.OctahedronGeometry(0.015, 0);
  geo.scale(0.65, 5.2, 0.65);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf5a623,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.65,
    transparent: true,
    opacity: 0.82,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const theta = ((i * 137.508) % 360) * (Math.PI / 180);
    const rad = 1.15 + ((i * 37) % 100) * 0.014;
    const y = -1.25 + ((i * 23) % 100) * 0.025;
    positions[i * 3] = Math.cos(theta) * rad;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * rad;
    phases[i] = (i % 48) / 48;
  }

  return {
    mesh,
    count,
    positions,
    phases,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function updateCurlShardField(
  field: CurlShardField,
  curlFrequency: number,
  time: number,
  dt: number,
  isPlaying: boolean,
  noise3D: Noise3DFn,
  accentColor: THREE.Color
): void {
  const cFreq = curlFrequency * 0.72;
  const { count, positions, phases, mesh } = field;
  const mat = mesh.material as THREE.MeshStandardMaterial;
  mat.emissive.copy(accentColor);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px = positions[i3];
    let py = positions[i3 + 1];
    let pz = positions[i3 + 2];

    computeCurlVector(px, py, pz, cFreq, time, noise3D, _curlOut, 0.008);
    const mag = Math.hypot(_curlOut.x, _curlOut.y, _curlOut.z) || 1;
    _dir.set(_curlOut.x / mag, _curlOut.y / mag, _curlOut.z / mag);

    if (isPlaying) {
      const advect = dt * 0.75;
      px += _dir.x * advect;
      py += _dir.y * advect;
      pz += _dir.z * advect;

      const r = Math.hypot(px, pz);
      if (r > 2.85 || r < 0.75 || py > 1.85 || py < -1.48) {
        const theta = ((i * 137.508) % 360) * (Math.PI / 180) + time * 0.25;
        const rad = 1.2 + (i % 5) * 0.22;
        px = Math.cos(theta) * rad;
        py = -1.2 + ((i * 19) % 100) * 0.024;
        pz = Math.sin(theta) * rad;
      }
      positions[i3] = px;
      positions[i3 + 1] = py;
      positions[i3 + 2] = pz;
    }

    _vecA.set(px, py, pz);
    _quat.setFromUnitVectors(_up, _dir);
    const speedScale = 0.75 + Math.min(1.1, mag * 0.55);
    _scale.set(1.0, speedScale, 1.0);
    _mat4.compose(_vecA, _quat, _scale);
    mesh.setMatrixAt(i, _mat4);

    const flicker = 0.5 + 0.5 * Math.sin(time * 2.5 + phases[i] * 6.28318);
    _color.setHex(0x3a4759).lerp(accentColor, 0.45 + flicker * 0.55);
    mesh.setColorAt(i, _color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
