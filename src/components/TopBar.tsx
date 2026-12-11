import React, { useRef, useState } from 'react';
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
  Music2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import { studioAudioEngine } from '../audio/audioEngine';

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

  const audioMode = useSimStore((s) => s.audioMode);
  const setAudioMode = useSimStore((s) => s.setAudioMode);
  const audioMuted = useSimStore((s) => s.audioMuted);
  const setAudioMuted = useSimStore((s) => s.setAudioMuted);
  const setAudioTrackName = useSimStore((s) => s.setAudioTrackName);
  const danceBpm = useSimStore((s) => s.danceBpm);

  const isLeftSidebarOpen = useSimStore((s) => s.isLeftSidebarOpen);
  const setIsLeftSidebarOpen = useSimStore((s) => s.setIsLeftSidebarOpen);
  const isRightSidebarOpen = useSimStore((s) => s.isRightSidebarOpen);
  const setIsRightSidebarOpen = useSimStore((s) => s.setIsRightSidebarOpen);
  const isNodeEditorOpen = useSimStore((s) => s.isNodeEditorOpen);
  const setIsNodeEditorOpen = useSimStore((s) => s.setIsNodeEditorOpen);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const handleToggleSynth = () => {
    setAudioError(null);
    const next = audioMode === 'synth' ? 'off' : 'synth';
    studioAudioEngine.setBpm(danceBpm);
    studioAudioEngine.setPlaying(isPlaying);
    studioAudioEngine.setMode(next);
    setAudioMode(next);
  };

  const handleToggleMute = () => {
    const next = !audioMuted;
    studioAudioEngine.setMuted(next);
    setAudioMuted(next);
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(file.name);
    if (!isAudio) {
      setAudioError('Unsupported audio format');
      e.target.value = '';
      return;
    }
    try {
      setAudioError(null);
      const name = await studioAudioEngine.loadFile(file);
      studioAudioEngine.setPlaying(isPlaying);
      setAudioTrackName(name);
      setAudioMode('upload');
    } catch {
      setAudioError('Audio decode failed');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <header className="h-11 bg-[#111111] border-b border-[#222222] px-3 flex items-center justify-between gap-3 shrink-0 select-none overflow-x-auto">
      {/* Left: Brand & View Menu */}
      <div className="flex items-center gap-4 min-w-0">
        <span className="text-sm font-mono font-semibold tracking-wider text-[#EDEDED] whitespace-nowrap shrink-0">
          NØDE 2035
        </span>

        <nav
          aria-label="Workspace panels"
          className="hidden lg:flex items-center gap-1"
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

      {/* Center: Transport & Studio Audio Controls */}
      <div className="flex items-center gap-1.5 bg-[#0A0A0A] border border-[#222222] px-1.5 py-0.5 shrink-0">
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

        <span aria-hidden="true" className="h-3.5 w-px bg-[#222222]" />

        <button
          type="button"
          onClick={handleToggleSynth}
          aria-pressed={audioMode === 'synth'}
          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono transition-colors whitespace-nowrap ${
            audioMode === 'synth'
              ? 'bg-[#F5A623]/15 text-[#F5A623]'
              : 'text-[#888888] hover:text-[#EDEDED]'
          }`}
          data-testid="synth-toggle"
        >
          <Music2 className="w-3 h-3" aria-hidden="true" />
          <span>{audioMode === 'synth' ? 'SYNTH ON' : 'SYNTH'}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleUploadAudio}
          className="hidden"
          aria-label="Upload audio track"
          data-testid="audio-file-input"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono transition-colors whitespace-nowrap ${
            audioMode === 'upload'
              ? 'bg-[#6BA6FF]/15 text-[#6BA6FF]'
              : 'text-[#888888] hover:text-[#EDEDED]'
          }`}
          data-testid="load-audio-btn"
        >
          <Upload className="w-3 h-3" aria-hidden="true" />
          <span>TRACK</span>
        </button>

        {audioMode !== 'off' && (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={audioMuted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={audioMuted}
            className="p-1 text-[#888888] hover:text-[#EDEDED] transition-colors"
          >
            {audioMuted ? (
              <VolumeX className="w-3 h-3 text-[#F43F5E]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
            )}
          </button>
        )}

        {audioError && (
          <span
            role="status"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F43F5E]/15 border border-[#F43F5E]/40 text-[10px] font-mono text-[#FCA5A5] whitespace-nowrap"
          >
            <span>{audioError}</span>
            <button
              type="button"
              onClick={() => setAudioError(null)}
              aria-label="Dismiss audio upload error"
              className="hover:text-[#EDEDED]"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        )}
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
