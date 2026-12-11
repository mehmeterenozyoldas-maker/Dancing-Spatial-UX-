import React from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import type { DanceStyle, RigType } from '../sim/rigs';
import type { ColorGradePreset, MotionPreset } from '../sim/motionDesign';

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  decimals = 2,
  onChange,
}) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between text-[11px]">
      <label htmlFor={id} className="text-[#888888]">
        {label}
      </label>
      <span className="font-mono text-[#EDEDED] tabular-nums">
        {value.toFixed(decimals)}
      </span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="studio-slider"
    />
  </div>
);

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, checked, onChange }) => (
  <div className="flex items-center justify-between py-0.5">
    <span className="text-[11px] text-[#888888]">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`px-2 py-0.5 text-[10px] font-mono border transition-colors ${
        checked
          ? 'bg-[#EDEDED] text-[#050505] border-[#EDEDED]'
          : 'bg-[#0A0A0A] text-[#666666] border-[#262626] hover:text-[#EDEDED]'
      }`}
    >
      {checked ? 'ON' : 'OFF'}
    </button>
  </div>
);

export const SidebarRight: React.FC = () => {
  const isRightSidebarOpen = useSimStore((s) => s.isRightSidebarOpen);
  const setIsRightSidebarOpen = useSimStore((s) => s.setIsRightSidebarOpen);

  const showExoskeleton = useSimStore((s) => s.showExoskeleton);
  const setShowExoskeleton = useSimStore((s) => s.setShowExoskeleton);
  const showGyroscope = useSimStore((s) => s.showGyroscope);
  const setShowGyroscope = useSimStore((s) => s.setShowGyroscope);
  const showFieldLines = useSimStore((s) => s.showFieldLines);
  const setShowFieldLines = useSimStore((s) => s.setShowFieldLines);
  const showInterferometer = useSimStore((s) => s.showInterferometer);
  const setShowInterferometer = useSimStore((s) => s.setShowInterferometer);
  const showReflector = useSimStore((s) => s.showReflector);
  const setShowReflector = useSimStore((s) => s.setShowReflector);
  const floorReflectivity = useSimStore((s) => s.floorReflectivity);
  const setFloorReflectivity = useSimStore((s) => s.setFloorReflectivity);
  const showShadows = useSimStore((s) => s.showShadows);
  const setShowShadows = useSimStore((s) => s.setShowShadows);
  const showGodRays = useSimStore((s) => s.showGodRays);
  const setShowGodRays = useSimStore((s) => s.setShowGodRays);
  const godRayIntensity = useSimStore((s) => s.godRayIntensity);
  const setGodRayIntensity = useSimStore((s) => s.setGodRayIntensity);
  const showRibbons = useSimStore((s) => s.showRibbons);
  const setShowRibbons = useSimStore((s) => s.setShowRibbons);
  const ribbonLength = useSimStore((s) => s.ribbonLength);
  const setRibbonLength = useSimStore((s) => s.setRibbonLength);
  const ribbonOpacity = useSimStore((s) => s.ribbonOpacity);
  const setRibbonOpacity = useSimStore((s) => s.setRibbonOpacity);
  const toneCurve = useSimStore((s) => s.toneCurve);
  const setToneCurve = useSimStore((s) => s.setToneCurve);
  const autoFocusLock = useSimStore((s) => s.autoFocusLock);
  const setAutoFocusLock = useSimStore((s) => s.setAutoFocusLock);
  const showParticles = useSimStore((s) => s.showParticles);
  const setShowParticles = useSimStore((s) => s.setShowParticles);
  const showSkeleton = useSimStore((s) => s.showSkeleton);
  const setShowSkeleton = useSimStore((s) => s.setShowSkeleton);
  const showWindowBounds = useSimStore((s) => s.showWindowBounds);
  const setShowWindowBounds = useSimStore((s) => s.setShowWindowBounds);
  const showForceTrails = useSimStore((s) => s.showForceTrails);
  const setShowForceTrails = useSimStore((s) => s.setShowForceTrails);
  const isGeometryNoteVisible = useSimStore((s) => s.isGeometryNoteVisible);
  const setIsGeometryNoteVisible = useSimStore((s) => s.setIsGeometryNoteVisible);

  const cameraMode = useSimStore((s) => s.cameraMode);
  const setCameraMode = useSimStore((s) => s.setCameraMode);
  const cameraZoom = useSimStore((s) => s.cameraZoom);
  const setCameraZoom = useSimStore((s) => s.setCameraZoom);

  const rigType = useSimStore((s) => s.rigType);
  const setRigType = useSimStore((s) => s.setRigType);
  const danceStyle = useSimStore((s) => s.danceStyle);
  const setDanceStyle = useSimStore((s) => s.setDanceStyle);
  const danceBpm = useSimStore((s) => s.danceBpm);
  const setDanceBpm = useSimStore((s) => s.setDanceBpm);
  const audioGain = useSimStore((s) => s.audioGain);
  const setAudioGain = useSimStore((s) => s.setAudioGain);
  const noiseScale = useSimStore((s) => s.noiseScale);
  const setNoiseScale = useSimStore((s) => s.setNoiseScale);

  const motionPreset = useSimStore((s) => s.motionPreset);
  const setMotionPreset = useSimStore((s) => s.setMotionPreset);
  const colorGrade = useSimStore((s) => s.colorGrade);
  const setColorGrade = useSimStore((s) => s.setColorGrade);
  const pulseIntensity = useSimStore((s) => s.pulseIntensity);
  const setPulseIntensity = useSimStore((s) => s.setPulseIntensity);
  const iridescence = useSimStore((s) => s.iridescence);
  const setIridescence = useSimStore((s) => s.setIridescence);

  const curlFrequency = useSimStore((s) => s.curlFrequency);
  const setCurlFrequency = useSimStore((s) => s.setCurlFrequency);
  const bendingStiffness = useSimStore((s) => s.bendingStiffness);
  const setBendingStiffness = useSimStore((s) => s.setBendingStiffness);
  const gravity = useSimStore((s) => s.gravity);
  const setGravity = useSimStore((s) => s.setGravity);
  const drag = useSimStore((s) => s.drag);
  const setDrag = useSimStore((s) => s.setDrag);
  const turbulence = useSimStore((s) => s.turbulence);
  const setTurbulence = useSimStore((s) => s.setTurbulence);

  const stringCount = useSimStore((s) => s.stringCount);
  const setStringCount = useSimStore((s) => s.setStringCount);
  const stringThickness = useSimStore((s) => s.stringThickness);
  const setStringThickness = useSimStore((s) => s.setStringThickness);

  const exposure = useSimStore((s) => s.exposure);
  const setExposure = useSimStore((s) => s.setExposure);
  const bloomThreshold = useSimStore((s) => s.bloomThreshold);
  const setBloomThreshold = useSimStore((s) => s.setBloomThreshold);
  const bloomStrength = useSimStore((s) => s.bloomStrength);
  const setBloomStrength = useSimStore((s) => s.setBloomStrength);
  const anamorphicStrength = useSimStore((s) => s.anamorphicStrength);
  const setAnamorphicStrength = useSimStore((s) => s.setAnamorphicStrength);
  const vignetteStrength = useSimStore((s) => s.vignetteStrength);
  const setVignetteStrength = useSimStore((s) => s.setVignetteStrength);
  const chromaticAberration = useSimStore((s) => s.chromaticAberration);
  const setChromaticAberration = useSimStore((s) => s.setChromaticAberration);
  const filmGrain = useSimStore((s) => s.filmGrain);
  const setFilmGrain = useSimStore((s) => s.setFilmGrain);
  const focusDistance = useSimStore((s) => s.focusDistance);
  const setFocusDistance = useSimStore((s) => s.setFocusDistance);
  const aperture = useSimStore((s) => s.aperture);
  const setAperture = useSimStore((s) => s.setAperture);

  if (!isRightSidebarOpen) {
    return (
      <aside
        aria-label="Inspector collapsed"
        className="w-9 bg-[#111111] border-l border-[#222222] flex flex-col items-center py-2 shrink-0"
      >
        <button
          type="button"
          onClick={() => setIsRightSidebarOpen(true)}
          aria-label="Expand Inspector"
          className="p-1.5 text-[#888888] hover:text-[#EDEDED] transition-colors"
        >
          <PanelRightOpen className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Properties Inspector"
      className="w-64 bg-[#111111] border-l border-[#222222] flex flex-col shrink-0 select-none"
      data-testid="sidebar-right"
    >
      <div className="h-9 px-3 border-b border-[#222222] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-mono font-medium tracking-wide text-[#888888]">
          INSPECTOR
        </span>
        <button
          type="button"
          onClick={() => setIsRightSidebarOpen(false)}
          aria-label="Collapse Inspector"
          className="p-1 text-[#666666] hover:text-[#EDEDED] transition-colors"
        >
          <PanelRightClose className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#1D1D1D]">
        {/* Stage, Planar Mirror & Volumetrics */}
        <div className="p-3 flex flex-col gap-2">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            CHAMBER &amp; VOLUMETRICS
          </div>
          <ToggleRow
            label="Planar Floor Mirror"
            checked={showReflector}
            onChange={setShowReflector}
          />
          <SliderRow
            id="inspector-reflectivity"
            label="Mirror Reflectivity"
            value={floorReflectivity}
            min={0.05}
            max={1.0}
            step={0.05}
            decimals={2}
            onChange={setFloorReflectivity}
          />
          <ToggleRow
            label="Dynamic Soft Shadows"
            checked={showShadows}
            onChange={setShowShadows}
          />
          <ToggleRow
            label="Volumetric God-Rays"
            checked={showGodRays}
            onChange={setShowGodRays}
          />
          <SliderRow
            id="inspector-godray-density"
            label="God-Ray Intensity"
            value={godRayIntensity}
            min={0.0}
            max={1.5}
            step={0.05}
            decimals={2}
            onChange={setGodRayIntensity}
          />
          <ToggleRow
            label="Silk Motion Ribbons"
            checked={showRibbons}
            onChange={setShowRibbons}
          />
          <SliderRow
            id="inspector-ribbon-length"
            label="Ribbon Persistence"
            value={ribbonLength}
            min={8}
            max={48}
            step={2}
            decimals={0}
            onChange={setRibbonLength}
          />
          <SliderRow
            id="inspector-ribbon-opacity"
            label="Ribbon Glow"
            value={ribbonOpacity}
            min={0.1}
            max={1.4}
            step={0.05}
            decimals={2}
            onChange={setRibbonOpacity}
          />
          <ToggleRow
            label="Exoskeleton Core"
            checked={showExoskeleton}
            onChange={setShowExoskeleton}
          />
          <ToggleRow
            label="3D Gyroscope Cage"
            checked={showGyroscope}
            onChange={setShowGyroscope}
          />
          <ToggleRow
            label="Interferometer Stage"
            checked={showInterferometer}
            onChange={setShowInterferometer}
          />
          <ToggleRow
            label="Curl Flow Shards"
            checked={showFieldLines}
            onChange={setShowFieldLines}
          />
          <ToggleRow
            label="Ambient Motes"
            checked={showParticles}
            onChange={setShowParticles}
          />
          <ToggleRow
            label="Skeleton Wireframe"
            checked={showSkeleton}
            onChange={setShowSkeleton}
          />
          <ToggleRow
            label="Portal Bounds"
            checked={showWindowBounds}
            onChange={setShowWindowBounds}
          />
          <ToggleRow
            label="Force Vectors"
            checked={showForceTrails}
            onChange={setShowForceTrails}
          />
          <ToggleRow
            label="Geometry Note"
            checked={isGeometryNoteVisible}
            onChange={setIsGeometryNoteVisible}
          />
        </div>

        {/* Motion Design & Fiber BRDF */}
        <div className="p-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            CHOREOGRAPHY &amp; BRDF
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="inspector-dance-style" className="text-[11px] text-[#888888]">
              Dance Choreography
            </label>
            <select
              id="inspector-dance-style"
              value={danceStyle}
              onChange={(e) => setDanceStyle(e.target.value as DanceStyle)}
              className="w-full bg-[#0A0A0A] border border-[#262626] px-2 py-1 text-xs font-mono text-[#EDEDED] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="groove">Contemporary Groove</option>
              <option value="breakdance">Breakdance / Pop-Lock</option>
              <option value="ballet">Zero-G Ballet</option>
              <option value="vogue">Runway Vogue</option>
            </select>
          </div>
          <SliderRow
            id="inspector-dance-bpm"
            label="Tempo (BPM)"
            value={danceBpm}
            min={60}
            max={170}
            step={2}
            decimals={0}
            onChange={setDanceBpm}
          />
          <SliderRow
            id="inspector-audio-gain"
            label="Master Audio Gain"
            value={audioGain}
            min={0.0}
            max={1.0}
            step={0.05}
            decimals={2}
            onChange={setAudioGain}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="inspector-motion-preset" className="text-[11px] text-[#888888]">
              Camera Preset
            </label>
            <select
              id="inspector-motion-preset"
              value={motionPreset}
              onChange={(e) => setMotionPreset(e.target.value as MotionPreset)}
              className="w-full bg-[#0A0A0A] border border-[#262626] px-2 py-1 text-xs font-mono text-[#EDEDED] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="kinetic">Kinetic Flow</option>
              <option value="orbit-pulse">Orbit Pulse</option>
              <option value="zero-g">Zero-G Drift</option>
              <option value="vortex">Vortex Surge</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="inspector-color-grade" className="text-[11px] text-[#888888]">
              Color Grade
            </label>
            <select
              id="inspector-color-grade"
              value={colorGrade}
              onChange={(e) => setColorGrade(e.target.value as ColorGradePreset)}
              className="w-full bg-[#0A0A0A] border border-[#262626] px-2 py-1 text-xs font-mono text-[#EDEDED] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="obsidian-amber">Obsidian Amber</option>
              <option value="nordic-cyan">Nordic Cyan</option>
              <option value="crimson-ash">Crimson Ash</option>
              <option value="monolith">Monolith</option>
            </select>
          </div>
          <SliderRow
            id="inspector-pulse-intensity"
            label="Soliton Pulse"
            value={pulseIntensity}
            min={0.0}
            max={1.5}
            step={0.05}
            decimals={2}
            onChange={setPulseIntensity}
          />
          <SliderRow
            id="inspector-iridescence"
            label="Spectral Iridescence"
            value={iridescence}
            min={0.0}
            max={1.5}
            step={0.05}
            decimals={2}
            onChange={setIridescence}
          />
        </div>

        {/* Camera Mode */}
        <div className="p-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            CAMERA
          </div>
          <div className="grid grid-cols-2 bg-[#0A0A0A] border border-[#222222] p-0.5">
            <button
              type="button"
              onClick={() => setCameraMode('auto')}
              aria-pressed={cameraMode === 'auto'}
              className={`py-1 text-[11px] font-mono transition-colors ${
                cameraMode === 'auto'
                  ? 'bg-[#EDEDED] text-[#050505] font-medium'
                  : 'text-[#888888] hover:text-[#EDEDED]'
              }`}
            >
              AUTO
            </button>
            <button
              type="button"
              onClick={() => setCameraMode('manual')}
              aria-pressed={cameraMode === 'manual'}
              className={`py-1 text-[11px] font-mono transition-colors ${
                cameraMode === 'manual'
                  ? 'bg-[#EDEDED] text-[#050505] font-medium'
                  : 'text-[#888888] hover:text-[#EDEDED]'
              }`}
            >
              MANUAL
            </button>
          </div>
          <SliderRow
            id="inspector-camera-zoom"
            label="Orbit Distance"
            value={cameraZoom}
            min={2.0}
            max={20.0}
            step={0.1}
            decimals={1}
            onChange={setCameraZoom}
          />
        </div>

        {/* Rig & Transform */}
        <div className="p-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            PROCEDURAL RIG
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="inspector-rig-type" className="text-[11px] text-[#888888]">
              Rig Topology
            </label>
            <select
              id="inspector-rig-type"
              value={rigType}
              onChange={(e) => setRigType(e.target.value as RigType)}
              className="w-full bg-[#0A0A0A] border border-[#262626] px-2 py-1 text-xs font-mono text-[#EDEDED] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="humanoid">Humanoid (14 Bones)</option>
              <option value="spider">Spider (18 Bones)</option>
              <option value="snake">Snake (14 Bones)</option>
            </select>
          </div>
          <SliderRow
            id="inspector-noise-scale"
            label="Spatial Harmonic"
            value={noiseScale}
            min={0.2}
            max={6.0}
            step={0.1}
            decimals={2}
            onChange={setNoiseScale}
          />
        </div>

        {/* XPBD & Solenoidal Curl Physics */}
        <div className="p-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            XPBD &amp; CURL SOLVER
          </div>
          <SliderRow
            id="inspector-curl-freq"
            label="Curl Frequency (∇×ψ)"
            value={curlFrequency}
            min={0.3}
            max={4.0}
            step={0.05}
            decimals={2}
            onChange={setCurlFrequency}
          />
          <SliderRow
            id="inspector-bending"
            label="Bending Stiffness"
            value={bendingStiffness}
            min={0.0}
            max={0.75}
            step={0.02}
            decimals={2}
            onChange={setBendingStiffness}
          />
          <SliderRow
            id="inspector-gravity"
            label="Gravity"
            value={gravity}
            min={-0.05}
            max={0.02}
            step={0.001}
            decimals={3}
            onChange={setGravity}
          />
          <SliderRow
            id="inspector-drag"
            label="Air Drag"
            value={drag}
            min={0.8}
            max={0.99}
            step={0.005}
            decimals={3}
            onChange={setDrag}
          />
          <SliderRow
            id="inspector-turbulence"
            label="Curl Advection"
            value={turbulence}
            min={0.0}
            max={0.05}
            step={0.001}
            decimals={3}
            onChange={setTurbulence}
          />
        </div>

        {/* Instancing */}
        <div className="p-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            INSTANCING
          </div>
          <SliderRow
            id="inspector-string-count"
            label="Fiber Strands"
            value={stringCount}
            min={300}
            max={3000}
            step={100}
            decimals={0}
            onChange={setStringCount}
          />
          <SliderRow
            id="inspector-thickness"
            label="Fiber Gauge"
            value={stringThickness}
            min={0.4}
            max={2.0}
            step={0.05}
            decimals={2}
            onChange={setStringThickness}
          />
        </div>

        {/* Spectral Optics & Filmic Grading */}
        <div className="p-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-[#555555] tracking-wider">
            FILMIC GRADING &amp; OPTICS
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-[#888888]">Tone Mapping Curve</span>
            <div className="grid grid-cols-2 bg-[#0A0A0A] border border-[#222222] p-0.5">
              <button
                type="button"
                onClick={() => setToneCurve('agx')}
                aria-pressed={toneCurve === 'agx'}
                className={`py-1 text-[10px] font-mono transition-colors ${
                  toneCurve === 'agx'
                    ? 'bg-[#EDEDED] text-[#050505] font-medium'
                    : 'text-[#888888] hover:text-[#EDEDED]'
                }`}
                data-testid="tone-agx-btn"
              >
                AgX FILMIC
              </button>
              <button
                type="button"
                onClick={() => setToneCurve('aces')}
                aria-pressed={toneCurve === 'aces'}
                className={`py-1 text-[10px] font-mono transition-colors ${
                  toneCurve === 'aces'
                    ? 'bg-[#EDEDED] text-[#050505] font-medium'
                    : 'text-[#888888] hover:text-[#EDEDED]'
                }`}
                data-testid="tone-aces-btn"
              >
                ACES
              </button>
            </div>
          </div>
          <ToggleRow
            label="Auto-Focus Core Lock"
            checked={autoFocusLock}
            onChange={setAutoFocusLock}
          />
          <SliderRow
            id="inspector-exposure"
            label="Tone Exposure"
            value={exposure}
            min={0.4}
            max={1.4}
            step={0.02}
            decimals={2}
            onChange={setExposure}
          />
          <SliderRow
            id="inspector-bloom-threshold"
            label="Bloom Threshold"
            value={bloomThreshold}
            min={0.2}
            max={1.2}
            step={0.02}
            decimals={2}
            onChange={setBloomThreshold}
          />
          <SliderRow
            id="inspector-bloom-strength"
            label="Bloom Strength"
            value={bloomStrength}
            min={0.0}
            max={2.0}
            step={0.05}
            decimals={2}
            onChange={setBloomStrength}
          />
          <SliderRow
            id="inspector-anamorphic"
            label="Anamorphic Glare"
            value={anamorphicStrength}
            min={0.0}
            max={1.2}
            step={0.05}
            decimals={2}
            onChange={setAnamorphicStrength}
          />
          <SliderRow
            id="inspector-vignette"
            label="Optical Vignette"
            value={vignetteStrength}
            min={0.0}
            max={1.0}
            step={0.02}
            decimals={2}
            onChange={setVignetteStrength}
          />
          <SliderRow
            id="inspector-aberration"
            label="Spectral Dispersion"
            value={chromaticAberration}
            min={0.0}
            max={0.008}
            step={0.0002}
            decimals={4}
            onChange={setChromaticAberration}
          />
          <SliderRow
            id="inspector-film-grain"
            label="Film Grain"
            value={filmGrain}
            min={0.0}
            max={0.1}
            step={0.005}
            decimals={3}
            onChange={setFilmGrain}
          />
          <SliderRow
            id="inspector-focus-distance"
            label="Bokeh Focus"
            value={focusDistance}
            min={2.0}
            max={20.0}
            step={0.5}
            decimals={1}
            onChange={setFocusDistance}
          />
          <SliderRow
            id="inspector-aperture"
            label="Bokeh Aperture"
            value={aperture}
            min={0.00001}
            max={0.0002}
            step={0.00001}
            decimals={5}
            onChange={setAperture}
          />
        </div>
      </div>
    </aside>
  );
};
