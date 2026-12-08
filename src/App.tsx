import { useMemo, useState } from 'react';
import { useEntanglement } from './hooks/useEntanglement';
import { useSimStore } from './store/useSimStore';
import { TopBar } from './components/TopBar';
import { SidebarLeft } from './components/SidebarLeft';
import { SidebarRight } from './components/SidebarRight';
import { StringCharacter } from './components/StringCharacter';
import { FloatingPortal } from './components/FloatingPortal';
import { NodeEditor } from './components/NodeEditor';
import { MetapromptModal } from './components/MetapromptModal';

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
  const [popupNotice, setPopupNotice] = useState(false);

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

      {/* Bottom Dock: Collapsible Node Editor */}
      <NodeEditor windowCount={windows.length} />

      <MetapromptModal />
    </div>
  );
}
