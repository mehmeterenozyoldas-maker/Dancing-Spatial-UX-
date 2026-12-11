import { create } from 'zustand';
import type { DanceStyle, RigType } from '../sim/rigs';
import type { ColorGradePreset, MotionPreset } from '../sim/motionDesign';
import type { DirectorShotId } from '../sim/director';
import type { AudioSourceMode } from '../audio/audioEngine';

export type CameraMode = 'auto' | 'manual';
export type ToneCurveMode = 'aces' | 'agx';

export interface FloatingPortalConfig {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  viewMode: 'stitch' | 'angle';
}

export interface SimState {
  // Transport & Playback
  isPlaying: boolean;
  simSpeed: number;
  resetNonce: number;

  // XPBD & Curl-Noise Physics
  gravity: number;
  drag: number;
  turbulence: number;
  bendingStiffness: number;
  curlFrequency: number;

  // Post-Processing, Filmic Grading & Spectral VFX
  toneCurve: ToneCurveMode;
  autoFocusLock: boolean;
  exposure: number;
  bloomThreshold: number;
  bloomStrength: number;
  focusDistance: number;
  aperture: number;
  vignetteStrength: number;
  chromaticAberration: number;
  anamorphicStrength: number;
  filmGrain: number;
  pulseIntensity: number;
  iridescence: number;

  // Procedural Rig, Dance & Motion Design
  rigType: RigType;
  danceStyle: DanceStyle;
  danceBpm: number;
  noiseScale: number;
  motionPreset: MotionPreset;
  colorGrade: ColorGradePreset;
  sharedEpochMs: number;

  // Instancing, Stage Reflections, Volumetric God-Rays & Silk Ribbons
  stringCount: number;
  stringThickness: number;
  showSkeleton: boolean;
  showExoskeleton: boolean;
  showGyroscope: boolean;
  showWindowBounds: boolean;
  showForceTrails: boolean;
  showParticles: boolean;
  showFieldLines: boolean;
  showInterferometer: boolean;
  showReflector: boolean;
  floorReflectivity: number;
  showShadows: boolean;
  showGodRays: boolean;
  godRayIntensity: number;
  showRibbons: boolean;
  ribbonLength: number;
  ribbonOpacity: number;

  // Director Camera Sequencer
  cameraMode: CameraMode;
  cameraZoom: number;
  directorEnabled: boolean;
  directorBarsPerCut: number;
  directorLockedShot: DirectorShotId | null;
  cinemaMatte: boolean;

  // Studio Web Audio & FFT Reactivity
  audioMode: AudioSourceMode;
  audioMuted: boolean;
  audioGain: number;
  audioTrackName: string | null;

  // Entanglement & Multi-Portal
  isEntangled: boolean;
  floatingPortals: FloatingPortalConfig[];
  remoteShockwave: { nonce: number; x: number; y: number; z: number } | null;

  // Geometry Notes
  geometryNote: string;
  geometryNotePos: { x: number; y: number };
  isGeometryNoteVisible: boolean;
  isGeometryNoteCollapsed: boolean;

  // Studio Shell UI
  selectedOutlinerId: string;
  isLeftSidebarOpen: boolean;
  isRightSidebarOpen: boolean;
  isNodeEditorOpen: boolean;
  isNodeEditorExpanded: boolean;
  isMetapromptOpen: boolean;

  // Actions
  setIsPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setSimSpeed: (speed: number) => void;
  triggerReset: () => void;

  setGravity: (v: number) => void;
  setDrag: (v: number) => void;
  setTurbulence: (v: number) => void;
  setBendingStiffness: (v: number) => void;
  setCurlFrequency: (v: number) => void;

  setToneCurve: (mode: ToneCurveMode) => void;
  setAutoFocusLock: (v: boolean) => void;
  setExposure: (v: number) => void;
  setBloomThreshold: (v: number) => void;
  setBloomStrength: (v: number) => void;
  setFocusDistance: (v: number) => void;
  setAperture: (v: number) => void;
  setVignetteStrength: (v: number) => void;
  setChromaticAberration: (v: number) => void;
  setAnamorphicStrength: (v: number) => void;
  setFilmGrain: (v: number) => void;
  setPulseIntensity: (v: number) => void;
  setIridescence: (v: number) => void;

  setRigType: (rigType: RigType) => void;
  setDanceStyle: (danceStyle: DanceStyle) => void;
  setDanceBpm: (bpm: number) => void;
  setNoiseScale: (v: number) => void;
  setMotionPreset: (preset: MotionPreset) => void;
  setColorGrade: (grade: ColorGradePreset) => void;
  setSharedEpochMs: (ms: number) => void;

  setStringCount: (v: number) => void;
  setStringThickness: (v: number) => void;
  setShowSkeleton: (v: boolean) => void;
  setShowExoskeleton: (v: boolean) => void;
  setShowGyroscope: (v: boolean) => void;
  setShowWindowBounds: (v: boolean) => void;
  setShowForceTrails: (v: boolean) => void;
  setShowParticles: (v: boolean) => void;
  setShowFieldLines: (v: boolean) => void;
  setShowInterferometer: (v: boolean) => void;
  setShowReflector: (v: boolean) => void;
  setFloorReflectivity: (v: number) => void;
  setShowShadows: (v: boolean) => void;
  setShowGodRays: (v: boolean) => void;
  setGodRayIntensity: (v: number) => void;
  setShowRibbons: (v: boolean) => void;
  setRibbonLength: (v: number) => void;
  setRibbonOpacity: (v: number) => void;

  setCameraMode: (mode: CameraMode) => void;
  setCameraZoom: (zoom: number) => void;
  setDirectorEnabled: (v: boolean) => void;
  setDirectorBarsPerCut: (bars: number) => void;
  setDirectorLockedShot: (shot: DirectorShotId | null) => void;
  setCinemaMatte: (v: boolean) => void;

  setAudioMode: (mode: AudioSourceMode) => void;
  setAudioMuted: (muted: boolean) => void;
  setAudioGain: (gain: number) => void;
  setAudioTrackName: (name: string | null) => void;

  setIsEntangled: (v: boolean) => void;
  toggleEntangled: () => void;
  addFloatingPortal: () => string;
  removeFloatingPortal: (id: string) => void;
  updateFloatingPortal: (id: string, patch: Partial<FloatingPortalConfig>) => void;
  setRemoteShockwave: (sw: { nonce: number; x: number; y: number; z: number }) => void;

  setGeometryNote: (note: string) => void;
  setGeometryNotePos: (pos: { x: number; y: number }) => void;
  setIsGeometryNoteVisible: (v: boolean) => void;
  setIsGeometryNoteCollapsed: (v: boolean) => void;

  setSelectedOutlinerId: (id: string) => void;
  setIsLeftSidebarOpen: (v: boolean) => void;
  setIsRightSidebarOpen: (v: boolean) => void;
  setIsNodeEditorOpen: (v: boolean) => void;
  setIsNodeEditorExpanded: (v: boolean) => void;
  setIsMetapromptOpen: (v: boolean) => void;
}

export const useSimStore = create<SimState>((set) => ({
  isPlaying: true,
  simSpeed: 1.0,
  resetNonce: 0,

  gravity: -0.007,
  drag: 0.945,
  turbulence: 0.016,
  bendingStiffness: 0.38,
  curlFrequency: 1.65,

  // Post-Processing, Filmic Grading & Spectral Optics defaults
  toneCurve: 'agx',
  autoFocusLock: true,
  exposure: 0.94,
  bloomThreshold: 0.76,
  bloomStrength: 0.68,
  focusDistance: 6.2,
  aperture: 0.000045,
  vignetteStrength: 0.44,
  chromaticAberration: 0.0024,
  anamorphicStrength: 0.56,
  filmGrain: 0.028,
  pulseIntensity: 0.82,
  iridescence: 0.66,

  rigType: 'humanoid',
  danceStyle: 'groove',
  danceBpm: 120,
  noiseScale: 2.0,
  motionPreset: 'kinetic',
  colorGrade: 'obsidian-amber',
  sharedEpochMs: typeof performance !== 'undefined' ? Date.now() : 0,

  stringCount: 3000,
  stringThickness: 1.0,
  showSkeleton: false,
  showExoskeleton: true,
  showGyroscope: true,
  showWindowBounds: true,
  showForceTrails: true,
  showParticles: true,
  showFieldLines: true,
  showInterferometer: true,
  showReflector: true,
  floorReflectivity: 0.48,
  showShadows: true,
  showGodRays: true,
  godRayIntensity: 0.72,
  showRibbons: true,
  ribbonLength: 32,
  ribbonOpacity: 0.86,

  cameraMode: 'auto',
  cameraZoom: 6.0,
  directorEnabled: true,
  directorBarsPerCut: 4,
  directorLockedShot: null,
  cinemaMatte: false,

  audioMode: 'off',
  audioMuted: false,
  audioGain: 0.72,
  audioTrackName: null,

  isEntangled: true,
  floatingPortals: [],
  remoteShockwave: null,

  geometryNote:
    'Solenoidal curl field + XPBD bending active. Click viewport to emit wave-equation shockwave across interferometer stage & fibers.',
  geometryNotePos: { x: 20, y: 20 },
  isGeometryNoteVisible: true,
  isGeometryNoteCollapsed: false,

  selectedOutlinerId: 'verlet-fibers',
  isLeftSidebarOpen: true,
  isRightSidebarOpen: true,
  isNodeEditorOpen: true,
  isNodeEditorExpanded: false,
  isMetapromptOpen: false,

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  togglePlaying: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setSimSpeed: (simSpeed) => set({ simSpeed }),
  triggerReset: () => set((s) => ({ resetNonce: s.resetNonce + 1 })),

  setGravity: (gravity) => set({ gravity }),
  setDrag: (drag) => set({ drag }),
  setTurbulence: (turbulence) => set({ turbulence }),
  setBendingStiffness: (bendingStiffness) => set({ bendingStiffness }),
  setCurlFrequency: (curlFrequency) => set({ curlFrequency }),

  setToneCurve: (toneCurve) => set({ toneCurve }),
  setAutoFocusLock: (autoFocusLock) => set({ autoFocusLock }),
  setExposure: (exposure) => set({ exposure }),
  setBloomThreshold: (bloomThreshold) => set({ bloomThreshold }),
  setBloomStrength: (bloomStrength) => set({ bloomStrength }),
  setFocusDistance: (focusDistance) => set({ focusDistance }),
  setAperture: (aperture) => set({ aperture }),
  setVignetteStrength: (vignetteStrength) => set({ vignetteStrength }),
  setChromaticAberration: (chromaticAberration) => set({ chromaticAberration }),
  setAnamorphicStrength: (anamorphicStrength) => set({ anamorphicStrength }),
  setFilmGrain: (filmGrain) => set({ filmGrain }),
  setPulseIntensity: (pulseIntensity) => set({ pulseIntensity }),
  setIridescence: (iridescence) => set({ iridescence }),

  setRigType: (rigType) => set({ rigType }),
  setDanceStyle: (danceStyle) => set({ danceStyle }),
  setDanceBpm: (danceBpm) => set({ danceBpm: Math.min(200, Math.max(40, danceBpm)) }),
  setNoiseScale: (noiseScale) => set({ noiseScale }),
  setMotionPreset: (motionPreset) => set({ motionPreset }),
  setColorGrade: (colorGrade) => set({ colorGrade }),
  setSharedEpochMs: (sharedEpochMs) => set({ sharedEpochMs }),

  setStringCount: (stringCount) => set({ stringCount }),
  setStringThickness: (stringThickness) => set({ stringThickness }),
  setShowSkeleton: (showSkeleton) => set({ showSkeleton }),
  setShowExoskeleton: (showExoskeleton) => set({ showExoskeleton }),
  setShowGyroscope: (showGyroscope) => set({ showGyroscope }),
  setShowWindowBounds: (showWindowBounds) => set({ showWindowBounds }),
  setShowForceTrails: (showForceTrails) => set({ showForceTrails }),
  setShowParticles: (showParticles) => set({ showParticles }),
  setShowFieldLines: (showFieldLines) => set({ showFieldLines }),
  setShowInterferometer: (showInterferometer) => set({ showInterferometer }),
  setShowReflector: (showReflector) => set({ showReflector }),
  setFloorReflectivity: (floorReflectivity) => set({ floorReflectivity }),
  setShowShadows: (showShadows) => set({ showShadows }),
  setShowGodRays: (showGodRays) => set({ showGodRays }),
  setGodRayIntensity: (godRayIntensity) => set({ godRayIntensity }),
  setShowRibbons: (showRibbons) => set({ showRibbons }),
  setRibbonLength: (ribbonLength) => set({ ribbonLength }),
  setRibbonOpacity: (ribbonOpacity) => set({ ribbonOpacity }),

  setCameraMode: (cameraMode) => set({ cameraMode }),
  setCameraZoom: (cameraZoom) =>
    set({ cameraZoom: Math.min(20.0, Math.max(2.0, cameraZoom)) }),
  setDirectorEnabled: (directorEnabled) => set({ directorEnabled }),
  setDirectorBarsPerCut: (directorBarsPerCut) => set({ directorBarsPerCut }),
  setDirectorLockedShot: (directorLockedShot) => set({ directorLockedShot }),
  setCinemaMatte: (cinemaMatte) => set({ cinemaMatte }),

  setAudioMode: (audioMode) => set({ audioMode }),
  setAudioMuted: (audioMuted) => set({ audioMuted }),
  setAudioGain: (audioGain) => set({ audioGain }),
  setAudioTrackName: (audioTrackName) => set({ audioTrackName }),

  setIsEntangled: (isEntangled) => set({ isEntangled }),
  toggleEntangled: () => set((s) => ({ isEntangled: !s.isEntangled })),
  addFloatingPortal: () => {
    const id = `vportal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    set((s) => {
      const idx = s.floatingPortals.length;
      const offset = (idx % 4) * 28;
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const rightPanelWidth = s.isRightSidebarOpen ? 268 : 48;
      const portalW = 340;
      const portalH = 340;
      return {
        floatingPortals: [
          ...s.floatingPortals,
          {
            id,
            x: Math.max(248, winW - rightPanelWidth - portalW - 16 - offset),
            y: 92 + offset,
            width: portalW,
            height: portalH,
            viewMode: 'angle',
          },
        ],
      };
    });
    return id;
  },
  removeFloatingPortal: (id) =>
    set((s) => ({
      floatingPortals: s.floatingPortals.filter((p) => p.id !== id),
    })),
  updateFloatingPortal: (id, patch) =>
    set((s) => ({
      floatingPortals: s.floatingPortals.map((p) =>
        p.id === id ? { ...p, ...patch } : p
      ),
    })),
  setRemoteShockwave: (remoteShockwave) => set({ remoteShockwave }),

  setGeometryNote: (geometryNote) => set({ geometryNote }),
  setGeometryNotePos: (geometryNotePos) => set({ geometryNotePos }),
  setIsGeometryNoteVisible: (isGeometryNoteVisible) =>
    set({ isGeometryNoteVisible }),
  setIsGeometryNoteCollapsed: (isGeometryNoteCollapsed) =>
    set({ isGeometryNoteCollapsed }),

  setSelectedOutlinerId: (selectedOutlinerId) => set({ selectedOutlinerId }),
  setIsLeftSidebarOpen: (isLeftSidebarOpen) => set({ isLeftSidebarOpen }),
  setIsRightSidebarOpen: (isRightSidebarOpen) => set({ isRightSidebarOpen }),
  setIsNodeEditorOpen: (isNodeEditorOpen) => set({ isNodeEditorOpen }),
  setIsNodeEditorExpanded: (isNodeEditorExpanded) =>
    set({ isNodeEditorExpanded }),
  setIsMetapromptOpen: (isMetapromptOpen) => set({ isMetapromptOpen }),
}));
