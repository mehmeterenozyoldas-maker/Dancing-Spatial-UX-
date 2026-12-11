import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Camera,
  Box,
  Sparkles,
  StickyNote,
  Monitor,
  GitBranch,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import type { WindowPortalState } from '../hooks/useEntanglement';

interface SidebarLeftProps {
  selfId: string;
  windows: WindowPortalState[];
}

export const SidebarLeft: React.FC<SidebarLeftProps> = ({ selfId, windows }) => {
  const isLeftSidebarOpen = useSimStore((s) => s.isLeftSidebarOpen);
  const setIsLeftSidebarOpen = useSimStore((s) => s.setIsLeftSidebarOpen);
  const selectedOutlinerId = useSimStore((s) => s.selectedOutlinerId);
  const setSelectedOutlinerId = useSimStore((s) => s.setSelectedOutlinerId);
  const rigType = useSimStore((s) => s.rigType);
  const stringCount = useSimStore((s) => s.stringCount);
  const cameraMode = useSimStore((s) => s.cameraMode);
  const isGeometryNoteVisible = useSimStore((s) => s.isGeometryNoteVisible);
  const setIsGeometryNoteVisible = useSimStore((s) => s.setIsGeometryNoteVisible);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    root: true,
    rig: true,
    portals: true,
  });

  const toggleGroup = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!isLeftSidebarOpen) {
    return (
      <aside
        aria-label="Scene Outliner collapsed"
        className="w-9 bg-[#111111] border-r border-[#222222] flex flex-col items-center py-2 shrink-0"
      >
        <button
          type="button"
          onClick={() => setIsLeftSidebarOpen(true)}
          aria-label="Expand Scene Outliner"
          className="p-1.5 text-[#888888] hover:text-[#EDEDED] transition-colors"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Scene Outliner"
      className="w-56 bg-[#111111] border-r border-[#222222] flex flex-col shrink-0 select-none"
      data-testid="sidebar-left"
    >
      <div className="h-9 px-3 border-b border-[#222222] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-mono font-medium tracking-wide text-[#888888]">
          SCENE OUTLINER
        </span>
        <button
          type="button"
          onClick={() => setIsLeftSidebarOpen(false)}
          aria-label="Collapse Scene Outliner"
          className="p-1 text-[#666666] hover:text-[#EDEDED] transition-colors"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-1.5 text-xs">
        {/* Scene Root */}
        <button
          type="button"
          onClick={() => toggleGroup('root')}
          className="w-full flex items-center gap-1.5 px-1.5 py-1 text-left text-[#EDEDED] hover:bg-[#191919] transition-colors"
        >
          {expanded.root ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#666666]" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#666666]" aria-hidden="true" />
          )}
          <span className="font-mono text-[11px]">Scene_Root</span>
        </button>

        {expanded.root && (
          <div className="ml-3 pl-2 border-l border-[#222222] mt-0.5 flex flex-col gap-0.5">
            {/* Procedural Rig */}
            <button
              type="button"
              onClick={() => {
                setSelectedOutlinerId('procedural-rig');
                toggleGroup('rig');
              }}
              className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 text-left transition-colors ${
                selectedOutlinerId === 'procedural-rig'
                  ? 'bg-[#1D1D1D] text-[#F5A623]'
                  : 'text-[#CCCCCC] hover:bg-[#181818]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Rig ({rigType})</span>
              </span>
            </button>

            {/* Verlet Fibers */}
            <button
              type="button"
              onClick={() => setSelectedOutlinerId('verlet-fibers')}
              className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 text-left transition-colors ${
                selectedOutlinerId === 'verlet-fibers'
                  ? 'bg-[#1D1D1D] text-[#F5A623]'
                  : 'text-[#CCCCCC] hover:bg-[#181818]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Verlet Fibers</span>
              </span>
              <span className="text-[10px] font-mono text-[#666666] tabular-nums">
                {stringCount}
              </span>
            </button>

            {/* Silk Motion Ribbons */}
            <button
              type="button"
              onClick={() => setSelectedOutlinerId('silk-ribbons')}
              className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 text-left transition-colors ${
                selectedOutlinerId === 'silk-ribbons'
                  ? 'bg-[#1D1D1D] text-[#F5A623]'
                  : 'text-[#CCCCCC] hover:bg-[#181818]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Silk Ribbons</span>
              </span>
              <span className="text-[10px] font-mono text-[#666666]">5</span>
            </button>

            {/* Director Camera */}
            <button
              type="button"
              onClick={() => setSelectedOutlinerId('camera-rig')}
              className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 text-left transition-colors ${
                selectedOutlinerId === 'camera-rig'
                  ? 'bg-[#1D1D1D] text-[#F5A623]'
                  : 'text-[#CCCCCC] hover:bg-[#181818]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Director_Cam</span>
              </span>
              <span className="text-[10px] font-mono text-[#666666] uppercase">
                {cameraMode}
              </span>
            </button>

            {/* Post-Processing & Stage Mirror */}
            <button
              type="button"
              onClick={() => setSelectedOutlinerId('post-fx')}
              className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 text-left transition-colors ${
                selectedOutlinerId === 'post-fx'
                  ? 'bg-[#1D1D1D] text-[#F5A623]'
                  : 'text-[#CCCCCC] hover:bg-[#181818]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Mirror + God-Rays</span>
              </span>
            </button>

            {/* Geometry Note */}
            <button
              type="button"
              onClick={() => {
                setSelectedOutlinerId('geometry-note');
                if (!isGeometryNoteVisible) setIsGeometryNoteVisible(true);
              }}
              className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 text-left transition-colors ${
                selectedOutlinerId === 'geometry-note'
                  ? 'bg-[#1D1D1D] text-[#F5A623]'
                  : 'text-[#CCCCCC] hover:bg-[#181818]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <StickyNote className="w-3.5 h-3.5 text-[#F5A623] shrink-0" aria-hidden="true" />
                <span className="truncate">Geometry Note</span>
              </span>
              <span className="text-[10px] font-mono text-[#666666]">
                {isGeometryNoteVisible ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Entangled Portals */}
            <div className="mt-2 pt-2 border-t border-[#1D1D1D]">
              <button
                type="button"
                onClick={() => toggleGroup('portals')}
                className="w-full flex items-center justify-between px-1.5 py-1 text-left text-[#888888] hover:text-[#EDEDED]"
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                  {expanded.portals ? (
                    <ChevronDown className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>PORTALS ({windows.length})</span>
                </span>
              </button>

              {expanded.portals && (
                <div className="mt-0.5 flex flex-col gap-0.5">
                  {windows.map((win, idx) => (
                    <div
                      key={win.id}
                      className="flex items-center justify-between px-2 py-1 text-[11px] font-mono text-[#888888]"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Monitor className="w-3 h-3 text-[#666666] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {win.id === selfId
                            ? 'Primary'
                            : win.id.startsWith('vportal-')
                              ? `Split Portal ${idx}`
                              : `Portal ${idx + 1}`}
                        </span>
                      </span>
                      <span className="text-[10px] text-[#555555] tabular-nums">
                        {win.width}×{win.height}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
