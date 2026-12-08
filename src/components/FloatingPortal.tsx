import React, { useEffect, useRef } from 'react';
import { ExternalLink, Eye, GripHorizontal, X } from 'lucide-react';
import { useSimStore, type FloatingPortalConfig } from '../store/useSimStore';
import type { WindowPortalState } from '../hooks/useEntanglement';
import { StringCharacter } from './StringCharacter';

interface FloatingPortalProps {
  portal: FloatingPortalConfig;
  index: number;
  windows: WindowPortalState[];
  windowsMapRef: React.MutableRefObject<Map<string, WindowPortalState>>;
  registerVirtualPortal: (portal: WindowPortalState) => void;
  unregisterVirtualPortal: (portalId: string) => void;
  broadcastShockwave: (x: number, y: number, z: number) => void;
}

export const FloatingPortal: React.FC<FloatingPortalProps> = ({
  portal,
  index,
  windows,
  windowsMapRef,
  registerVirtualPortal,
  unregisterVirtualPortal,
  broadcastShockwave,
}) => {
  const updateFloatingPortal = useSimStore((s) => s.updateFloatingPortal);
  const removeFloatingPortal = useSimStore((s) => s.removeFloatingPortal);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const dragRef = useRef<{
    active: boolean;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  }>({
    active: false,
    mode: 'move',
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    origW: 360,
    origH: 360,
  });

  // Register and continuously report this floating portal's screen coordinates into windowsMapRef
  useEffect(() => {
    const syncRect = () => {
      const el = bodyRef.current;
      const rect = el?.getBoundingClientRect();
      const vpW = rect ? Math.max(120, Math.round(rect.width)) : portal.width;
      const vpH = rect ? Math.max(120, Math.round(rect.height)) : portal.height - 28;
      const vpX = window.screenX + (rect ? rect.left : portal.x);
      const vpY = window.screenY + (rect ? rect.top : portal.y + 28);

      registerVirtualPortal({
        id: portal.id,
        screenX: window.screenX + portal.x,
        screenY: window.screenY + portal.y,
        width: vpW,
        height: vpH,
        vpX,
        vpY,
        vpW,
        vpH,
        centerX: vpX + vpW * 0.5,
        centerY: vpY + vpH * 0.5,
        mouseX: vpX + vpW * 0.5,
        mouseY: vpY + vpH * 0.5,
        isMouseDown: false,
        isMinimal: true,
        lastSeen: Date.now(),
      });
    };

    syncRect();
    const timer = window.setInterval(syncRect, 250);
    return () => {
      window.clearInterval(timer);
      unregisterVirtualPortal(portal.id);
    };
  }, [
    portal.id,
    portal.x,
    portal.y,
    portal.width,
    portal.height,
    registerVirtualPortal,
    unregisterVirtualPortal,
  ]);

  const startDrag = (mode: 'move' | 'resize', e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: portal.x,
      origY: portal.y,
      origW: portal.width,
      origH: portal.height,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.mode === 'move') {
      const maxX = Math.max(20, window.innerWidth - portal.width - 12);
      const maxY = Math.max(48, window.innerHeight - portal.height - 12);
      updateFloatingPortal(portal.id, {
        x: Math.min(maxX, Math.max(12, d.origX + dx)),
        y: Math.min(maxY, Math.max(48, d.origY + dy)),
      });
    } else {
      updateFloatingPortal(portal.id, {
        width: Math.min(720, Math.max(240, d.origW + dx)),
        height: Math.min(680, Math.max(220, d.origH + dy)),
      });
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    dragRef.current.active = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handlePopOutWindow = () => {
    const left = Math.round(window.screenX + portal.x);
    const top = Math.round(window.screenY + portal.y);
    const url = `${window.location.pathname}?mode=minimal&azimuth=${(index + 1) * 0.95}`;
    const popup = window.open(
      url,
      `node2035_portal_${portal.id}`,
      `width=${Math.round(portal.width)},height=${Math.round(portal.height)},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`
    );
    if (popup) {
      removeFloatingPortal(portal.id);
    }
  };

  const reportViewportRect = (vpX: number, vpY: number, vpW: number, vpH: number) => {
    const existing = windowsMapRef.current.get(portal.id);
    if (existing) {
      existing.vpX = vpX;
      existing.vpY = vpY;
      existing.vpW = vpW;
      existing.vpH = vpH;
      existing.lastSeen = Date.now();
    }
  };

  return (
    <section
      aria-label={`Spatial Portal ${index + 2}`}
      data-testid={`floating-portal-${index + 2}`}
      className="fixed z-30 flex flex-col bg-[#08090C] border border-[#2E323C] shadow-2xl overflow-hidden"
      style={{
        left: `${portal.x}px`,
        top: `${portal.y}px`,
        width: `${portal.width}px`,
        height: `${portal.height}px`,
      }}
    >
      {/* Draggable Portal Window Title Bar */}
      <div
        onPointerDown={(e) => startDrag('move', e)}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        className="h-7 px-2 bg-[#12141A] border-b border-[#262A34] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing shrink-0 select-none"
      >
        <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#EDEDED]">
          <GripHorizontal className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
          <span className="text-[#F5A623]">PORTAL 0{index + 2}</span>
          <span className="text-[#555555]">·</span>
          <span className="text-[#888888] tabular-nums">
            {Math.round(portal.width)}×{Math.round(portal.height)}
          </span>
        </div>

        <div
          className="flex items-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() =>
              updateFloatingPortal(portal.id, {
                viewMode: portal.viewMode === 'angle' ? 'stitch' : 'angle',
              })
            }
            aria-label={`Toggle portal view mode for Portal ${index + 2}`}
            title={
              portal.viewMode === 'angle'
                ? 'Switch to Spatial Lens Stitch'
                : 'Switch to Side Witness Angle'
            }
            className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#1A1D24] hover:bg-[#232732] border border-[#2D323E] text-[9px] font-mono text-[#CCCCCC] transition-colors"
          >
            <Eye className="w-2.5 h-2.5 text-[#F5A623]" aria-hidden="true" />
            <span>{portal.viewMode === 'angle' ? 'ANGLE +55°' : 'STITCH'}</span>
          </button>

          <button
            type="button"
            onClick={handlePopOutWindow}
            aria-label={`Pop out Portal ${index + 2} to OS window`}
            title="Pop out to separate OS window"
            className="p-1 text-[#888888] hover:text-[#EDEDED] transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => removeFloatingPortal(portal.id)}
            aria-label={`Close Portal ${index + 2}`}
            className="p-1 text-[#888888] hover:text-[#F5A623] transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Live WebGL Spatial Portal Viewport */}
      <div ref={bodyRef} className="relative flex-1 min-h-0">
        <StringCharacter
          isMinimal
          hideHud
          selfId={portal.id}
          windows={windows}
          windowsMapRef={windowsMapRef}
          reportViewportRect={reportViewportRect}
          broadcastShockwave={broadcastShockwave}
          forceAngleMode={portal.viewMode === 'angle'}
          azimuthOffsetRad={portal.viewMode === 'angle' ? (index + 1) * 0.95 : 0}
        />

        {/* Bottom-Right Resize Grip */}
        <button
          type="button"
          aria-label={`Resize Portal ${index + 2}`}
          onPointerDown={(e) => startDrag('resize', e)}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          className="absolute bottom-0 right-0 z-20 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-[#555555] hover:text-[#F5A623]"
        >
          <span className="block w-2 h-2 border-r-2 border-b-2 border-current" />
        </button>
      </div>
    </section>
  );
};
