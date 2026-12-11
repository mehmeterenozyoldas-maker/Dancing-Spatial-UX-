import { useEffect, useMemo, useState } from 'react';
import { useEntanglement } from './hooks/useEntanglement';
import { useSimStore } from './store/useSimStore';
import { TopBar } from './components/TopBar';
import { SidebarLeft } from './components/SidebarLeft';
import { SidebarRight } from './components/SidebarRight';
import { StringCharacter } from './components/StringCharacter';
import { FloatingPortal } from './components/FloatingPortal';
import { DirectorTimeline } from './components/DirectorTimeline';
import { NodeEditor } from './components/NodeEditor';
import { MetapromptModal } from './components/MetapromptModal';
import { DIRECTOR_SHOT_SEQUENCE } from './sim/director';
import { studioAudioEngine } from './audio/audioEngine';

export default function App() {
  const { isMinimal, azimuthParam } = useMemo(() => {
    if (typeof window === 'undefined') return { isMinimal: false, azimuthParam: 0 };
    const params = new URLSearchParams(window.location.search);
    const azRaw = parseFloat(params.get('azimuth') || '0');
    return {
      isMinimal: params.get('mode') === 'minimal',
      azimuthParam: Number.isFinite(azRaw) ? azRaw : 0,
    };
  }, []);

  const {
    selfId,
    windows,
    windowsMapRef,
    reportViewportRect,
    registerVirtualPortal,
    unregisterVirtualPortal,
    broadcastShockwave,
  } = useEntanglement(isMinimal);

  const floatingPortals = useSimStore((s) => s.floatingPortals);
  const addFloatingPortal = useSimStore((s) => s.addFloatingPortal);
  const isPlaying = useSimStore((s) => s.isPlaying);
  const danceBpm = useSimStore((s) => s.danceBpm);
  const audioGain = useSimStore((s) => s.audioGain);
  const [popupNotice, setPopupNotice] = useState(false);

  useEffect(() => {
    if (isMinimal) return;
    studioAudioEngine.setPlaying(isPlaying);
  }, [isMinimal, isPlaying]);

  useEffect(() => {
    if (isMinimal) return;
    studioAudioEngine.setBpm(danceBpm);
  }, [isMinimal, danceBpm]);

  useEffect(() => {
    if (isMinimal) return;
    studioAudioEngine.setGain(audioGain);
  }, [isMinimal, audioGain]);

  useEffect(() => {
    if (isMinimal) return;
    return () => {
      studioAudioEngine.dispose();
    };
  }, [isMinimal]);

  // Studio keyboard shortcuts (Space = Play/Pause, 1-6 = Director Shots, 0 = Auto Cuts, M = Matte)
  useEffect(() => {
    if (isMinimal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const st = useSimStore.getState();

      if (e.code === 'Space') {
        e.preventDefault();
        st.togglePlaying();
      } else if (e.key === 'm' || e.key === 'M') {
        st.setCinemaMatte(!st.cinemaMatte);
      } else if (e.key === '0') {
        st.setDirectorLockedShot(null);
      } else if (e.key >= '1' && e.key <= '6') {
        const shot = DIRECTOR_SHOT_SEQUENCE[Number(e.key) - 1];
        if (shot) {
          st.setCameraMode('auto');
          st.setDirectorEnabled(true);
          st.setDirectorLockedShot(
            st.directorLockedShot === shot.id ? null : shot.id
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMinimal]);

  const handleOpenNewViewport = () => {
    const popupW = 560;
    const popupH = 560;
    const availW = window.screen?.availWidth || 1920;
    const availH = window.screen?.availHeight || 1080;
    const offset = Math.max(0, windows.length - 1) * 40;

    // Place popup cleanly side-by-side next to the primary window instead of overlapping center
    let left = window.screenX + window.outerWidth + 12 + offset;
    if (left + popupW > availW) {
      left = Math.max(24, window.screenX - popupW - 12 - offset);
    }
    const top = Math.max(
      24,
      Math.min(availH - popupH - 24, window.screenY + 40 + offset)
    );

    const url = `${window.location.pathname}?mode=minimal`;
    const popup = window.open(
      url,
      `node2035_portal_${Date.now()}`,
      `width=${popupW},height=${popupH},left=${Math.round(left)},top=${Math.round(top)},menubar=no,toolbar=no,location=no,status=no`
    );

    if (!popup) {
      // If popups are blocked (e.g. inside embedded iframe), automatically open an interactive Floating Spatial Portal!
      addFloatingPortal();
      setPopupNotice(true);
      window.setTimeout(() => setPopupNotice(false), 3500);
    }
  };

  if (isMinimal) {
    return (
      <main className="h-screen w-screen bg-[#050505] overflow-hidden">
        <StringCharacter
          isMinimal
          selfId={selfId}
          windows={windows}
          windowsMapRef={windowsMapRef}
          reportViewportRect={reportViewportRect}
          broadcastShockwave={broadcastShockwave}
          azimuthOffsetRad={azimuthParam}
        />
      </main>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#050505] text-[#EDEDED] overflow-hidden">
      <TopBar
        windowCount={windows.length}
        onOpenNewViewport={handleOpenNewViewport}
        onAddFloatingPortal={addFloatingPortal}
      />

      {popupNotice && (
        <div
          role="status"
          className="bg-[#F5A623]/15 border-b border-[#F5A623]/40 px-4 py-1.5 text-xs font-mono text-[#F5A623] flex items-center justify-between"
        >
          <span>
            OS popup blocked by browser — opened interactive Split Spatial Portal inside workspace. You can also open{' '}
            <a
              href="?mode=minimal"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#EDEDED]"
            >
              ?mode=minimal
            </a>{' '}
            in a separate window.
          </span>
        </div>
      )}

      {/* Middle Row: Outliner | 3D Viewport | Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <SidebarLeft selfId={selfId} windows={windows} />

        <main className="flex-1 relative min-w-0 min-h-0">
          <StringCharacter
            selfId={selfId}
            windows={windows}
            windowsMapRef={windowsMapRef}
            reportViewportRect={reportViewportRect}
            broadcastShockwave={broadcastShockwave}
            onOpenNewViewport={handleOpenNewViewport}
            onAddFloatingPortal={addFloatingPortal}
          />
        </main>

        <SidebarRight />
      </div>

      {/* In-App Draggable & Resizable Floating Spatial Portals */}
      {floatingPortals.map((portal, idx) => (
        <FloatingPortal
          key={portal.id}
          portal={portal}
          index={idx}
          windows={windows}
          windowsMapRef={windowsMapRef}
          registerVirtualPortal={registerVirtualPortal}
          unregisterVirtualPortal={unregisterVirtualPortal}
          broadcastShockwave={broadcastShockwave}
        />
      ))}

      {/* Dockable Director Camera & Audio Timeline Rail */}
      <DirectorTimeline />

      {/* Bottom Dock: Collapsible Node Editor */}
      <NodeEditor windowCount={windows.length} />

      <MetapromptModal />
    </div>
  );
}
