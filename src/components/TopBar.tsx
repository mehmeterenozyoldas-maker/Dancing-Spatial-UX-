import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Link2,
  Unlink2,
  ExternalLink,
  BookOpen,
  PanelLeft,
  PanelRight,
  Workflow,
  Columns2,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';

interface TopBarProps {
  windowCount: number;
  onOpenNewViewport: () => void;
  onAddFloatingPortal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  windowCount,
  onOpenNewViewport,
  onAddFloatingPortal,
}) => {
  const isPlaying = useSimStore((s) => s.isPlaying);
  const togglePlaying = useSimStore((s) => s.togglePlaying);
  const simSpeed = useSimStore((s) => s.simSpeed);
  const setSimSpeed = useSimStore((s) => s.setSimSpeed);
  const triggerReset = useSimStore((s) => s.triggerReset);
  const isEntangled = useSimStore((s) => s.isEntangled);
  const toggleEntangled = useSimStore((s) => s.toggleEntangled);
  const setIsMetapromptOpen = useSimStore((s) => s.setIsMetapromptOpen);

  const isLeftSidebarOpen = useSimStore((s) => s.isLeftSidebarOpen);
  const setIsLeftSidebarOpen = useSimStore((s) => s.setIsLeftSidebarOpen);
  const isRightSidebarOpen = useSimStore((s) => s.isRightSidebarOpen);
  const setIsRightSidebarOpen = useSimStore((s) => s.setIsRightSidebarOpen);
  const isNodeEditorOpen = useSimStore((s) => s.isNodeEditorOpen);
  const setIsNodeEditorOpen = useSimStore((s) => s.setIsNodeEditorOpen);

  return (
    <header className="h-11 bg-[#111111] border-b border-[#222222] px-3 flex items-center justify-between gap-4 shrink-0 select-none">
      {/* Left: Brand & View Menu */}
      <div className="flex items-center gap-5 min-w-0">
        <span className="text-sm font-mono font-semibold tracking-wider text-[#EDEDED] whitespace-nowrap shrink-0">
          NØDE 2035
        </span>

        <nav
          aria-label="Workspace panels"
          className="hidden md:flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)}
            aria-pressed={isLeftSidebarOpen}
            className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs transition-colors whitespace-nowrap ${
              isLeftSidebarOpen
                ? 'text-[#EDEDED] bg-[#1A1A1A]'
                : 'text-[#888888] hover:text-[#EDEDED]'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Outliner</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
            aria-pressed={isRightSidebarOpen}
            className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs transition-colors whitespace-nowrap ${
              isRightSidebarOpen
                ? 'text-[#EDEDED] bg-[#1A1A1A]'
                : 'text-[#888888] hover:text-[#EDEDED]'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Inspector</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNodeEditorOpen(!isNodeEditorOpen)}
            aria-pressed={isNodeEditorOpen}
            className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs transition-colors whitespace-nowrap ${
              isNodeEditorOpen
                ? 'text-[#EDEDED] bg-[#1A1A1A]'
                : 'text-[#888888] hover:text-[#EDEDED]'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Node Graph</span>
          </button>
        </nav>
      </div>

      {/* Center: Transport Controls */}
      <div className="flex items-center gap-1.5 bg-[#0A0A0A] border border-[#222222] px-1.5 py-0.5">
        <button
          type="button"
          onClick={togglePlaying}
          aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
          className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono text-[#EDEDED] hover:text-[#F5A623] transition-colors whitespace-nowrap"
        >
          {isPlaying ? (
            <Pause className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
          ) : (
            <Play className="w-3 h-3 text-[#EDEDED]" aria-hidden="true" />
          )}
          <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
        </button>

        <span aria-hidden="true" className="h-3.5 w-px bg-[#222222]" />

        <button
          type="button"
          onClick={triggerReset}
          aria-label="Reset Verlet simulation"
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-[#888888] hover:text-[#EDEDED] transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>RESET</span>
        </button>

        <span aria-hidden="true" className="h-3.5 w-px bg-[#222222]" />

        <label htmlFor="sim-speed-select" className="sr-only">
          Simulation speed
        </label>
        <select
          id="sim-speed-select"
          aria-label="Simulation speed"
          value={simSpeed}
          onChange={(e) => setSimSpeed(parseFloat(e.target.value))}
          className="bg-transparent text-[11px] font-mono text-[#888888] hover:text-[#EDEDED] px-1 py-0.5 focus:outline-none cursor-pointer tabular-nums"
        >
          <option value={0.5} className="bg-[#111111]">0.5x</option>
          <option value={1.0} className="bg-[#111111]">1.0x</option>
          <option value={1.5} className="bg-[#111111]">1.5x</option>
        </select>
      </div>

      {/* Right: Metaprompt, Entanglement Toggle, New Viewport */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setIsMetapromptOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#161616] hover:bg-[#1F1F1F] border border-[#262626] text-[11px] font-mono text-[#EDEDED] whitespace-nowrap transition-colors"
        >
          <BookOpen className="w-3 h-3 text-[#888888]" aria-hidden="true" />
          <span>METAPROMPT</span>
        </button>

        <button
          type="button"
          onClick={toggleEntangled}
          aria-pressed={isEntangled}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] font-mono whitespace-nowrap transition-colors tabular-nums ${
            isEntangled
              ? 'bg-[#F5A623]/12 border-[#F5A623]/50 text-[#F5A623]'
              : 'bg-[#161616] border-[#262626] text-[#888888] hover:text-[#EDEDED]'
          }`}
          data-testid="entangled-toggle"
        >
          {isEntangled ? (
            <Link2 className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Unlink2 className="w-3 h-3" aria-hidden="true" />
          )}
          <span>{isEntangled ? 'ENTANGLED' : 'ISOLATED'}</span>
          <span className="text-[10px] opacity-80">({windowCount})</span>
        </button>

        <button
          type="button"
          onClick={onAddFloatingPortal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#161616] hover:bg-[#222222] border border-[#2E2E2E] text-[#EDEDED] text-[11px] font-mono whitespace-nowrap transition-colors"
          data-testid="split-portal-btn"
        >
          <Columns2 className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
          <span>SPLIT PORTAL</span>
        </button>

        <button
          type="button"
          onClick={onOpenNewViewport}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EDEDED] hover:bg-[#F5A623] text-[#050505] text-[11px] font-mono font-medium whitespace-nowrap transition-colors"
          data-testid="new-viewport-btn"
        >
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
          <span>NEW VIEWPORT</span>
        </button>
      </div>
    </header>
  );
};
