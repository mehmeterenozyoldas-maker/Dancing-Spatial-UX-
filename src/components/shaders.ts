import * as THREE from 'three';

/**
 * Post-processing shader combining:
 * 1. Anamorphic horizontal glare streaks & warm highlight halation on HDR peaks
 * 2. Radial spectral chromatic dispersion
 * 3. Filmic Lift/Gamma/Gain shadow-cool / highlight-accent color grading
 * 4. Beat-reactive atmospheric scatter, film grain & optical vignette
 */
export const SpectralOpticsShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.45 },
    uAberration: { value: 0.0024 },
    uAnamorphic: { value: 0.56 },
    uGrain: { value: 0.028 },
    uBeatFlash: { value: 0.0 },
    uAccentColor: { value: new THREE.Color(0xf5a623) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uAberration;
    uniform float uAnamorphic;
    uniform float uGrain;
    uniform float uBeatFlash;
    uniform vec3 uAccentColor;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec2 offset = vUv - 0.5;
      float dist = length(offset);
      vec2 shift = offset * pow(dist, 1.35) * uAberration;

      float r = texture2D(tDiffuse, clamp(vUv - shift, 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv + shift, 0.0, 1.0)).b;
      vec3 col = vec3(r, g, b);

      // Horizontal Anamorphic Cinema Lens Flare + soft diagonal halation on HDR lobes
      if (uAnamorphic > 0.005) {
        vec3 streak = vec3(0.0);
        for (int i = -5; i <= 5; i++) {
          if (i == 0) continue;
          float fi = float(i);
          float w = exp(-abs(fi) * 0.38);
          vec2 suv = clamp(vec2(vUv.x + fi * 0.0062, vUv.y), 0.0, 1.0);
          vec3 sCol = texture2D(tDiffuse, suv).rgb;
          float sLuma = max(0.0, luma(sCol) - 0.64);
          streak += sCol * sLuma * w;
        }
        col += streak * uAnamorphic * mix(vec3(1.0), uAccentColor, 0.48) * 0.25;
      }

      // Cool obsidian shadow lift + subtle warm highlight contrast
      float lum = luma(col);
      vec3 shadowTint = vec3(0.95, 0.99, 1.06);
      vec3 highlightTint = mix(vec3(1.0), 0.92 + uAccentColor * 0.16, 0.45);
      col *= mix(shadowTint, highlightTint, smoothstep(0.08, 0.78, lum));

      // Overhead radial atmospheric scatter pulsing gently with beat transients
      float scatterDist = length((vUv - vec2(0.5, 0.86)) * vec2(0.92, 1.35));
      float scatter = exp(-scatterDist * 2.85) * (0.068 + uBeatFlash * 0.055);
      col += mix(vec3(0.42, 0.58, 0.86), uAccentColor, 0.36) * scatter;

      // Subtle cinema film grain
      float grain = (hash12(vUv * 512.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
      col += grain;

      // Optical radial vignette
      float vig = smoothstep(0.96, 0.22, dist * (0.92 + uVignette * 0.55));
      col *= mix(1.0, vig, uVignette);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

/**
 * Custom GLSL Polar Coordinate Interferometer + Wave-Equation Shockwave Floor Material.
 * Engineered with balanced transparency so the real-time planar Reflector beneath shines through cleanly.
 */
export function createInterferometerFloorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAccentColor: { value: new THREE.Color(0xf5a623) },
      uShockPos: { value: new THREE.Vector3(0, 0, 0) },
      uShockRadius: { value: 0 },
      uShockActive: { value: 0 },
      uBeatPulse: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uAccentColor;
      uniform vec3 uShockPos;
      uniform float uShockRadius;
      uniform float uShockActive;
      uniform float uBeatPulse;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float r = length(p);
        float theta = atan(p.y, p.x);

        // Radial fade-out into dark chamber floor
        float radialMask = smoothstep(8.4, 2.0, r);
        if (radialMask <= 0.001) discard;

        // Concentric harmonic interferometer rings + fine polar ticks
        float rings = smoothstep(0.974, 0.996, cos(r * 5.23598));
        float fineGrid = smoothstep(0.986, 0.998, cos(p.x * 6.28318)) +
                         smoothstep(0.986, 0.998, cos(p.y * 6.28318));

        // Vernier angular radial spokes inside calibration radius
        float spokeMask = smoothstep(3.8, 1.2, r) * smoothstep(0.6, 1.4, r);
        float spokes = smoothstep(0.988, 0.999, cos(theta * 24.0 + uTime * 0.08)) * spokeMask;

        // Ambient beat ripple outward from center
        float beatRing = exp(-abs(r - (1.2 + uBeatPulse * 1.4)) * 4.5) * uBeatPulse * 0.32;

        // Expanding wave-equation shockwave interference ripple on stage plane
        float dShock = length(p - uShockPos.xz);
        float wavePacket = exp(-abs(dShock - uShockRadius) * 3.8) *
                           (0.5 + 0.5 * cos((dShock - uShockRadius) * 22.0)) *
                           uShockActive;

        vec3 baseSlate = vec3(0.03, 0.04, 0.06);
        vec3 lineCol = mix(vec3(0.18, 0.24, 0.34), uAccentColor, 0.42);

        vec3 col = baseSlate * 0.22;
        col += lineCol * (rings * 0.56 + fineGrid * 0.14 + spokes * 0.48);
        col += uAccentColor * (wavePacket * 0.95 + beatRing);

        float alpha = radialMask * clamp(0.06 + rings * 0.46 + fineGrid * 0.11 + spokes * 0.36 + wavePacket * 0.8 + beatRing, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Specular dark obsidian glass floor disc providing subtle floor sheen & bounce pool
 * when hardware planar Reflector is bypassed in software WebGL environments.
 */
export function createObsidianFloorMirrorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAccentColor: { value: new THREE.Color(0xf5a623) },
      uReflectivity: { value: 0.48 },
      uBeatPulse: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uAccentColor;
      uniform float uReflectivity;
      uniform float uBeatPulse;
      varying vec3 vWorldPos;

      void main() {
        float r = length(vWorldPos.xz);
        float pool = exp(-r * r * 0.22);
        float rimSheen = exp(-abs(r - 2.35) * 2.2) * 0.45;
        vec3 baseGlass = vec3(0.025, 0.03, 0.045);
        vec3 refTint = mix(vec3(0.14, 0.20, 0.32), uAccentColor, 0.52);
        vec3 col = baseGlass * 0.5 + refTint * (pool * (0.28 + uBeatPulse * 0.16) + rimSheen) * uReflectivity;
        float alpha = smoothstep(7.8, 1.2, r) * clamp(0.45 + pool * 0.4, 0.0, 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export interface FiberShaderUniforms {
  uTime: { value: number };
  uPulse: { value: number };
  uIridescence: { value: number };
  uRimColor: { value: THREE.Color };
  uSpecColor: { value: THREE.Color };
  uAccentColor: { value: THREE.Color };
}

/**
 * Injects Kajiya-Kay dual-lobe anisotropic specular shading, Frenet curvature-coupled
 * thin-film spectral iridescence, Fresnel edge sheen, and continuous traveling soliton
 * wave packets into MeshStandardMaterial for the 21,000 fiber instances.
 */
export function injectKajiyaKayFiberShader(
  material: THREE.MeshStandardMaterial,
  uniforms: FiberShaderUniforms
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uIridescence = uniforms.uIridescence;
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uSpecColor = uniforms.uSpecColor;
    shader.uniforms.uAccentColor = uniforms.uAccentColor;

    shader.vertexShader =
      `attribute vec4 aSegMeta;\nvarying vec4 vSegMeta;\nvarying vec3 vFiberTangent;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vSegMeta = aSegMeta;
        #ifdef USE_INSTANCING
          vFiberTangent = normalize((modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        #else
          vFiberTangent = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        #endif
        `
      );

    shader.fragmentShader =
      `uniform float uTime;\nuniform float uPulse;\nuniform float uIridescence;\nuniform vec3 uRimColor;\nuniform vec3 uSpecColor;\nuniform vec3 uAccentColor;\nvarying vec4 vSegMeta;\nvarying vec3 vFiberTangent;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 viewDir = normalize(vViewPosition);
        vec3 nNorm = normalize(normal);
        vec3 tNorm = normalize(vFiberTangent);

        // Key light half-vector in approximate studio view direction
        vec3 keyDir = normalize(vec3(0.55, 0.78, 0.58));
        vec3 halfVec = normalize(keyDir + viewDir);

        // Kajiya-Kay / Marschner dual-lobe shifted tangent specular
        vec3 tPrimary = normalize(tNorm - nNorm * 0.09);
        vec3 tSecondary = normalize(tNorm + nNorm * 0.16);
        float td1 = dot(tPrimary, halfVec);
        float td2 = dot(tSecondary, halfVec);
        float sinTH1 = sqrt(max(0.0, 1.0 - td1 * td1));
        float sinTH2 = sqrt(max(0.0, 1.0 - td2 * td2));
        float specPrimary = pow(sinTH1, 44.0) * 0.42;
        float specSecondary = pow(sinTH2, 18.0) * 0.28;

        // Grazing Fresnel rim sheen weighted by local Frenet curvature
        float fresnel = pow(1.0 - clamp(abs(dot(viewDir, nNorm)), 0.0, 1.0), 2.6);

        // Thin-film spectral iridescence coupled to local curvature vSegMeta.z
        float iridPhase = fresnel * 6.28318 + vSegMeta.z * 5.2 + uTime * 0.55;
        vec3 iridSpectrum = 0.5 + 0.5 * cos(iridPhase + vec3(0.0, 2.094, 4.188));

        // Continuous traveling soliton action-potential wave packet along normalized strand t = vSegMeta.x
        float wavePos = fract(uTime * 0.46 + vSegMeta.w);
        float soliton = exp(-pow((vSegMeta.x - wavePos) * 5.4, 2.0)) * uPulse * (0.28 + vSegMeta.y * 0.85);

        gl_FragColor.rgb += uRimColor * fresnel * (0.22 + vSegMeta.z * 0.38);
        gl_FragColor.rgb += uSpecColor * (specSecondary + specPrimary * 0.45);
        gl_FragColor.rgb += vec3(0.95, 0.97, 1.0) * specPrimary * 0.35;
        gl_FragColor.rgb += iridSpectrum * fresnel * uIridescence * (0.18 + vSegMeta.z * 0.48);
        gl_FragColor.rgb += uAccentColor * soliton * 0.78;
        #include <dithering_fragment>
        `
      );
  };
}

/**
 * Builds a multi-part architectural Spatial Calibration Pedestal (THREE.Group)
 * with varied PBR materials and grounded bottom-center symmetry.
 */
export function createSpatialStageGroup(): {
  group: THREE.Group;
  innerRing: THREE.Mesh;
  outerArcLeft: THREE.Mesh;
  outerArcRight: THREE.Mesh;
  pylonTips: THREE.Mesh[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Anodized matte carbon outer base collar
  const outerBaseGeo = new THREE.TorusGeometry(3.05, 0.026, 10, 96);
  outerBaseGeo.rotateX(Math.PI / 2);
  const outerBaseMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    roughness: 0.78,
    metalness: 0.25,
  });
  const outerBase = new THREE.Mesh(outerBaseGeo, outerBaseMat);
  outerBase.position.y = -1.66;
  group.add(outerBase);
  geometries.push(outerBaseGeo);
  materials.push(outerBaseMat);

  // 2. Brushed titanium inner calibration ring
  const innerRingGeo = new THREE.TorusGeometry(1.72, 0.016, 10, 72);
  innerRingGeo.rotateX(Math.PI / 2);
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0x627084,
    roughness: 0.22,
    metalness: 0.88,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = -1.65;
  group.add(innerRing);
  geometries.push(innerRingGeo);
  materials.push(innerRingMat);

  // 3. Opposing rotating harmonic gimbal arcs
  const arcGeo = new THREE.TorusGeometry(2.38, 0.014, 8, 48, Math.PI * 0.45);
  arcGeo.rotateX(Math.PI / 2);
  const arcMat = new THREE.MeshStandardMaterial({
    color: 0x8e9bb0,
    roughness: 0.28,
    metalness: 0.85,
  });
  const outerArcLeft = new THREE.Mesh(arcGeo, arcMat);
  outerArcLeft.position.y = -1.63;
  const outerArcRight = new THREE.Mesh(arcGeo, arcMat);
  outerArcRight.position.y = -1.63;
  outerArcRight.rotation.y = Math.PI;
  group.add(outerArcLeft, outerArcRight);
  geometries.push(arcGeo);
  materials.push(arcMat);

  // 4. Four chamfered architectural caliper pylons (ExtrudeGeometry with bevel)
  const strutShape = new THREE.Shape();
  strutShape.moveTo(-0.04, 0);
  strutShape.lineTo(0.04, 0);
  strutShape.lineTo(0.022, 0.28);
  strutShape.lineTo(-0.022, 0.28);
  strutShape.closePath();

  const strutGeo = new THREE.ExtrudeGeometry(strutShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  strutGeo.center();
  const strutMat = new THREE.MeshStandardMaterial({
    color: 0x222834,
    roughness: 0.68,
    metalness: 0.42,
  });

  const tipGeo = new THREE.OctahedronGeometry(0.028, 0);
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xf5a623,
    emissive: 0xf5a623,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.3,
  });

  const pylonTips: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const rad = 2.98;
    const pylon = new THREE.Group();
    pylon.position.set(Math.cos(a) * rad, -1.54, Math.sin(a) * rad);
    pylon.rotation.y = -a + Math.PI / 2;

    const strut = new THREE.Mesh(strutGeo, strutMat);
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = 0.18;
    pylon.add(strut, tip);
    pylonTips.push(tip);
    group.add(pylon);
  }
  geometries.push(strutGeo, tipGeo);
  materials.push(strutMat, tipMat);

  return {
    group,
    innerRing,
    outerArcLeft,
    outerArcRight,
    pylonTips,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
