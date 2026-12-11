import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createNoise3D } from 'simplex-noise';
import {
  StickyNote,
  ChevronDown,
  ChevronUp,
  X,
  ExternalLink,
  GripHorizontal,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import type { WindowPortalState } from '../hooks/useEntanglement';
import { computePortalCameraProjection } from '../sim/portalLayout';
import {
  computeBeatPulse,
  computeRigSegments,
  createSegmentPool,
} from '../sim/rigs';
import {
  COLOR_PALETTES,
  createCameraChoreoState,
  stepCameraChoreography,
  stepShockwave,
  type ShockwaveState,
} from '../sim/motionDesign';
import {
  createDirectorCameraState,
  extractRigCoreCenter,
  stepDirectorCamera,
} from '../sim/director';
import {
  SILK_MAX_HISTORY,
  SILK_RIBBON_COUNT,
  createSilkRibbonBuffers,
  extractRibbonAnchors,
  resetSilkRibbonBuffers,
  stepSilkRibbons,
  type RibbonAnchorPoint,
} from '../sim/ribbons';
import { studioAudioEngine } from '../audio/audioEngine';
import {
  createVerletBuffers,
  resetVerletBuffers,
  stepVerletSimulation,
  type ForcePoint,
} from '../sim/verlet';
import {
  SpectralOpticsShader,
  createInterferometerFloorMaterial,
  createObsidianFloorMirrorMaterial,
  createSpatialStageGroup,
  injectKajiyaKayFiberShader,
} from './shaders';
import {
  createCurlShardField,
  createExoskeletonRig,
  createGyroscopeCage,
  createPlasmaShockwaveSphere,
  createSilkRibbonMesh,
  createVolumetricProjectorArray,
  updateCurlShardField,
  updateExoskeletonRig,
  updateGyroscopeCage,
} from './stageRig';

interface StringCharacterProps {
  isMinimal?: boolean;
  hideHud?: boolean;
  selfId: string;
  windows: WindowPortalState[];
  windowsMapRef: React.MutableRefObject<Map<string, WindowPortalState>>;
  reportViewportRect?: (vpX: number, vpY: number, vpW: number, vpH: number) => void;
  broadcastShockwave?: (x: number, y: number, z: number) => void;
  forceAngleMode?: boolean;
  azimuthOffsetRad?: number;
  onOpenNewViewport?: () => void;
  onAddFloatingPortal?: () => void;
}

const MAX_STRINGS = 3000;
const POINTS_PER_STRING = 8;
const SEGMENTS_PER_STRING = POINTS_PER_STRING - 1; // 7
const MAX_INSTANCES = MAX_STRINGS * SEGMENTS_PER_STRING; // 21,000
const PARTICLE_COUNT = 550;

// Module-scope reusable math objects for zero-GC render loop
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _baseColor = new THREE.Color(0x131720);
const _midColor = new THREE.Color(0x414c5e);
const _accentColor = new THREE.Color(0xf5a623);
const _rimColor = new THREE.Color(0xffc266);
const _specColor = new THREE.Color(0x6ba6ff);
const _ndc = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const StringCharacter: React.FC<StringCharacterProps> = ({
  isMinimal = false,
  hideHud = false,
  selfId,
  windows,
  windowsMapRef,
  reportViewportRect,
  broadcastShockwave,
  forceAngleMode = false,
  azimuthOffsetRad = 0,
  onOpenNewViewport,
  onAddFloatingPortal,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const instanceCountRef = useRef<HTMLSpanElement | null>(null);
  const energyRef = useRef<HTMLSpanElement | null>(null);
  const curvRef = useRef<HTMLSpanElement | null>(null);
  const oscCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const cameraMode = useSimStore((s) => s.cameraMode);
  const rigType = useSimStore((s) => s.rigType);
  const danceStyle = useSimStore((s) => s.danceStyle);
  const motionPreset = useSimStore((s) => s.motionPreset);
  const isEntangled = useSimStore((s) => s.isEntangled);
  const isPlaying = useSimStore((s) => s.isPlaying);
  const stringCount = useSimStore((s) => s.stringCount);
  const toneCurve = useSimStore((s) => s.toneCurve);
  const directorEnabled = useSimStore((s) => s.directorEnabled);
  const cinemaMatte = useSimStore((s) => s.cinemaMatte);
  const audioMode = useSimStore((s) => s.audioMode);

  const geometryNote = useSimStore((s) => s.geometryNote);
  const geometryNotePos = useSimStore((s) => s.geometryNotePos);
  const isGeometryNoteVisible = useSimStore((s) => s.isGeometryNoteVisible);
  const isGeometryNoteCollapsed = useSimStore((s) => s.isGeometryNoteCollapsed);
  const setGeometryNote = useSimStore((s) => s.setGeometryNote);
  const setGeometryNotePos = useSimStore((s) => s.setGeometryNotePos);
  const setIsGeometryNoteVisible = useSimStore((s) => s.setIsGeometryNoteVisible);
  const setIsGeometryNoteCollapsed = useSimStore((s) => s.setIsGeometryNoteCollapsed);

  const [dismissedPrompt, setDismissedPrompt] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);

  const windowsMapRefProxy = useRef(windowsMapRef);
  windowsMapRefProxy.current = windowsMapRef;
  const selfIdRef = useRef(selfId);
  selfIdRef.current = selfId;
  const isMinimalRef = useRef(isMinimal);
  isMinimalRef.current = isMinimal;
  const reportViewportRectProxy = useRef(reportViewportRect);
  reportViewportRectProxy.current = reportViewportRect;
  const broadcastShockwaveProxy = useRef(broadcastShockwave);
  broadcastShockwaveProxy.current = broadcastShockwave;
  const forceAngleModeRef = useRef(forceAngleMode);
  forceAngleModeRef.current = forceAngleMode;
  const azimuthOffsetRef = useRef(azimuthOffsetRad);
  azimuthOffsetRef.current = azimuthOffsetRad;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040507);
    scene.fog = new THREE.FogExp2(0x040507, 0.068);
    scene.environmentIntensity = 0.34;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 0.18, useSimStore.getState().cameraZoom);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping =
      useSimStore.getState().toneCurve === 'agx'
        ? THREE.AgXToneMapping
        : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = useSimStore.getState().exposure;
    renderer.shadowMap.enabled = !isSoftwareGl && useSimStore.getState().showShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Subtle Studio Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // High-Contrast 3-Point Dark Studio Lighting with Tight Shadow Frustum
    const hemiLight = new THREE.HemisphereLight(0x5b6e8c, 0x050608, 0.44);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdfb8, 1.42);
    keyLight.position.set(4.5, 6.2, 4.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1.0;
      keyLight.shadow.camera.far = 22.0;
      keyLight.shadow.camera.left = -4.2;
      keyLight.shadow.camera.right = 4.2;
      keyLight.shadow.camera.top = 4.2;
      keyLight.shadow.camera.bottom = -4.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 3.0;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6395ff, 1.28);
    rimLight.position.set(-5.2, 2.6, -4.5);
    scene.add(rimLight);

    // Dynamic under-stage accent bounce light pulsing with soliton & shockwave energy
    const bounceLight = new THREE.PointLight(0xf5a623, 2.2, 8.5, 1.6);
    bounceLight.position.set(0, -1.35, 0);
    scene.add(bounceLight);

    // Real-Time Planar Mirror Floor beneath semi-transparent Interferometer stage (GPU path)
    let reflector: Reflector | null = null;
    let reflectorGeo: THREE.CircleGeometry | null = null;
    let fallbackMirrorMat: THREE.ShaderMaterial | null = null;
    let fallbackMirrorMesh: THREE.Mesh | null = null;
    if (!isSoftwareGl) {
      reflectorGeo = new THREE.CircleGeometry(7.8, 64);
      reflector = new Reflector(reflectorGeo, {
        clipBias: 0.003,
        textureWidth: Math.max(256, Math.round(width * 0.5)),
        textureHeight: Math.max(256, Math.round(height * 0.5)),
        color: 0x2a313e,
      });
      reflector.rotation.x = -Math.PI / 2;
      reflector.position.y = -1.694;
      scene.add(reflector);
    } else {
      reflectorGeo = new THREE.CircleGeometry(7.8, 48);
      fallbackMirrorMat = createObsidianFloorMirrorMaterial();
      fallbackMirrorMesh = new THREE.Mesh(reflectorGeo, fallbackMirrorMat);
      fallbackMirrorMesh.rotation.x = -Math.PI / 2;
      fallbackMirrorMesh.position.y = -1.694;
      scene.add(fallbackMirrorMesh);
    }

    // Calibrated Soft Shadow Catcher Plane above Mirror Floor
    const shadowCatcherGeo = new THREE.CircleGeometry(5.8, 48);
    shadowCatcherGeo.rotateX(-Math.PI / 2);
    const shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.44 });
    const shadowCatcher = new THREE.Mesh(shadowCatcherGeo, shadowCatcherMat);
    shadowCatcher.position.y = -1.672;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    // Polar Coordinate Interferometer + Wave-Equation Floor Plane
    const floorGeo = new THREE.PlaneGeometry(18, 18, 1, 1);
    floorGeo.rotateX(-Math.PI / 2);
    const interferometerMat = createInterferometerFloorMaterial();
    const floorMesh = new THREE.Mesh(floorGeo, interferometerMat);
    floorMesh.position.y = -1.675;
    scene.add(floorMesh);

    // Composite Architectural Calibration Pedestal (THREE.Group)
    const stageRig = createSpatialStageGroup();
    scene.add(stageRig.group);

    // Volumetric Multi-Shaft Projector Light Cone Array
    const projectorArray = createVolumetricProjectorArray();
    scene.add(projectorArray.group);

    // 3-Axis Containment Gyroscope / Astrolabe Cage
    const gyroscope = createGyroscopeCage();
    scene.add(gyroscope.group);

    // Sculpted Articulated Exoskeleton Core (inside fibrous mass)
    const exoskeleton = createExoskeletonRig(24);
    scene.add(exoskeleton.group);

    // GPU-Instanced 3D Curl-Noise Flow Shards
    const curlShards = createCurlShardField(144);
    scene.add(curlShards.mesh);

    // OrbitControls for Manual mode
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 20.0;
    controls.target.set(0, 0.05, 0);
    controls.enabled = useSimStore.getState().cameraMode === 'manual';

    // GPU Post-Processing Stack with Spectral Anamorphic Optics + OutputPass
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let bokehPass: BokehPass | null = null;
    let opticsPass: ShaderPass | null = null;

    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      const state0 = useSimStore.getState();
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        state0.bloomStrength,
        0.38,
        state0.bloomThreshold
      );
      composer.addPass(bloomPass);

      bokehPass = new BokehPass(scene, camera, {
        focus: state0.focusDistance,
        aperture: state0.aperture,
        maxblur: 0.006,
      });
      composer.addPass(bokehPass);

      opticsPass = new ShaderPass(SpectralOpticsShader);
      composer.addPass(opticsPass);

      const outputPass = new OutputPass();
      composer.addPass(outputPass);
    }

    // 3,000 strings x 7 tapered cylinder segments = 21,000 instances
    const cylinderGeo = new THREE.CylinderGeometry(0.0042, 0.0115, 1, 4, 1, true);
    const segMetaData = new Float32Array(MAX_INSTANCES * 4);
    const segMetaAttr = new THREE.InstancedBufferAttribute(segMetaData, 4);
    segMetaAttr.setUsage(THREE.DynamicDrawUsage);
    cylinderGeo.setAttribute('aSegMeta', segMetaAttr);

    const fiberUniforms = {
      uTime: { value: 0 },
      uPulse: { value: 0.72 },
      uIridescence: { value: 0.55 },
      uRimColor: { value: new THREE.Color(0xffc266) },
      uSpecColor: { value: new THREE.Color(0x6ba6ff) },
      uAccentColor: { value: new THREE.Color(0xf5a623) },
    };

    const fiberMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.58,
    });
    injectKajiyaKayFiberShader(fiberMaterial, fiberUniforms);

    const instancedMesh = new THREE.InstancedMesh(
      cylinderGeo,
      fiberMaterial,
      MAX_INSTANCES
    );
    instancedMesh.frustumCulled = false;
    instancedMesh.castShadow = !isSoftwareGl;
    instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(instancedMesh);

    // Silk Motion Ribbons anchored to dancer extremities
    const ribbonBuf = createSilkRibbonBuffers(SILK_RIBBON_COUNT, SILK_MAX_HISTORY);
    const ribbonAnchors: RibbonAnchorPoint[] = Array.from(
      { length: SILK_RIBBON_COUNT },
      () => ({ x: 0, y: 0, z: 0, width: 0.05 })
    );
    const silkMeshObj = createSilkRibbonMesh(
      SILK_RIBBON_COUNT * SILK_MAX_HISTORY * 2,
      ribbonBuf.indices,
      ribbonBuf.uvs
    );
    scene.add(silkMeshObj.mesh);

    // Ambient Kinetic Particle Field (550 motes with custom circular glow shader)
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particlePhases = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const rad = 0.8 + ((i * 29) % 100) * 0.032;
      particlePositions[i * 3] = Math.cos(theta) * rad;
      particlePositions[i * 3 + 1] = -1.4 + ((i * 17) % 100) * 0.032;
      particlePositions[i * 3 + 2] = Math.sin(theta) * rad;
      particlePhases[i] = (i % 64) * 0.1;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(particlePositions, 3)
    );
    particleGeo.setAttribute(
      'aPhase',
      new THREE.BufferAttribute(particlePhases, 1)
    );

    const particleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xf5a623) },
      },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(24.0 / -mvPosition.z, 2.0, 6.5);
          vAlpha = 0.25 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.8 + aPhase));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(uColor, glow * vAlpha * 0.65);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    scene.add(particlePoints);

    // 3D Volumetric Fresnel Plasma Shockwave Sphere
    const plasmaSphere = createPlasmaShockwaveSphere();
    scene.add(plasmaSphere.mesh);

    const shockwave: ShockwaveState = {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      radius: 0,
      maxRadius: 4.8,
      strength: 0.095,
    };

    // Skeleton debug lines
    const maxSkeletonVerts = 48;
    const skeletonPositions = new Float32Array(maxSkeletonVerts * 3);
    const skeletonGeo = new THREE.BufferGeometry();
    skeletonGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(skeletonPositions, 3)
    );
    const skeletonMat = new THREE.LineBasicMaterial({
      color: 0xf5a623,
      transparent: true,
      opacity: 0.85,
    });
    const skeletonLines = new THREE.LineSegments(skeletonGeo, skeletonMat);
    skeletonLines.frustumCulled = false;
    scene.add(skeletonLines);

    // Entangled window boundary wireframe overlay
    const maxBoundVerts = 64;
    const boundPositions = new Float32Array(maxBoundVerts * 3);
    const boundGeo = new THREE.BufferGeometry();
    boundGeo.setAttribute('position', new THREE.BufferAttribute(boundPositions, 3));
    const boundMat = new THREE.LineBasicMaterial({
      color: 0x556070,
      transparent: true,
      opacity: 0.45,
    });
    const boundLines = new THREE.LineSegments(boundGeo, boundMat);
    boundLines.frustumCulled = false;
    scene.add(boundLines);

    // Force vector lines
    const maxTrailVerts = 64;
    const trailPositions = new Float32Array(maxTrailVerts * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xf5a623,
      transparent: true,
      opacity: 0.55,
    });
    const trailLines = new THREE.LineSegments(trailGeo, trailMat);
    trailLines.frustumCulled = false;
    scene.add(trailLines);

    // Initialize simulation buffers locked to sharedEpochMs
    const segmentPool = createSegmentPool(24);
    const verletBuf = createVerletBuffers(MAX_STRINGS, POINTS_PER_STRING);
    const noise3D = createNoise3D(() => 0.314159);
    const initState = useSimStore.getState();
    const choreoState = createCameraChoreoState(initState.cameraZoom);
    const directorState = createDirectorCameraState(initState.cameraZoom);
    const rigCorePos = { x: 0, y: 0, z: 0 };
    let simTime = Math.max(
      0,
      ((Date.now() - initState.sharedEpochMs) / 1000) * initState.simSpeed
    );
    let lastRigType = initState.rigType;
    let lastResetNonce = initState.resetNonce;
    let lastShockNonce = initState.remoteShockwave?.nonce ?? 0;

    const initSegCount = computeRigSegments(
      lastRigType,
      simTime,
      segmentPool,
      initState.danceStyle,
      initState.danceBpm
    );
    resetVerletBuffers(verletBuf, segmentPool, initSegCount);

    // Pre-allocated ring buffer for live phase-space oscilloscope (zero allocations in tick)
    const OSC_SAMPLES = 48;
    const energyHistory = new Float32Array(OSC_SAMPLES);
    const curvHistory = new Float32Array(OSC_SAMPLES);
    let oscHead = 0;

    let localMouseNDCX = 0;
    let localMouseNDCY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      localMouseNDCX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      localMouseNDCY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };

    const onPointerDownCanvas = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      _ndc.set(ndcX, ndcY, 0.5).unproject(camera);
      _rayDir.copy(_ndc).sub(camera.position).normalize();
      const dist = camera.position.length() * 0.92;
      _vecA.copy(camera.position).addScaledVector(_rayDir, dist);

      shockwave.active = true;
      shockwave.x = _vecA.x;
      shockwave.y = _vecA.y;
      shockwave.z = _vecA.z;
      shockwave.radius = 0.15;
      broadcastShockwaveProxy.current?.(_vecA.x, _vecA.y, _vecA.z);
    };

    const onWheel = (e: WheelEvent) => {
      const st = useSimStore.getState();
      if (st.cameraMode === 'auto') {
        e.preventDefault();
        const nextZoom = Math.min(
          20.0,
          Math.max(2.0, st.cameraZoom + e.deltaY * 0.004)
        );
        st.setCameraZoom(Number(nextZoom.toFixed(2)));
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove, {
      passive: true,
    });
    renderer.domElement.addEventListener('pointerdown', onPointerDownCanvas, {
      passive: true,
    });
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    let viewWidth = width;
    let viewHeight = height;
    let hasRenderedOnce = false;
    let disposed = false;

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      viewWidth = w;
      viewHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(w, h);
      }
      if (reflector) {
        reflector
          .getRenderTarget()
          .setSize(Math.max(256, Math.round(w * 0.5)), Math.max(256, Math.round(h * 0.5)));
      }
      if (hasRenderedOnce && !disposed) {
        if (composer) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let lastTickMs = performance.now();
    let fpsFrames = 0;
    let fpsLastReport = performance.now();
    const forcePoints: ForcePoint[] = [];

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const drawOscilloscope = (accentCss: string) => {
      const osc = oscCanvasRef.current;
      if (!osc) return;
      const ctx = osc.getContext('2d');
      if (!ctx) return;
      const w = osc.width;
      const h = osc.height;
      ctx.clearRect(0, 0, w, h);

      let maxE = 0.5;
      let maxK = 0.04;
      for (let i = 0; i < OSC_SAMPLES; i++) {
        if (energyHistory[i] > maxE) maxE = energyHistory[i];
        if (curvHistory[i] > maxK) maxK = curvHistory[i];
      }

      // Baseline grid
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();

      // Secondary trace: Mean Curvature κ
      ctx.strokeStyle = 'rgba(136,150,170,0.68)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < OSC_SAMPLES; i++) {
        const idx = (oscHead + i) % OSC_SAMPLES;
        const x = (i / (OSC_SAMPLES - 1)) * w;
        const normK = Math.min(1, curvHistory[idx] / (maxK * 1.15));
        const y = h - 3 - normK * (h - 6);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary trace: Kinetic Energy E
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < OSC_SAMPLES; i++) {
        const idx = (oscHead + i) % OSC_SAMPLES;
        const x = (i / (OSC_SAMPLES - 1)) * w;
        const normE = Math.min(1, energyHistory[idx] / (maxE * 1.15));
        const y = h - 3 - normE * (h - 6);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;

      const st = useSimStore.getState();

      let rigResetHappened = false;
      if (st.rigType !== lastRigType || st.resetNonce !== lastResetNonce) {
        const isManualReset = st.resetNonce !== lastResetNonce;
        lastRigType = st.rigType;
        lastResetNonce = st.resetNonce;
        rigResetHappened = true;
        if (isManualReset && !isMinimalRef.current) {
          simTime = 0;
          st.setSharedEpochMs(Date.now());
        }
        const resetCount = computeRigSegments(
          st.rigType,
          simTime,
          segmentPool,
          st.danceStyle,
          st.danceBpm
        );
        resetVerletBuffers(verletBuf, segmentPool, resetCount);
        resetSilkRibbonBuffers(ribbonBuf);
      }

      if (st.remoteShockwave && st.remoteShockwave.nonce !== lastShockNonce) {
        lastShockNonce = st.remoteShockwave.nonce;
        shockwave.active = true;
        shockwave.x = st.remoteShockwave.x;
        shockwave.y = st.remoteShockwave.y;
        shockwave.z = st.remoteShockwave.z;
        shockwave.radius = 0.15;
      }

      // Advance shared simulation clock & audio reactivity telemetry BEFORE camera & rig evaluation
      if (st.isPlaying) {
        const targetClock =
          Math.max(0, (Date.now() - st.sharedEpochMs) / 1000) * st.simSpeed;
        if (Math.abs(simTime - targetClock) > 0.14) {
          simTime = targetClock;
        } else {
          simTime += rawDt * st.simSpeed;
        }
      }
      stepShockwave(shockwave, rawDt);

      const audioTel = studioAudioEngine.stepTelemetry(rawDt, simTime);
      const bpmBeatPulse = computeBeatPulse(simTime, st.danceBpm);
      const activeAudioPulse = audioTel.isActive
        ? Math.max(bpmBeatPulse * 0.55, audioTel.beatPulse)
        : bpmBeatPulse;
      const audioEnergy = audioTel.isActive ? audioTel.energy : 0;

      const segCount = computeRigSegments(
        st.rigType,
        simTime,
        segmentPool,
        st.danceStyle,
        st.danceBpm
      );
      extractRigCoreCenter(segmentPool, segCount, rigCorePos);

      // Sync filmic tone mapping (ACES / AgX), shadows & PhD color palette uniforms
      const desiredTone =
        st.toneCurve === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
      if (renderer.toneMapping !== desiredTone) {
        renderer.toneMapping = desiredTone;
      }
      renderer.toneMappingExposure = st.exposure;
      renderer.shadowMap.enabled = !isSoftwareGl && st.showShadows;
      shadowCatcher.visible = !isSoftwareGl && st.showInterferometer && st.showShadows;

      const palette = COLOR_PALETTES[st.colorGrade];
      _baseColor.setHex(palette.baseHex);
      _midColor.setHex(palette.midHex);
      _accentColor.setHex(palette.accentHex);
      _rimColor.setHex(palette.rimHex);
      _specColor.setHex(palette.specHex);

      fiberUniforms.uTime.value = simTime;
      fiberUniforms.uPulse.value =
        st.pulseIntensity * (0.78 + 0.45 * activeAudioPulse + audioEnergy * 0.35);
      fiberUniforms.uIridescence.value = st.iridescence;
      fiberUniforms.uRimColor.value.copy(_rimColor);
      fiberUniforms.uSpecColor.value.copy(_specColor);
      fiberUniforms.uAccentColor.value.copy(_accentColor);

      particleMat.uniforms.uColor.value.copy(_accentColor);
      particleMat.uniforms.uTime.value = simTime;

      projectorArray.group.visible = st.showInterferometer && st.showGodRays;
      if (projectorArray.group.visible) {
        const rayPulse =
          st.godRayIntensity *
          (0.32 + activeAudioPulse * 0.24 + audioEnergy * 0.28 + (shockwave.active ? 0.16 : 0));
        projectorArray.material.uniforms.uTime.value = simTime;
        projectorArray.material.uniforms.uIntensity.value = rayPulse;
        projectorArray.material.uniforms.uAccentColor.value.copy(_accentColor);
        projectorArray.material.uniforms.uRimColor.value.copy(_rimColor);
        projectorArray.rimMaterial.uniforms.uTime.value = simTime * 1.15;
        projectorArray.rimMaterial.uniforms.uIntensity.value = rayPulse * 0.84;
        projectorArray.rimMaterial.uniforms.uAccentColor.value.copy(_accentColor);
        projectorArray.rimMaterial.uniforms.uRimColor.value.copy(_specColor);
        for (let i = 0; i < projectorArray.sideShafts.length; i++) {
          const sMesh = projectorArray.sideShafts[i];
          const a = i * 2.094 + simTime * 0.14;
          sMesh.position.set(Math.cos(a) * 1.42, 1.48, Math.sin(a) * 1.42);
          sMesh.rotation.z = Math.cos(a) * 0.36;
          sMesh.rotation.x = -Math.sin(a) * 0.36;
        }
      }

      plasmaSphere.material.uniforms.uTime.value = simTime;
      plasmaSphere.material.uniforms.uAccentColor.value.copy(_accentColor);

      bounceLight.color.copy(_accentColor);
      bounceLight.intensity =
        1.75 +
        st.pulseIntensity * (0.45 + 0.85 * activeAudioPulse + audioEnergy * 0.65) +
        (shockwave.active ? 2.4 : 0.0);

      if (reflector) {
        reflector.visible = st.showInterferometer && st.showReflector;
        const refMix = Math.max(0.03, Math.min(0.68, st.floorReflectivity * 0.55));
        const rMat = reflector.material as THREE.ShaderMaterial;
        if (rMat.uniforms?.color?.value) {
          (rMat.uniforms.color.value as THREE.Color).setRGB(
            refMix * 0.86,
            refMix * 0.92,
            refMix * 1.06
          );
        }
      }
      if (fallbackMirrorMesh && fallbackMirrorMat) {
        fallbackMirrorMesh.visible = st.showInterferometer && st.showReflector;
        fallbackMirrorMat.uniforms.uAccentColor.value.copy(_accentColor);
        fallbackMirrorMat.uniforms.uReflectivity.value = st.floorReflectivity;
        fallbackMirrorMat.uniforms.uBeatPulse.value = activeAudioPulse;
      }

      interferometerMat.uniforms.uTime.value = simTime;
      interferometerMat.uniforms.uAccentColor.value.copy(_accentColor);
      interferometerMat.uniforms.uBeatPulse.value = activeAudioPulse;
      interferometerMat.uniforms.uShockPos.value.set(
        shockwave.x,
        shockwave.y,
        shockwave.z
      );
      interferometerMat.uniforms.uShockRadius.value = shockwave.radius;
      interferometerMat.uniforms.uShockActive.value = shockwave.active ? 1.0 : 0.0;

      for (const tip of stageRig.pylonTips) {
        const tm = tip.material as THREE.MeshStandardMaterial;
        tm.color.copy(_accentColor);
        tm.emissive.copy(_accentColor);
      }

      // Report actual WebGL canvas rect and compute multi-portal camera projection
      const rect = renderer.domElement.getBoundingClientRect();
      const selfVpX = window.screenX + rect.left;
      const selfVpY = window.screenY + rect.top;
      reportViewportRectProxy.current?.(selfVpX, selfVpY, viewWidth, viewHeight);

      const windowMap = windowsMapRefProxy.current.current;
      const portalsList: {
        id: string;
        vpX: number;
        vpY: number;
        vpW: number;
        vpH: number;
      }[] = [];
      let primaryPortal: WindowPortalState | null = null;
      for (const w of windowMap.values()) {
        if (!w.isMinimal && !primaryPortal) primaryPortal = w;
        portalsList.push({
          id: w.id,
          vpX: w.vpX,
          vpY: w.vpY,
          vpW: w.vpW,
          vpH: w.vpH,
        });
      }

      let proj = computePortalCameraProjection(
        {
          id: selfIdRef.current,
          vpX: selfVpX,
          vpY: selfVpY,
          vpW: viewWidth,
          vpH: viewHeight,
        },
        portalsList,
        st.isEntangled,
        forceAngleModeRef.current
      );

      // Floating virtual portal in STITCH mode acts as a sliding 1:1 lens over the primary canvas
      if (
        st.isEntangled &&
        selfIdRef.current.startsWith('vportal-') &&
        !forceAngleModeRef.current &&
        primaryPortal
      ) {
        proj = {
          useViewOffset: true,
          fullW: primaryPortal.vpW,
          fullH: primaryPortal.vpH,
          offsetX: selfVpX - primaryPortal.vpX,
          offsetY: selfVpY - primaryPortal.vpY,
          aspect: primaryPortal.vpW / Math.max(1, primaryPortal.vpH),
          azimuthOffset: 0,
        };
      }

      // 1. Update Multi-Shot Director Camera OR Choreo OR OrbitControls
      if (st.cameraMode === 'manual') {
        controls.enabled = true;
        controls.update();
        if (Math.abs(camera.fov - 45) > 0.05) {
          camera.fov = 45;
        }
      } else if (st.directorEnabled) {
        controls.enabled = false;
        stepDirectorCamera(directorState, {
          time: simTime,
          dt: rawDt,
          simSpeed: st.simSpeed,
          isPlaying: st.isPlaying,
          bpm: st.danceBpm,
          barsPerCut: st.directorBarsPerCut,
          lockedShotId: st.directorLockedShot,
          baseRadius: st.cameraZoom,
          motionPreset: st.motionPreset,
          mouseNDCX: localMouseNDCX,
          mouseNDCY: localMouseNDCY,
          beatPulse: activeAudioPulse,
          audioEnergy,
          coreX: rigCorePos.x,
          coreY: rigCorePos.y,
          coreZ: rigCorePos.z,
        });
        const az = proj.azimuthOffset + azimuthOffsetRef.current;
        if (Math.abs(az) > 0.001) {
          const cosA = Math.cos(az);
          const sinA = Math.sin(az);
          const rx = directorState.camX * cosA - directorState.camZ * sinA;
          const rz = directorState.camX * sinA + directorState.camZ * cosA;
          camera.position.set(rx, directorState.camY, rz);
        } else {
          camera.position.set(directorState.camX, directorState.camY, directorState.camZ);
        }
        camera.lookAt(directorState.targetX, directorState.targetY, directorState.targetZ);
        camera.rotateZ(directorState.roll);
        if (Math.abs(camera.fov - directorState.fov) > 0.05) {
          camera.fov = directorState.fov;
        }
      } else {
        controls.enabled = false;
        stepCameraChoreography(
          choreoState,
          st.motionPreset,
          simTime,
          rawDt,
          st.simSpeed,
          st.isPlaying,
          st.cameraZoom,
          localMouseNDCX,
          localMouseNDCY
        );
        const az = proj.azimuthOffset + azimuthOffsetRef.current;
        if (Math.abs(az) > 0.001) {
          const cosA = Math.cos(az);
          const sinA = Math.sin(az);
          const rx = choreoState.camX * cosA - choreoState.camZ * sinA;
          const rz = choreoState.camX * sinA + choreoState.camZ * cosA;
          camera.position.set(rx, choreoState.camY, rz);
        } else {
          camera.position.set(choreoState.camX, choreoState.camY, choreoState.camZ);
        }
        camera.lookAt(0, choreoState.lookY, 0);
        camera.rotateZ(choreoState.roll);
        if (Math.abs(camera.fov - choreoState.fov) > 0.05) {
          camera.fov = choreoState.fov;
        }
      }

      camera.aspect = proj.aspect;
      if (proj.useViewOffset) {
        camera.setViewOffset(
          proj.fullW,
          proj.fullH,
          proj.offsetX,
          proj.offsetY,
          viewWidth,
          viewHeight
        );
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // 2. Project BroadcastChannel cursors & windows into 3D force points
      forcePoints.length = 0;
      let boundVertCount = 0;
      let trailVertCount = 0;

      const projectScreenToWorld = (
        sx: number,
        sy: number,
        targetVec: THREE.Vector3
      ) => {
        const localX = sx - (window.screenX + rect.left);
        const localY = sy - (window.screenY + rect.top);
        _ndc.set(
          (localX / Math.max(1, viewWidth)) * 2 - 1,
          -((localY / Math.max(1, viewHeight)) * 2 - 1),
          0.5
        );
        _ndc.unproject(camera);
        _rayDir.copy(_ndc).sub(camera.position).normalize();
        const dist = camera.position.length();
        targetVec.copy(camera.position).addScaledVector(_rayDir, dist * 0.92);
      };

      for (const win of windowMap.values()) {
        if (!st.isEntangled && win.id !== selfIdRef.current) continue;

        projectScreenToWorld(win.mouseX, win.mouseY, _vecA);
        forcePoints.push({
          x: _vecA.x,
          y: _vecA.y,
          z: _vecA.z,
          strength: win.isMouseDown ? -0.075 : 0.018,
          radius: win.isMouseDown ? 3.6 : 2.3,
        });

        if (st.showForceTrails && trailVertCount + 2 <= maxTrailVerts) {
          const tIdx = trailVertCount * 3;
          trailPositions[tIdx] = _vecA.x;
          trailPositions[tIdx + 1] = _vecA.y;
          trailPositions[tIdx + 2] = _vecA.z;
          trailPositions[tIdx + 3] = 0;
          trailPositions[tIdx + 4] = 0.05;
          trailPositions[tIdx + 5] = 0;
          trailVertCount += 2;
        }

        if (win.id !== selfIdRef.current) {
          projectScreenToWorld(win.centerX, win.centerY, _vecB);
          forcePoints.push({
            x: _vecB.x,
            y: _vecB.y,
            z: _vecB.z,
            strength: 0.025,
            radius: 4.0,
          });

          if (st.showWindowBounds && boundVertCount + 8 <= maxBoundVerts) {
            const corners: [number, number][] = [
              [win.screenX, win.screenY],
              [win.screenX + win.width, win.screenY],
              [win.screenX + win.width, win.screenY + win.height],
              [win.screenX, win.screenY + win.height],
            ];
            for (let c = 0; c < 4; c++) {
              const cA = corners[c];
              const cB = corners[(c + 1) % 4];
              projectScreenToWorld(cA[0], cA[1], _vecA);
              projectScreenToWorld(cB[0], cB[1], _vecB);
              const bIdx = boundVertCount * 3;
              boundPositions[bIdx] = _vecA.x;
              boundPositions[bIdx + 1] = _vecA.y;
              boundPositions[bIdx + 2] = _vecA.z;
              boundPositions[bIdx + 3] = _vecB.x;
              boundPositions[bIdx + 4] = _vecB.y;
              boundPositions[bIdx + 5] = _vecB.z;
              boundVertCount += 2;
            }
          }
        }
      }

      // 3. Apply shockwave & stage rig transforms (clock & rig segments already stepped above)
      if (shockwave.active) {
        plasmaSphere.mesh.visible = true;
        plasmaSphere.mesh.position.set(shockwave.x, shockwave.y, shockwave.z);
        plasmaSphere.mesh.scale.setScalar(Math.max(0.08, shockwave.radius * 0.72));
        plasmaSphere.material.uniforms.uOpacity.value =
          (1 - shockwave.radius / shockwave.maxRadius) * 0.95;
      } else {
        plasmaSphere.mesh.visible = false;
      }

      floorMesh.visible = st.showInterferometer;
      stageRig.group.visible = st.showInterferometer;
      if (st.showInterferometer) {
        stageRig.outerArcLeft.rotation.y = simTime * 0.22;
        stageRig.outerArcRight.rotation.y = Math.PI + simTime * 0.22;
        stageRig.innerRing.rotation.y = -simTime * 0.14;
      }

      gyroscope.group.visible = st.showGyroscope;
      if (st.showGyroscope) {
        updateGyroscopeCage(
          gyroscope,
          simTime,
          _accentColor,
          st.pulseIntensity * (1 + activeAudioPulse * 0.35)
        );
      }

      // Update 3D GPU-instanced Curl Flow Shards
      curlShards.mesh.visible = st.showFieldLines;
      if (st.showFieldLines) {
        updateCurlShardField(
          curlShards,
          st.curlFrequency,
          simTime,
          rawDt * st.simSpeed,
          st.isPlaying,
          noise3D,
          _accentColor
        );
      }

      // Ambient particle curl drift
      particlePoints.visible = st.showParticles;
      if (st.showParticles && st.isPlaying) {
        const pAttr = particleGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const i3 = i * 3;
          let px = particlePositions[i3];
          let py = particlePositions[i3 + 1];
          let pz = particlePositions[i3 + 2];
          px += noise3D(px * 0.7, py * 0.7 + simTime * 0.2, pz * 0.7) * rawDt * 0.35;
          py += rawDt * 0.18;
          pz += noise3D(px * 0.7 + 11.2, py * 0.7, pz * 0.7 - 5.4) * rawDt * 0.35;
          if (py > 2.2) py = -1.6;
          particlePositions[i3] = px;
          particlePositions[i3 + 1] = py;
          particlePositions[i3 + 2] = pz;
        }
        pAttr.needsUpdate = true;
      }

      // Update Silk Motion Ribbons anchored to dancer extremities
      if (rigResetHappened) {
        resetSilkRibbonBuffers(ribbonBuf);
      }
      silkMeshObj.mesh.visible = st.showRibbons;
      if (st.showRibbons) {
        extractRibbonAnchors(st.rigType, segmentPool, segCount, ribbonAnchors);
        stepSilkRibbons(
          ribbonBuf,
          ribbonAnchors,
          st.ribbonLength,
          camera.position.x,
          camera.position.y,
          camera.position.z,
          activeAudioPulse * 0.55 + audioEnergy * 0.45,
          st.isPlaying
        );
        const rPos = silkMeshObj.geometry.attributes.position as THREE.BufferAttribute;
        const rAlpha = silkMeshObj.geometry.attributes.aAlpha as THREE.BufferAttribute;
        (rPos.array as Float32Array).set(ribbonBuf.vertices);
        (rAlpha.array as Float32Array).set(ribbonBuf.alphas);
        rPos.needsUpdate = true;
        rAlpha.needsUpdate = true;
        silkMeshObj.material.uniforms.uTime.value = simTime;
        silkMeshObj.material.uniforms.uOpacity.value = st.ribbonOpacity;
        silkMeshObj.material.uniforms.uAccentColor.value.copy(_accentColor);
        silkMeshObj.material.uniforms.uRimColor.value.copy(_specColor);
      }

      exoskeleton.group.visible = st.showExoskeleton;
      if (st.showExoskeleton) {
        updateExoskeletonRig(
          exoskeleton,
          segmentPool,
          segCount,
          _accentColor,
          st.pulseIntensity * (1 + activeAudioPulse * 0.35),
          simTime
        );
      }

      skeletonLines.visible = st.showSkeleton;
      if (st.showSkeleton) {
        const sCount = Math.min(segCount, Math.floor(maxSkeletonVerts / 2));
        for (let i = 0; i < sCount; i++) {
          const seg = segmentPool[i];
          const off = i * 6;
          skeletonPositions[off] = seg.ax;
          skeletonPositions[off + 1] = seg.ay;
          skeletonPositions[off + 2] = seg.az;
          skeletonPositions[off + 3] = seg.bx;
          skeletonPositions[off + 4] = seg.by;
          skeletonPositions[off + 5] = seg.bz;
        }
        skeletonGeo.setDrawRange(0, sCount * 2);
        (skeletonGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      boundLines.visible = st.showWindowBounds && boundVertCount > 0;
      if (boundLines.visible) {
        boundGeo.setDrawRange(0, boundVertCount);
        (boundGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      trailLines.visible = st.showForceTrails && trailVertCount > 0;
      if (trailLines.visible) {
        trailGeo.setDrawRange(0, trailVertCount);
        (trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      // 4. Step XPBD + Curl-Noise Verlet physics
      const rawActive = Math.min(MAX_STRINGS, Math.max(100, st.stringCount));
      const activeStrings =
        isMinimalRef.current && isSoftwareGl ? Math.min(rawActive, 900) : rawActive;
      const vortexStrength = st.motionPreset === 'vortex' ? 0.024 : 0;

      if (st.isPlaying) {
        stepVerletSimulation(
          verletBuf,
          segmentPool,
          segCount,
          {
            activeStrings,
            gravity: st.gravity,
            drag: st.drag,
            turbulence: st.turbulence,
            noiseScale: st.noiseScale,
            curlFrequency: st.curlFrequency,
            bendingStiffness: st.bendingStiffness,
            time: simTime,
            dtScale: Math.min(2.0, rawDt * 60 * st.simSpeed),
            vortexStrength,
            shockwave,
          },
          forcePoints,
          noise3D
        );
      }

      // Record phase-space waveform history
      energyHistory[oscHead] = verletBuf.telemetry.kineticEnergy;
      curvHistory[oscHead] = verletBuf.telemetry.meanCurvature;
      oscHead = (oscHead + 1) % OSC_SAMPLES;

      // 5. Write orient/scale matrices, custom shader `aSegMeta`, & colors
      const posArr = verletBuf.pos;
      const speedArr = verletBuf.stringSpeed;
      const curvArr = verletBuf.segCurvature;
      const thick = st.stringThickness;
      const pulseAmt = st.pulseIntensity;
      let instIdx = 0;

      for (let s = 0; s < activeStrings; s++) {
        const baseOffset = s * POINTS_PER_STRING * 3;
        const curvBase = s * SEGMENTS_PER_STRING;
        const speedNorm = Math.min(1.0, speedArr[s] * 18.0);
        const strandPhase = ((s * 0.6180339) % 1.0);
        const isAccentStrand = s % 5 === 0;

        for (let p = 0; p < SEGMENTS_PER_STRING; p++) {
          const iA = baseOffset + p * 3;
          const iB = iA + 3;

          _vecA.set(posArr[iA], posArr[iA + 1], posArr[iA + 2]);
          _vecB.set(posArr[iB], posArr[iB + 1], posArr[iB + 2]);

          _dir.subVectors(_vecB, _vecA);
          const segLen = _dir.length() || 0.0001;
          _dir.divideScalar(segLen);

          _mid.addVectors(_vecA, _vecB).multiplyScalar(0.5);
          _quat.setFromUnitVectors(_up, _dir);

          const t = p / (SEGMENTS_PER_STRING - 1);
          const taper = (1 - t * 0.65) * thick;
          _scale.set(taper, segLen, taper);

          _mat4.compose(_mid, _quat, _scale);
          instancedMesh.setMatrixAt(instIdx, _mat4);

          const localCurv = curvArr[curvBase + p];
          const metaOff = instIdx * 4;
          segMetaData[metaOff] = t;
          segMetaData[metaOff + 1] = speedNorm;
          segMetaData[metaOff + 2] = localCurv;
          segMetaData[metaOff + 3] = strandPhase;

          const energy = Math.min(
            1.0,
            t * (isAccentStrand ? 0.42 : 0.12) +
              speedNorm * 0.55 +
              localCurv * 0.35 * pulseAmt
          );

          _color.copy(_baseColor).lerp(_midColor, t * 0.88);
          _color.lerp(_accentColor, energy * (t * 0.85 + 0.15));

          instancedMesh.setColorAt(instIdx, _color);
          instIdx++;
        }
      }

      instancedMesh.count = instIdx;
      instancedMesh.instanceMatrix.needsUpdate = true;
      segMetaAttr.needsUpdate = true;
      if (instancedMesh.instanceColor) {
        instancedMesh.instanceColor.needsUpdate = true;
      }

      // 6. Update Post-Processing uniforms, Auto-Focus Bokeh & render
      if (composer && bloomPass && bokehPass && opticsPass) {
        bloomPass.threshold = st.bloomThreshold;
        bloomPass.strength = st.bloomStrength + activeAudioPulse * 0.14;
        const bokehUniforms = bokehPass.uniforms as Record<string, { value: number }>;
        if (bokehUniforms.focus) {
          bokehUniforms.focus.value =
            st.autoFocusLock && st.cameraMode === 'auto' && st.directorEnabled
              ? directorState.focusDistance
              : st.focusDistance;
        }
        if (bokehUniforms.aperture) bokehUniforms.aperture.value = st.aperture;
        opticsPass.uniforms.uTime.value = simTime;
        opticsPass.uniforms.uVignette.value = st.vignetteStrength;
        opticsPass.uniforms.uAberration.value = st.chromaticAberration;
        opticsPass.uniforms.uAnamorphic.value = st.anamorphicStrength;
        opticsPass.uniforms.uGrain.value = st.filmGrain;
        opticsPass.uniforms.uBeatFlash.value = activeAudioPulse;
        opticsPass.uniforms.uAccentColor.value.copy(_accentColor);
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      hasRenderedOnce = true;

      // Direct-DOM Telemetry + Phase-Space Oscilloscope update (zero React re-renders)
      drawOscilloscope(`#${palette.accentHex.toString(16).padStart(6, '0')}`);
      if (energyRef.current) {
        energyRef.current.textContent = `E ${verletBuf.telemetry.kineticEnergy.toFixed(2)}`;
      }
      if (curvRef.current) {
        curvRef.current.textContent = `κ ${verletBuf.telemetry.meanCurvature.toFixed(3)}`;
      }

      fpsFrames++;
      if (now - fpsLastReport > 500 && fpsFrames > 0) {
        const fps = Math.max(1, Math.round((fpsFrames * 1000) / (now - fpsLastReport)));
        if (fpsRef.current) {
          fpsRef.current.textContent = `${fps} FPS`;
        }
        if (instanceCountRef.current) {
          instanceCountRef.current.textContent = `${instIdx.toLocaleString()} INST`;
        }
        fpsFrames = 0;
        fpsLastReport = now;
      } else if (instanceCountRef.current && fpsFrames === 1) {
        instanceCountRef.current.textContent = `${instIdx.toLocaleString()} INST`;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDownCanvas);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      cylinderGeo.dispose();
      fiberMaterial.dispose();
      silkMeshObj.dispose();
      reflector?.dispose();
      fallbackMirrorMat?.dispose();
      reflectorGeo?.dispose();
      shadowCatcherGeo.dispose();
      shadowCatcherMat.dispose();
      floorGeo.dispose();
      interferometerMat.dispose();
      stageRig.dispose();
      projectorArray.dispose();
      gyroscope.dispose();
      exoskeleton.dispose();
      curlShards.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      plasmaSphere.dispose();
      skeletonGeo.dispose();
      skeletonMat.dispose();
      boundGeo.dispose();
      boundMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      envTarget.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Drag handler for Geometry Note HUD overlay
  const noteDragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const handleNotePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    noteDragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: geometryNotePos.x,
      origY: geometryNotePos.y,
    };
  };

  const handleNotePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!noteDragRef.current.dragging) return;
    const dx = e.clientX - noteDragRef.current.startX;
    const dy = e.clientY - noteDragRef.current.startY;
    setGeometryNotePos({
      x: Math.max(8, noteDragRef.current.origX + dx),
      y: Math.max(8, noteDragRef.current.origY + dy),
    });
  };

  const handleNotePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    noteDragRef.current.dragging = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const peerWindowCount = Math.max(0, windows.length - 1);

  const handleDropAudio = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    const isAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(file.name);
    if (!isAudio) {
      setDropError('Unsupported file format — drop .mp3, .wav, .ogg, or .flac audio.');
      return;
    }
    try {
      setDropError(null);
      const st = useSimStore.getState();
      const name = await studioAudioEngine.loadFile(file);
      studioAudioEngine.setPlaying(st.isPlaying);
      st.setAudioTrackName(name);
      st.setAudioMode('upload');
    } catch {
      setDropError('Could not decode audio track — try another audio file.');
    }
  };

  return (
    <div
      className="relative w-full h-full bg-[#040507] overflow-hidden select-none"
      data-testid="viewport-container"
      data-state={isPlaying ? 'playing' : 'paused'}
      data-rig={rigType}
      data-dance={danceStyle}
      data-motion={motionPreset}
      data-camera-mode={cameraMode}
      data-director={directorEnabled ? 'on' : 'off'}
      data-tone-curve={toneCurve}
      data-audio-mode={audioMode}
      data-cinema-matte={cinemaMatte ? 'on' : 'off'}
      data-entangled={isEntangled ? 'true' : 'false'}
      data-minimal={isMinimal ? 'true' : 'false'}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropAudio}
    >
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        data-testid="webgl-mount"
      />

      {/* Optional 2.39:1 Cinema Aspect Matte Bars */}
      {cinemaMatte && !hideHud && (
        <>
          <div
            aria-hidden="true"
            data-testid="cinema-matte-top"
            className="pointer-events-none absolute top-0 left-0 right-0 h-[8.5%] bg-black z-10 border-b border-white/5 transition-all"
          />
          <div
            aria-hidden="true"
            data-testid="cinema-matte-bottom"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[8.5%] bg-black z-10 border-t border-white/5 transition-all"
          />
        </>
      )}

      {/* Inline Audio Recovery Notice */}
      {dropError && !hideHud && (
        <div
          role="status"
          className="absolute top-12 right-3 z-30 flex items-center gap-2 bg-[#1A1214]/95 border border-[#F43F5E]/50 px-3 py-1.5 text-[11px] font-mono text-[#FCA5A5]"
        >
          <span>{dropError}</span>
          <button
            type="button"
            onClick={() => setDropError(null)}
            aria-label="Dismiss audio error"
            className="text-[#F43F5E] hover:text-[#EDEDED]"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Top-Right Telemetry & Live Phase-Space Oscilloscope HUD */}
      {!hideHud && (
        <div className="pointer-events-none absolute top-3 right-3 z-20 flex items-center gap-3 bg-[#0A0A0A]/92 border border-[#222222] px-3 py-1.5 text-[11px] font-mono tabular-nums text-[#888888]">
          <span className="text-[#EDEDED] uppercase">
            {rigType}
          </span>
          <span aria-hidden="true" className="text-[#333333]">/</span>
          <span className="uppercase text-[#F5A623]">{danceStyle}</span>
          <span aria-hidden="true" className="text-[#333333]">/</span>
          <span ref={energyRef} className="text-[#EDEDED]">
            E 0.00
          </span>
          <span ref={curvRef} className="text-[#888888]">
            κ 0.000
          </span>
          <canvas
            ref={oscCanvasRef}
            width={88}
            height={22}
            aria-label="Kinetic Energy Phase Oscilloscope"
            className="border-l border-[#222222] pl-2"
          />
          <span aria-hidden="true" className="text-[#333333]">/</span>
          <span ref={instanceCountRef} className="text-[#EDEDED]">
            {(stringCount * 7).toLocaleString()} INST
          </span>
          <span aria-hidden="true" className="text-[#333333]">/</span>
          <span ref={fpsRef} className="text-[#F5A623]">
            60 FPS
          </span>
        </div>
      )}

      {/* Draggable / Collapsible / Closeable Amber Geometry Note HUD */}
      {isGeometryNoteVisible && !isMinimal && (
        <div
          className="absolute z-20 w-64 bg-[#111111]/95 border border-[#F5A623]/45 shadow-lg"
          style={{
            left: `${geometryNotePos.x}px`,
            top: `${geometryNotePos.y}px`,
          }}
          data-testid="geometry-note-hud"
        >
          <div
            onPointerDown={handleNotePointerDown}
            onPointerMove={handleNotePointerMove}
            onPointerUp={handleNotePointerUp}
            className="flex items-center justify-between px-2.5 py-1.5 bg-[#F5A623]/12 border-b border-[#F5A623]/30 cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-medium text-[#F5A623]">
              <GripHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <StickyNote className="w-3 h-3" aria-hidden="true" />
              <span>GEOMETRY NOTE</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsGeometryNoteCollapsed(!isGeometryNoteCollapsed)}
                aria-label={isGeometryNoteCollapsed ? 'Expand geometry note' : 'Collapse geometry note'}
                className="p-0.5 text-[#F5A623]/80 hover:text-[#F5A623] transition-colors"
              >
                {isGeometryNoteCollapsed ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsGeometryNoteVisible(false)}
                aria-label="Close geometry note"
                className="p-0.5 text-[#F5A623]/80 hover:text-[#F5A623] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {!isGeometryNoteCollapsed && (
            <div className="p-2.5">
              <textarea
                value={geometryNote}
                onChange={(e) => setGeometryNote(e.target.value)}
                aria-label="Geometry Note Viewport Text"
                rows={4}
                className="w-full bg-transparent text-xs leading-relaxed text-[#EDEDED] placeholder-[#555555] resize-none focus:outline-none font-sans"
              />
            </div>
          )}
        </div>
      )}

      {/* Single-Window Entanglement Prompt */}
      {!isMinimal && peerWindowCount === 0 && !dismissedPrompt && (
        <div
          className={`absolute ${
            cinemaMatte && !hideHud ? 'bottom-[10.5%]' : 'bottom-3'
          } left-3 z-20 flex items-center gap-2.5 bg-[#111111]/95 border border-[#222222] px-3 py-2 text-xs text-[#888888] transition-all`}
          data-testid="single-window-prompt"
        >
          <span>
            1 portal active. Click canvas for plasma shockwave or spawn a linked portal.
          </span>
          {onAddFloatingPortal && (
            <button
              type="button"
              onClick={onAddFloatingPortal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border border-[#F5A623]/50 text-[#F5A623] font-mono text-[11px] whitespace-nowrap transition-colors"
            >
              <span>Split Portal</span>
            </button>
          )}
          {onOpenNewViewport && (
            <button
              type="button"
              onClick={onOpenNewViewport}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#1A1A1A] hover:bg-[#242424] border border-[#333333] text-[#EDEDED] font-mono text-[11px] whitespace-nowrap transition-colors"
            >
              <ExternalLink className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
              <span>New Window</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissedPrompt(true)}
            aria-label="Dismiss viewport prompt"
            className="text-[#555555] hover:text-[#EDEDED] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Minimal Mode Portal Corner Label */}
      {isMinimal && !hideHud && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-[#111111]/95 border border-[#222222] px-2.5 py-1 text-[11px] font-mono text-[#EDEDED]">
          <span className="text-[#F5A623]">NØDE 2035</span>
          <span aria-hidden="true" className="text-[#444444]">·</span>
          <span className="text-[#888888]">
            {isEntangled ? 'PORTAL LINKED' : 'ISOLATED'}
          </span>
        </div>
      )}
    </div>
  );
};
