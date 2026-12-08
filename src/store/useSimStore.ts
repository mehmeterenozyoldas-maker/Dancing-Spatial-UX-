import { create } from 'zustand';
import type { DanceStyle, RigType } from '../sim/rigs';
import type { ColorGradePreset, MotionPreset } from '../sim/motionDesign';

export type CameraMode = 'auto' | 'manual';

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

  // Post-Processing & Spectral VFX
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

  // Instancing & Stage Display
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

  // Camera
  cameraMode: CameraMode;
  cameraZoom: number;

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

  setCameraMode: (mode: CameraMode) => void;
  setCameraZoom: (zoom: number) => void;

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

  // Calibrated HDR + Spectral Optics defaults
  exposure: 0.92,
  bloomThreshold: 0.78,
  bloomStrength: 0.68,
  focusDistance: 6.2,
  aperture: 0.00004,
  vignetteStrength: 0.44,
  chromaticAberration: 0.0024,
  anamorphicStrength: 0.52,
  filmGrain: 0.03,
  pulseIntensity: 0.78,
  iridescence: 0.62,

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

  cameraMode: 'auto',
  cameraZoom: 6.0,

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

  setCameraMode: (cameraMode) => set({ cameraMode }),
  setCameraZoom: (cameraZoom) =>
    set({ cameraZoom: Math.min(20.0, Math.max(2.0, cameraZoom)) }),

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
