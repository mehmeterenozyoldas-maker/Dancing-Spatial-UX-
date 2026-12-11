export type AudioSourceMode = 'off' | 'synth' | 'upload';

export interface AudioTelemetry {
  bass: number;
  mid: number;
  high: number;
  energy: number;
  beatPulse: number;
  isActive: boolean;
}

export interface BeatDetectorState {
  rollingEnergy: number;
  cooldown: number;
  pulse: number;
}

export function createAudioTelemetry(): AudioTelemetry {
  return {
    bass: 0,
    mid: 0,
    high: 0,
    energy: 0,
    beatPulse: 0,
    isActive: false,
  };
}

export function createBeatDetectorState(): BeatDetectorState {
  return {
    rollingEnergy: 0.12,
    cooldown: 0,
    pulse: 0,
  };
}

/**
 * Pure adaptive spectral energy extractor & transient beat detector for deterministic testing
 * and zero-GC runtime FFT analysis.
 */
export function analyzeSpectrumBins(
  bins: Uint8Array,
  dt: number,
  detector: BeatDetectorState,
  out: AudioTelemetry
): void {
  const n = bins.length;
  if (n === 0) {
    out.bass = 0;
    out.mid = 0;
    out.high = 0;
    out.energy = 0;
    out.beatPulse = Math.max(0, detector.pulse - dt * 3.5);
    detector.pulse = out.beatPulse;
    return;
  }

  // Split FFT bins into sub-bass (0..12%), mid (12%..48%), high (48%..95%)
  const bassEnd = Math.max(1, Math.floor(n * 0.12));
  const midEnd = Math.max(bassEnd + 1, Math.floor(n * 0.48));
  const highEnd = Math.max(midEnd + 1, Math.floor(n * 0.95));

  let bassSum = 0;
  for (let i = 0; i < bassEnd; i++) bassSum += bins[i];
  let midSum = 0;
  for (let i = bassEnd; i < midEnd; i++) midSum += bins[i];
  let highSum = 0;
  for (let i = midEnd; i < highEnd; i++) highSum += bins[i];

  const rawBass = bassSum / (bassEnd * 255);
  const rawMid = midSum / ((midEnd - bassEnd) * 255);
  const rawHigh = highSum / ((highEnd - midEnd) * 255);
  const rawEnergy = rawBass * 0.52 + rawMid * 0.33 + rawHigh * 0.15;

  const smooth = 1 - Math.exp(-16 * Math.max(0.001, dt));
  out.bass += (rawBass - out.bass) * smooth;
  out.mid += (rawMid - out.mid) * smooth;
  out.high += (rawHigh - out.high) * smooth;
  out.energy += (rawEnergy - out.energy) * smooth;

  detector.cooldown = Math.max(0, detector.cooldown - dt);
  const threshold = Math.max(0.14, detector.rollingEnergy * 1.28);
  if (rawBass > threshold && detector.cooldown <= 0) {
    detector.pulse = 1.0;
    detector.cooldown = 0.22; // prevent double triggers inside ~220ms
  } else {
    detector.pulse = Math.max(0, detector.pulse - dt * 3.2);
  }
  detector.rollingEnergy += (rawBass - detector.rollingEnergy) * Math.min(1, dt * 2.5);
  out.beatPulse = detector.pulse;
  out.isActive = true;
}

// Minor pentatonic bassline frequencies in Hz for procedural Scandinavian dark-synth groove
const SYNTH_BASS_NOTES = [55.0, 55.0, 65.41, 73.42, 82.41, 65.41, 98.0, 73.42];
const SYNTH_ARP_NOTES = [220.0, 261.63, 329.63, 392.0, 440.0, 329.63, 293.66, 261.63];

/**
 * Self-contained Web Audio API Studio Engine supporting:
 * 1. Procedural BPM-locked dark ambient synth groove (sub-kick, crisp hats, FM pulse, sub bass)
 * 2. Uploaded local audio file decoding + playback with live FFT spectrum analysis
 */
class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private bins: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private objectUrl: string | null = null;

  private mode: AudioSourceMode = 'off';
  private muted = false;
  private gainLevel = 0.72;
  private bpm = 120;
  private isPlaying = true;

  private stepTimer: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private synthBeatEnvelope = 0;
  private synthHatEnvelope = 0;

  private detector = createBeatDetectorState();
  public telemetry: AudioTelemetry = createAudioTelemetry();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.75;
      this.bins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.gain.value = this.muted ? 0 : this.gainLevel;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay restriction until explicit gesture
      });
    }
    return this.ctx;
  }

  public setMode(mode: AudioSourceMode): void {
    if (this.mode === mode) return;
    this.mode = mode;

    if (mode === 'off') {
      this.stopSynthScheduler();
      if (this.audioEl && !this.audioEl.paused) {
        this.audioEl.pause();
      }
      this.telemetry.isActive = false;
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (mode === 'synth') {
      if (this.audioEl && !this.audioEl.paused) {
        this.audioEl.pause();
      }
      this.startSynthScheduler();
    } else if (mode === 'upload') {
      this.stopSynthScheduler();
      if (this.audioEl && this.isPlaying) {
        void this.audioEl.play().catch(() => {
          // Wait for explicit interaction if blocked
        });
      }
    }
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (this.mode === 'upload' && this.audioEl) {
      if (playing) {
        void this.ctx?.resume().catch(() => {});
        void this.audioEl.play().catch(() => {});
      } else {
        this.audioEl.pause();
      }
    }
    if (this.mode === 'synth') {
      if (playing) {
        void this.ctx?.resume().catch(() => {});
        this.startSynthScheduler();
      } else {
        this.stopSynthScheduler();
      }
    }
  }

  public setBpm(bpm: number): void {
    this.bpm = Math.max(40, Math.min(200, bpm));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.gainLevel,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public setGain(gain: number): void {
    this.gainLevel = Math.max(0, Math.min(1, gain));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(
        this.gainLevel,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public async loadFile(file: File): Promise<string> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      throw new Error('Web Audio API is unavailable in this browser');
    }

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    const nextUrl = URL.createObjectURL(file);
    this.objectUrl = nextUrl;

    if (!this.audioEl) {
      const el = new Audio();
      el.loop = true;
      el.crossOrigin = 'anonymous';
      this.audioEl = el;
      this.mediaSource = ctx.createMediaElementSource(el);
      this.mediaSource.connect(this.masterGain);
    }

    this.audioEl.src = nextUrl;
    this.audioEl.load();
    this.mode = 'upload';
    this.stopSynthScheduler();
    if (this.isPlaying) {
      await this.audioEl.play().catch(() => {});
    }
    return file.name;
  }

  private startSynthScheduler(): void {
    if (this.stepTimer !== null || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || !this.isPlaying || this.mode !== 'synth') return;
      const lookahead = 0.12;
      const stepDuration = 60 / this.bpm / 4; // 16th-note resolution
      while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
        this.scheduleSynthStep(this.currentStep, this.nextNoteTime);
        this.nextNoteTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 16;
      }
    }, 25);
  }

  private stopSynthScheduler(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private scheduleSynthStep(step: number, time: number): void {
    if (!this.ctx || !this.masterGain) return;

    // 4-on-the-floor deep sub kick (steps 0, 4, 8, 12) + syncopated ghost on step 14
    if (step % 4 === 0 || step === 14) {
      const isGhost = step === 14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isGhost ? 95 : 132, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);

      gain.gain.setValueAtTime(isGhost ? 0.25 : 0.65, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.3);
      if (!isGhost) this.synthBeatEnvelope = 1.0;
    }

    // Crisp offbeat hi-hat noise burst (steps 2, 6, 10, 14 + subtle 16ths)
    if (step % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(step % 4 === 2 ? 6400 : 4200, time);
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, time);

      const amp = step % 4 === 2 ? 0.14 : 0.045;
      gain.gain.setValueAtTime(amp, time);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.055);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.06);
      this.synthHatEnvelope = step % 4 === 2 ? 0.85 : 0.35;
    }

    // Sub bass & harmonic Nordic synth pulse
    if (step % 2 === 0) {
      const idx = (step / 2) % SYNTH_BASS_NOTES.length;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(SYNTH_BASS_NOTES[idx], time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(step % 4 === 0 ? 440 : 260, time);

      gain.gain.setValueAtTime(0.16, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.24);
    }

    if (step === 0 || step === 6 || step === 10) {
      const note = SYNTH_ARP_NOTES[step % SYNTH_ARP_NOTES.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, time);
      gain.gain.setValueAtTime(0.09, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.36);
    }
  }

  /**
   * Samples live FFT bins + synth envelope into `this.telemetry` without allocations.
   */
  public stepTelemetry(dt: number, time: number): AudioTelemetry {
    if (this.mode === 'off') {
      const decay = Math.max(0, 1 - dt * 5);
      this.telemetry.bass *= decay;
      this.telemetry.mid *= decay;
      this.telemetry.high *= decay;
      this.telemetry.energy *= decay;
      this.telemetry.beatPulse *= decay;
      this.telemetry.isActive = false;
      return this.telemetry;
    }

    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.bins);
      analyzeSpectrumBins(this.bins, dt, this.detector, this.telemetry);
    }

    // Supplement synth telemetry cleanly when muted or running in headless software environments
    if (this.mode === 'synth' && this.isPlaying) {
      this.synthBeatEnvelope = Math.max(0, this.synthBeatEnvelope - dt * 3.4);
      this.synthHatEnvelope = Math.max(0, this.synthHatEnvelope - dt * 6.0);
      const beatHz = this.bpm / 60;
      const beatPhase = (time * beatHz) % 1;
      const fallbackBeat = Math.pow(0.5 + 0.5 * Math.cos(beatPhase * Math.PI * 2), 3.0);
      const offPhase = ((time * beatHz + 0.5) % 1);
      const fallbackHat = Math.pow(0.5 + 0.5 * Math.cos(offPhase * Math.PI * 2), 4.0);

      const envBass = Math.max(this.synthBeatEnvelope, fallbackBeat * 0.72);
      const envMid = 0.25 + 0.45 * fallbackBeat;
      const envHigh = Math.max(this.synthHatEnvelope, fallbackHat * 0.55);

      this.telemetry.bass = Math.max(this.telemetry.bass, envBass);
      this.telemetry.mid = Math.max(this.telemetry.mid, envMid);
      this.telemetry.high = Math.max(this.telemetry.high, envHigh);
      this.telemetry.energy = Math.max(
        this.telemetry.energy,
        envBass * 0.5 + envMid * 0.32 + envHigh * 0.18
      );
      this.telemetry.beatPulse = Math.max(this.telemetry.beatPulse, fallbackBeat);
      this.telemetry.isActive = true;
    }

    return this.telemetry;
  }

  public dispose(): void {
    this.stopSynthScheduler();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

export const studioAudioEngine = new StudioAudioEngine();
