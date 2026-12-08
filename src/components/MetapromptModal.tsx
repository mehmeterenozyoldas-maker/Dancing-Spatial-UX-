import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { useSimStore } from '../store/useSimStore';

const PHD_VFX_METAPROMPT = `Architect NØDE 2035 at SIGGRAPH / PhD-research fidelity across continuum physics, physically-based fiber shading, volumetric containment architecture, and spectral optics:

1. SOLENOIDAL CURL-NOISE + VORTICITY CONFINEMENT & XPBD SOLVER
- Compute an incompressible 3D velocity field v = ∇ × ψ via central finite differences so ∇·v ≡ 0, amplified with Fedkiw-style vorticity confinement (v × curl) and GPU-instanced 3D curl flow shards orbiting the figure.
- Pair Follow-the-Leader mass-weighted Gauss-Seidel inextensibility (0.25/0.75 split, 12 passes) with 2-hop XPBD bending stiffness constraints and compute per-frame physical invariants: specific kinetic energy (E) and mean discrete Frenet curvature (κ).

2. ARTICULATED EXOSKELETON CORE & KAJIYA-KAY FIBER BRDF
- Anchor a sculpted obsidian-titanium Exoskeleton Core (beveled octagonal struts, glowing joint nodes, and rotating thoracic harmonic reactor crystal) inside 21,000 tapered cylinder instances shaded via dual-lobe Kajiya-Kay anisotropic speculars, Frenet curvature thin-film iridescence, and traveling Gaussian solitons.

3. 3-AXIS GYROSCOPE CAGE, VOLUMETRIC CONE & FRESNEL PLASMA SHOCKWAVE
- Frame the rig inside counter-rotating tilted containment gimbal rings with vernier ticks, an additive Fresnel-attenuated overhead volumetric light shaft, a dynamic under-stage bounce PointLight, an interferometer floor shader, and a 3D vertex-displaced Fresnel plasma shockwave sphere on click.

4. SPECTRAL ANAMORPHIC OPTICS & PHASE-SPACE OSCILLOSCOPE
- Chain EffectComposer -> RenderPass -> UnrealBloomPass -> BokehPass -> SpectralOpticsShader (anamorphic streaks + overhead light scatter + radial dispersion + grain + vignette) -> OutputPass() alongside a zero-allocation Canvas 2D Phase-Space Oscilloscope.`;

export const MetapromptModal: React.FC = () => {
  const isMetapromptOpen = useSimStore((s) => s.isMetapromptOpen);
  const setIsMetapromptOpen = useSimStore((s) => s.setIsMetapromptOpen);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isMetapromptOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMetapromptOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMetapromptOpen, setIsMetapromptOpen]);

  if (!isMetapromptOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PHD_VFX_METAPROMPT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={() => setIsMetapromptOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="NØDE 2035 PhD Architecture Metaprompt"
      data-testid="metaprompt-modal"
    >
      <div
        className="w-full max-w-2xl bg-[#111111] border border-[#262626] shadow-2xl flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#222222] bg-[#161616]">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-[#EDEDED]">
              NØDE 2035
            </span>
            <span className="text-[#444444]">·</span>
            <span className="font-mono text-[11px] text-[#F5A623]">
              COMPUTATIONAL VFX &amp; CONTINUUM PHYSICS METAPROMPT
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy Metaprompt"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#1A1A1A] hover:bg-[#242424] border border-[#2E2E2E] text-[11px] font-mono text-[#EDEDED] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
                  <span className="text-[#F5A623]">COPIED</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#888888]" aria-hidden="true" />
                  <span>COPY PROMPT</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsMetapromptOpen(false)}
              aria-label="Close specification modal"
              className="p-1 text-[#888888] hover:text-[#EDEDED] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-4 text-xs leading-relaxed text-[#CCCCCC]">
          <pre className="p-3.5 bg-[#0A0A0A] border border-[#222222] font-mono text-[11px] leading-relaxed text-[#EDEDED] whitespace-pre-wrap select-all">
            {PHD_VFX_METAPROMPT}
          </pre>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-[#0A0A0A] border border-[#222222]">
              <div className="font-mono text-[11px] text-[#F5A623] mb-1">
                01. ∇ × ψ SOLENOIDAL CURL + XPBD
              </div>
              <p className="text-[#888888]">
                Analytical central-difference curl ensures incompressible eddy
                trajectories paired with 2-hop XPBD bending compliance and live
                kinetic energy / Frenet curvature telemetry.
              </p>
            </div>

            <div className="p-3 bg-[#0A0A0A] border border-[#222222]">
              <div className="font-mono text-[11px] text-[#F5A623] mb-1">
                02. KAJIYA-KAY + INTERFEROMETER
              </div>
              <p className="text-[#888888]">
                Dual-lobe shifted tangent specular + thin-film curvature
                iridescence over a wave-equation interferometer floor and
                anamorphic streak post-FX.
              </p>
            </div>
          </div>

          <div className="border-t border-[#222222] pt-3 flex items-center justify-between text-[11px] font-mono text-[#888888]">
            <span>CLICK CANVAS: WAVE SHOCKWAVE</span>
            <span>HUD WAVEFORM: ENERGY (E) / CURVATURE (κ)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
