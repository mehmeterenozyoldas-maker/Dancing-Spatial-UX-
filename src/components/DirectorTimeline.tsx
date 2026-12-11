import React, { useEffect, useRef, useState } from 'react';
import { Clapperboard, Film, Lock, Unlock, Volume2 } from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import { DIRECTOR_SHOT_SEQUENCE, type DirectorShotId } from '../sim/director';
import { studioAudioEngine } from '../audio/audioEngine';

export const DirectorTimeline: React.FC = () => {
  const cameraMode = useSimStore((s) => s.cameraMode);
  const setCameraMode = useSimStore((s) => s.setCameraMode);
  const directorEnabled = useSimStore((s) => s.directorEnabled);
  const setDirectorEnabled = useSimStore((s) => s.setDirectorEnabled);
  const directorBarsPerCut = useSimStore((s) => s.directorBarsPerCut);
  const setDirectorBarsPerCut = useSimStore((s) => s.setDirectorBarsPerCut);
  const directorLockedShot = useSimStore((s) => s.directorLockedShot);
  const setDirectorLockedShot = useSimStore((s) => s.setDirectorLockedShot);
  const cinemaMatte = useSimStore((s) => s.cinemaMatte);
  const setCinemaMatte = useSimStore((s) => s.setCinemaMatte);
  const danceBpm = useSimStore((s) => s.danceBpm);
  const audioMode = useSimStore((s) => s.audioMode);
  const audioTrackName = useSimStore((s) => s.audioTrackName);
  const isPlaying = useSimStore((s) => s.isPlaying);
  const sharedEpochMs = useSimStore((s) => s.sharedEpochMs);
  const simSpeed = useSimStore((s) => s.simSpeed);

  const barReadoutRef = useRef<HTMLSpanElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const bassBarRef = useRef<HTMLDivElement | null>(null);
  const midBarRef = useRef<HTMLDivElement | null>(null);
  const highBarRef = useRef<HTMLDivElement | null>(null);
  const activeShotLabelRef = useRef<HTMLSpanElement | null>(null);
  const [activeShotId, setActiveShotId] = useState<DirectorShotId>('establishing');
  const activeShotIdRef = useRef<DirectorShotId>('establishing');

  // Direct-DOM 20Hz timeline playhead & FFT bar telemetry update (zero 60Hz re-renders)
  useEffect(() => {
    const update = () => {
      const st = useSimStore.getState();
      const elapsedSec = st.isPlaying
        ? Math.max(0, ((Date.now() - st.sharedEpochMs) / 1000) * st.simSpeed)
        : 0;
      const beats = elapsedSec * (st.danceBpm / 60);
      const bars = beats / 4;
      const barNum = Math.floor(bars) + 1;
      const beatInBar = (Math.floor(beats) % 4) + 1;
      const barsPerCut = Math.max(1, st.directorBarsPerCut);
      const cutSlot = Math.floor(bars / barsPerCut);
      const activeIdx = st.directorLockedShot
        ? DIRECTOR_SHOT_SEQUENCE.findIndex((s) => s.id === st.directorLockedShot)
        : cutSlot % DIRECTOR_SHOT_SEQUENCE.length;
      const safeIdx = activeIdx >= 0 ? activeIdx : 0;
      const shot = DIRECTOR_SHOT_SEQUENCE[safeIdx];
      const pct = ((bars % barsPerCut) / barsPerCut) * 100;

      if (shot.id !== activeShotIdRef.current) {
        activeShotIdRef.current = shot.id;
        setActiveShotId(shot.id);
      }

      if (barReadoutRef.current) {
        barReadoutRef.current.textContent = `BAR ${String(barNum).padStart(2, '0')} · B${beatInBar}`;
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      }
      if (activeShotLabelRef.current) {
        activeShotLabelRef.current.textContent =
          st.cameraMode === 'manual'
            ? 'MANUAL ORBIT'
            : st.directorEnabled
              ? shot.label.toUpperCase()
              : 'CHOREO CAM';
      }

      const t = studioAudioEngine.telemetry;
      if (bassBarRef.current) {
        bassBarRef.current.style.height = `${Math.round(Math.min(1, t.bass) * 100)}%`;
      }
      if (midBarRef.current) {
        midBarRef.current.style.height = `${Math.round(Math.min(1, t.mid) * 100)}%`;
      }
      if (highBarRef.current) {
        highBarRef.current.style.height = `${Math.round(Math.min(1, t.high) * 100)}%`;
      }
    };

    update();
    const id = window.setInterval(update, 65);
    return () => window.clearInterval(id);
  }, [isPlaying, danceBpm, sharedEpochMs, simSpeed]);

  const handleSelectShot = (shotId: DirectorShotId) => {
    setCameraMode('auto');
    setDirectorEnabled(true);
    setDirectorLockedShot(directorLockedShot === shotId ? null : shotId);
  };

  return (
    <section
      aria-label="Director Camera & Audio Timeline"
      data-testid="director-timeline"
      className="h-9 bg-[#0D0E12] border-t border-[#222222] px-3 flex items-center justify-between gap-3 shrink-0 select-none overflow-x-auto"
    >
      {/* Left: Director Cut Toggle & Active Shot */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setCameraMode('auto');
            setDirectorEnabled(!directorEnabled);
          }}
          aria-pressed={cameraMode === 'auto' && directorEnabled}
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono border transition-colors ${
            cameraMode === 'auto' && directorEnabled
              ? 'bg-[#F5A623]/15 border-[#F5A623]/55 text-[#F5A623]'
              : 'bg-[#15171E] border-[#2A2E39] text-[#888888] hover:text-[#EDEDED]'
          }`}
          data-testid="director-toggle"
        >
          <Clapperboard className="w-3 h-3" aria-hidden="true" />
          <span>{directorEnabled ? 'DIRECTOR AUTO' : 'DIRECTOR OFF'}</span>
        </button>

        <span
          ref={activeShotLabelRef}
          className="text-[10px] font-mono text-[#EDEDED] min-w-[120px] truncate"
          data-testid="director-active-shot"
        >
          WIDE ESTABLISHING
        </span>

        <span
          ref={barReadoutRef}
          className="text-[10px] font-mono text-[#888888] tabular-nums border-l border-[#222222] pl-2"
        >
          BAR 01 · B1
        </span>
      </div>

      {/* Center: Interactive Multi-Shot Sequencer Blocks */}
      <div
        className="flex items-center gap-1 flex-1 max-w-2xl min-w-[320px]"
        role="group"
        aria-label="Director shot sequence"
      >
        {DIRECTOR_SHOT_SEQUENCE.map((shot) => {
          const isLocked = directorLockedShot === shot.id;
          const isPlayingShot =
            !isLocked &&
            cameraMode === 'auto' &&
            directorEnabled &&
            activeShotId === shot.id;
          return (
            <button
              key={shot.id}
              type="button"
              onClick={() => handleSelectShot(shot.id)}
              aria-pressed={isLocked}
              data-shot-active={isLocked || isPlayingShot ? 'true' : 'false'}
              title={`${shot.label} (${isLocked ? 'Click to unlock cycle' : 'Click to lock framing'})`}
              className={`relative flex-1 h-5 px-1.5 flex items-center justify-between text-[9px] font-mono border transition-colors overflow-hidden ${
                isLocked
                  ? 'bg-[#F5A623]/22 border-[#F5A623] text-[#F5A623]'
                  : isPlayingShot
                    ? 'bg-[#1D1B17] border-[#F5A623]/65 text-[#EDEDED]'
                    : 'bg-[#14161C] border-[#252932] text-[#99A1B3] hover:border-[#4B5563] hover:text-[#EDEDED]'
              }`}
              data-testid={`shot-btn-${shot.id}`}
            >
              <span className="truncate">{shot.shortLabel}</span>
              {isLocked ? (
                <Lock className="w-2.5 h-2.5 shrink-0 ml-1" aria-hidden="true" />
              ) : isPlayingShot ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#F5A623] shrink-0 ml-1"
                />
              ) : null}
            </button>
          );
        })}

        {/* Bar Cut Progress Mini-Gauge */}
        <div
          className="w-16 h-1.5 bg-[#191C24] border border-[#262A35] overflow-hidden shrink-0 ml-1"
          title="Current cut progress"
        >
          <div
            ref={progressBarRef}
            className="h-full bg-[#F5A623] transition-[width] duration-75"
            style={{ width: '0%' }}
          />
        </div>
      </div>

      {/* Right: Cut Cadence, Shot Hold Clear, Matte, Live FFT Meters */}
      <div className="flex items-center gap-2 shrink-0">
        {directorLockedShot && (
          <button
            type="button"
            onClick={() => setDirectorLockedShot(null)}
            aria-label="Unlock shot hold and resume auto cuts"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#1B1D24] border border-[#F5A623]/40 text-[10px] font-mono text-[#F5A623] hover:bg-[#F5A623]/15"
          >
            <Unlock className="w-2.5 h-2.5" aria-hidden="true" />
            <span>RESUME CUTS</span>
          </button>
        )}

        <label htmlFor="director-bars-select" className="sr-only">
          Bars per camera cut
        </label>
        <select
          id="director-bars-select"
          aria-label="Bars per camera cut"
          value={directorBarsPerCut}
          onChange={(e) => setDirectorBarsPerCut(parseInt(e.target.value, 10))}
          className="bg-[#14161C] border border-[#262A35] px-1.5 py-0.5 text-[10px] font-mono text-[#CCCCCC] focus:outline-none cursor-pointer"
        >
          <option value={2}>2 BARS</option>
          <option value={4}>4 BARS</option>
          <option value={8}>8 BARS</option>
        </select>

        <button
          type="button"
          onClick={() => setCinemaMatte(!cinemaMatte)}
          aria-pressed={cinemaMatte}
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono border transition-colors ${
            cinemaMatte
              ? 'bg-[#EDEDED] border-[#EDEDED] text-[#050505] font-medium'
              : 'bg-[#14161C] border-[#262A35] text-[#888888] hover:text-[#EDEDED]'
          }`}
          data-testid="cinema-matte-toggle"
        >
          <Film className="w-3 h-3" aria-hidden="true" />
          <span>2.39:1</span>
        </button>

        {/* Live 3-Band FFT Audio Level Indicator */}
        <div
          className="flex items-center gap-1.5 pl-2 border-l border-[#222222]"
          title={
            audioTrackName
              ? `Audio: ${audioTrackName}`
              : audioMode === 'synth'
                ? 'Live Synth Beat Active'
                : 'Audio Idle'
          }
        >
          <Volume2
            className={`w-3 h-3 ${audioMode === 'off' ? 'text-[#555555]' : 'text-[#F5A623]'}`}
            aria-hidden="true"
          />
          <div className="flex items-end gap-0.5 h-3.5 w-5" aria-hidden="true">
            <div className="w-1 h-full bg-[#1C1F26] flex items-end overflow-hidden">
              <div ref={bassBarRef} className="w-full bg-[#F5A623]" style={{ height: '0%' }} />
            </div>
            <div className="w-1 h-full bg-[#1C1F26] flex items-end overflow-hidden">
              <div ref={midBarRef} className="w-full bg-[#6BA6FF]" style={{ height: '0%' }} />
            </div>
            <div className="w-1 h-full bg-[#1C1F26] flex items-end overflow-hidden">
              <div ref={highBarRef} className="w-full bg-[#EDEDED]" style={{ height: '0%' }} />
            </div>
          </div>
          <span className="text-[9px] font-mono text-[#777777] uppercase">
            {audioMode === 'upload' && audioTrackName
              ? audioTrackName.slice(0, 12)
              : audioMode === 'synth'
                ? `${danceBpm} BPM`
                : 'SILENT'}
          </span>
        </div>
      </div>
    </section>
  );
};
