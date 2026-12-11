import { useCallback, useEffect, useRef, useState } from 'react';
import { useSimStore, type ToneCurveMode } from '../store/useSimStore';
import type { DanceStyle, RigType } from '../sim/rigs';
import type { ColorGradePreset, MotionPreset } from '../sim/motionDesign';
import type { DirectorShotId } from '../sim/director';

export interface WindowPortalState {
  id: string;
  screenX: number;
  screenY: number;
  width: number;
  height: number;
  // Exact WebGL canvas screen rectangle for seamless multi-screen camera stitching
  vpX: number;
  vpY: number;
  vpW: number;
  vpH: number;
  centerX: number;
  centerY: number;
  mouseX: number;
  mouseY: number;
  isMouseDown: boolean;
  isMinimal: boolean;
  lastSeen: number;
}

export interface SyncedSimPayload {
  senderId: string;
  sharedEpochMs: number;
  isPlaying: boolean;
  simSpeed: number;
  rigType: RigType;
  danceStyle: DanceStyle;
  danceBpm: number;
  motionPreset: MotionPreset;
  colorGrade: ColorGradePreset;
  toneCurve: ToneCurveMode;
  autoFocusLock: boolean;
  cameraMode: 'auto' | 'manual';
  cameraZoom: number;
  directorEnabled: boolean;
  directorBarsPerCut: number;
  directorLockedShot: DirectorShotId | null;
  cinemaMatte: boolean;
  gravity: number;
  drag: number;
  turbulence: number;
  bendingStiffness: number;
  curlFrequency: number;
  pulseIntensity: number;
  iridescence: number;
  showExoskeleton: boolean;
  showGyroscope: boolean;
  showInterferometer: boolean;
  showReflector: boolean;
  floorReflectivity: number;
  showShadows: boolean;
  showGodRays: boolean;
  godRayIntensity: number;
  showRibbons: boolean;
  ribbonLength: number;
  ribbonOpacity: number;
  showFieldLines: boolean;
  showParticles: boolean;
  showSkeleton: boolean;
}

type EntanglementMessage =
  | { type: 'UPDATE_WINDOW'; payload: WindowPortalState }
  | { type: 'REMOVE_WINDOW'; payload: { id: string } }
  | { type: 'SET_ENTANGLED'; payload: { isEntangled: boolean; senderId: string } }
  | { type: 'SYNC_REQUEST'; payload: { senderId: string } }
  | { type: 'SYNC_RESPONSE'; payload: WindowPortalState }
  | { type: 'SYNC_SIM_STATE'; payload: SyncedSimPayload }
  | {
      type: 'TRIGGER_SHOCKWAVE';
      payload: { senderId: string; nonce: number; x: number; y: number; z: number };
    };

const STORAGE_FALLBACK_KEY = 'node2035_entangled_msg';

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `win-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `win-${Math.random().toString(36).slice(2, 10)}`;
}

function pickSyncedSimFields(senderId: string): SyncedSimPayload {
  const s = useSimStore.getState();
  return {
    senderId,
    sharedEpochMs: s.sharedEpochMs,
    isPlaying: s.isPlaying,
    simSpeed: s.simSpeed,
    rigType: s.rigType,
    danceStyle: s.danceStyle,
    danceBpm: s.danceBpm,
    motionPreset: s.motionPreset,
    colorGrade: s.colorGrade,
    toneCurve: s.toneCurve,
    autoFocusLock: s.autoFocusLock,
    cameraMode: s.cameraMode,
    cameraZoom: s.cameraZoom,
    directorEnabled: s.directorEnabled,
    directorBarsPerCut: s.directorBarsPerCut,
    directorLockedShot: s.directorLockedShot,
    cinemaMatte: s.cinemaMatte,
    gravity: s.gravity,
    drag: s.drag,
    turbulence: s.turbulence,
    bendingStiffness: s.bendingStiffness,
    curlFrequency: s.curlFrequency,
    pulseIntensity: s.pulseIntensity,
    iridescence: s.iridescence,
    showExoskeleton: s.showExoskeleton,
    showGyroscope: s.showGyroscope,
    showInterferometer: s.showInterferometer,
    showReflector: s.showReflector,
    floorReflectivity: s.floorReflectivity,
    showShadows: s.showShadows,
    showGodRays: s.showGodRays,
    godRayIntensity: s.godRayIntensity,
    showRibbons: s.showRibbons,
    ribbonLength: s.ribbonLength,
    ribbonOpacity: s.ribbonOpacity,
    showFieldLines: s.showFieldLines,
    showParticles: s.showParticles,
    showSkeleton: s.showSkeleton,
  };
}

export function useEntanglement(isMinimal = false) {
  const isEntangled = useSimStore((s) => s.isEntangled);
  const setIsEntangled = useSimStore((s) => s.setIsEntangled);

  const windowIdRef = useRef<string>(createTabId());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const windowsMapRef = useRef<Map<string, WindowPortalState>>(new Map());
  const localViewportRectRef = useRef({
    vpX: typeof window !== 'undefined' ? window.screenX : 0,
    vpY: typeof window !== 'undefined' ? window.screenY : 0,
    vpW: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vpH: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const localMouseRef = useRef({
    mouseX: typeof window !== 'undefined' ? window.screenX + window.innerWidth * 0.5 : 0,
    mouseY: typeof window !== 'undefined' ? window.screenY + window.innerHeight * 0.5 : 0,
    isMouseDown: false,
  });
  const applyingRemoteRef = useRef(false);

  const [windows, setWindows] = useState<WindowPortalState[]>([]);

  const emitMessage = useCallback((msg: EntanglementMessage) => {
    try {
      channelRef.current?.postMessage(msg);
    } catch {
      // Ignore closed channel errors
    }
    try {
      // Lightweight fallback for environments with BroadcastChannel quirks
      if (msg.type !== 'UPDATE_WINDOW' && typeof localStorage !== 'undefined') {
        localStorage.setItem(
          STORAGE_FALLBACK_KEY,
          JSON.stringify({ ts: Date.now(), msg })
        );
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, []);

  const reportViewportRect = useCallback(
    (vpX: number, vpY: number, vpW: number, vpH: number) => {
      localViewportRectRef.current = {
        vpX,
        vpY,
        vpW: Math.max(1, vpW),
        vpH: Math.max(1, vpH),
      };
    },
    []
  );

  const registerVirtualPortal = useCallback(
    (portal: WindowPortalState) => {
      const had = windowsMapRef.current.has(portal.id);
      windowsMapRef.current.set(portal.id, { ...portal, lastSeen: Date.now() });
      if (!had) {
        setWindows(Array.from(windowsMapRef.current.values()));
      }
    },
    []
  );

  const unregisterVirtualPortal = useCallback((portalId: string) => {
    if (windowsMapRef.current.delete(portalId)) {
      setWindows(Array.from(windowsMapRef.current.values()));
    }
  }, []);

  const broadcastShockwave = useCallback(
    (x: number, y: number, z: number) => {
      emitMessage({
        type: 'TRIGGER_SHOCKWAVE',
        payload: {
          senderId: windowIdRef.current,
          nonce: Date.now() + Math.random(),
          x,
          y,
          z,
        },
      });
    },
    [emitMessage]
  );

  // Broadcast SET_ENTANGLED when toggled locally
  const prevEntangledRef = useRef(isEntangled);
  useEffect(() => {
    if (prevEntangledRef.current !== isEntangled) {
      prevEntangledRef.current = isEntangled;
      emitMessage({
        type: 'SET_ENTANGLED',
        payload: { isEntangled, senderId: windowIdRef.current },
      });
    }
  }, [isEntangled, emitMessage]);

  // Sync key simulation parameters whenever primary/leader settings change locally
  useEffect(() => {
    const id = windowIdRef.current;
    let lastHash = '';
    const unsub = useSimStore.subscribe((state) => {
      if (applyingRemoteRef.current || !state.isEntangled) return;
      const snapshot = pickSyncedSimFields(id);
      const nextHash = JSON.stringify(snapshot);
      if (nextHash !== lastHash) {
        lastHash = nextHash;
        emitMessage({
          type: 'SYNC_SIM_STATE',
          payload: snapshot,
        });
      }
    });
    return unsub;
  }, [emitMessage]);

  useEffect(() => {
    const id = windowIdRef.current;
    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('entangled_windows')
        : null;
    channelRef.current = channel;

    const buildSelfState = (): WindowPortalState => {
      const sx = window.screenX;
      const sy = window.screenY;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const vr = localViewportRectRef.current;
      return {
        id,
        screenX: sx,
        screenY: sy,
        width: Math.round(vr.vpW || w),
        height: Math.round(vr.vpH || h),
        vpX: vr.vpX,
        vpY: vr.vpY,
        vpW: vr.vpW,
        vpH: vr.vpH,
        centerX: vr.vpX + vr.vpW * 0.5,
        centerY: vr.vpY + vr.vpH * 0.5,
        mouseX: localMouseRef.current.mouseX,
        mouseY: localMouseRef.current.mouseY,
        isMouseDown: localMouseRef.current.isMouseDown,
        isMinimal,
        lastSeen: Date.now(),
      };
    };

    const syncReactList = () => {
      setWindows(Array.from(windowsMapRef.current.values()));
    };

    const initialSelf = buildSelfState();
    windowsMapRef.current.set(id, initialSelf);
    syncReactList();

    const applyRemoteSimState = (payload: SyncedSimPayload) => {
      if (payload.senderId === id) return;
      applyingRemoteRef.current = true;
      try {
        useSimStore.setState({
          sharedEpochMs: payload.sharedEpochMs,
          isPlaying: payload.isPlaying,
          simSpeed: payload.simSpeed,
          rigType: payload.rigType,
          danceStyle: payload.danceStyle,
          danceBpm: payload.danceBpm,
          motionPreset: payload.motionPreset,
          colorGrade: payload.colorGrade,
          toneCurve: payload.toneCurve,
          autoFocusLock: payload.autoFocusLock,
          cameraMode: payload.cameraMode,
          cameraZoom: payload.cameraZoom,
          directorEnabled: payload.directorEnabled,
          directorBarsPerCut: payload.directorBarsPerCut,
          directorLockedShot: payload.directorLockedShot,
          cinemaMatte: payload.cinemaMatte,
          gravity: payload.gravity,
          drag: payload.drag,
          turbulence: payload.turbulence,
          bendingStiffness: payload.bendingStiffness,
          curlFrequency: payload.curlFrequency,
          pulseIntensity: payload.pulseIntensity,
          iridescence: payload.iridescence,
          showExoskeleton: payload.showExoskeleton,
          showGyroscope: payload.showGyroscope,
          showInterferometer: payload.showInterferometer,
          showReflector: payload.showReflector,
          floorReflectivity: payload.floorReflectivity,
          showShadows: payload.showShadows,
          showGodRays: payload.showGodRays,
          godRayIntensity: payload.godRayIntensity,
          showRibbons: payload.showRibbons,
          ribbonLength: payload.ribbonLength,
          ribbonOpacity: payload.ribbonOpacity,
          showFieldLines: payload.showFieldLines,
          showParticles: payload.showParticles,
          showSkeleton: payload.showSkeleton,
        });
      } finally {
        applyingRemoteRef.current = false;
      }
    };

    const handleEntanglementMessage = (msg: EntanglementMessage) => {
      if (!msg || !msg.type) return;

      if (msg.type === 'UPDATE_WINDOW' || msg.type === 'SYNC_RESPONSE') {
        const remote = msg.payload;
        if (remote.id === id) return;
        const hadWindow = windowsMapRef.current.has(remote.id);
        windowsMapRef.current.set(remote.id, { ...remote, lastSeen: Date.now() });
        if (!hadWindow) {
          syncReactList();
        }
      } else if (msg.type === 'REMOVE_WINDOW') {
        if (windowsMapRef.current.delete(msg.payload.id)) {
          syncReactList();
        }
      } else if (msg.type === 'SET_ENTANGLED') {
        if (msg.payload.senderId !== id) {
          prevEntangledRef.current = msg.payload.isEntangled;
          setIsEntangled(msg.payload.isEntangled);
        }
      } else if (msg.type === 'SYNC_REQUEST') {
        if (msg.payload.senderId !== id) {
          emitMessage({
            type: 'SYNC_RESPONSE',
            payload: buildSelfState(),
          });
          // Primary (non-minimal) studio window pushes authoritative clock & state to newly opened portal
          if (!isMinimal) {
            emitMessage({
              type: 'SYNC_SIM_STATE',
              payload: pickSyncedSimFields(id),
            });
          }
        }
      } else if (msg.type === 'SYNC_SIM_STATE') {
        applyRemoteSimState(msg.payload);
      } else if (msg.type === 'TRIGGER_SHOCKWAVE') {
        if (msg.payload.senderId !== id) {
          useSimStore.getState().setRemoteShockwave({
            nonce: msg.payload.nonce,
            x: msg.payload.x,
            y: msg.payload.y,
            z: msg.payload.z,
          });
        }
      }
    };

    const handleChannelMessage = (event: MessageEvent<EntanglementMessage>) => {
      handleEntanglementMessage(event.data);
    };

    const handleStorageFallback = (e: StorageEvent) => {
      if (e.key !== STORAGE_FALLBACK_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as { msg?: EntanglementMessage };
        if (parsed?.msg) {
          handleEntanglementMessage(parsed.msg);
        }
      } catch {
        // Ignore malformed fallback payload
      }
    };

    if (channel) {
      channel.addEventListener('message', handleChannelMessage);
      emitMessage({
        type: 'SYNC_REQUEST',
        payload: { senderId: id },
      });
      emitMessage({
        type: 'UPDATE_WINDOW',
        payload: initialSelf,
      });
    }
    window.addEventListener('storage', handleStorageFallback);

    const onPointerMove = (e: PointerEvent) => {
      localMouseRef.current.mouseX = window.screenX + e.clientX;
      localMouseRef.current.mouseY = window.screenY + e.clientY;
    };

    const onPointerDown = (e: PointerEvent) => {
      localMouseRef.current.mouseX = window.screenX + e.clientX;
      localMouseRef.current.mouseY = window.screenY + e.clientY;
      localMouseRef.current.isMouseDown = true;
    };

    const onPointerUp = () => {
      localMouseRef.current.isMouseDown = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    let lastBroadcast = buildSelfState();
    let lastHeartbeat = Date.now();
    let rafId = 0;

    const loop = () => {
      const now = Date.now();
      const curr = buildSelfState();
      windowsMapRef.current.set(id, curr);

      const changed =
        curr.vpX !== lastBroadcast.vpX ||
        curr.vpY !== lastBroadcast.vpY ||
        Math.abs(curr.vpW - lastBroadcast.vpW) > 1 ||
        Math.abs(curr.vpH - lastBroadcast.vpH) > 1 ||
        Math.abs(curr.mouseX - lastBroadcast.mouseX) > 1 ||
        Math.abs(curr.mouseY - lastBroadcast.mouseY) > 1 ||
        curr.isMouseDown !== lastBroadcast.isMouseDown;

      if (channel && (changed || now - lastHeartbeat > 900)) {
        lastBroadcast = curr;
        lastHeartbeat = now;
        channel.postMessage({
          type: 'UPDATE_WINDOW',
          payload: curr,
        } satisfies EntanglementMessage);
      }

      // Prune stale peer windows (> 3.5s without heartbeat)
      let pruned = false;
      for (const [winId, win] of windowsMapRef.current.entries()) {
        if (winId !== id && !winId.startsWith('vportal-') && now - win.lastSeen > 3500) {
          windowsMapRef.current.delete(winId);
          pruned = true;
        }
      }
      if (pruned) {
        syncReactList();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const handleUnload = () => {
      channel?.postMessage({
        type: 'REMOVE_WINDOW',
        payload: { id },
      } satisfies EntanglementMessage);
    };
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('storage', handleStorageFallback);
      window.removeEventListener('beforeunload', handleUnload);
      handleUnload();
      channel?.removeEventListener('message', handleChannelMessage);
      channel?.close();
      channelRef.current = null;
    };
  }, [isMinimal, setIsEntangled, emitMessage]);

  return {
    selfId: windowIdRef.current,
    windows,
    windowsMapRef,
    reportViewportRect,
    registerVirtualPortal,
    unregisterVirtualPortal,
    broadcastShockwave,
  };
}
