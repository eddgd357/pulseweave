import { expandTrackNotes } from '@/core/arpeggiator';
import { synthesizeDrumHit } from '@/core/dsp/drums';
import { midiToFreq } from '@/core/theory';
import type {
  AudioAnalysisData,
  DrumVoiceId,
  FxRackConfig,
  MidiNote,
  SongProject,
  SongSection,
  SynthPatch,
  SynthTrack,
  Waveform,
} from '@/core/types';

const SCHEDULER_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const INITIAL_START_OFFSET_SEC = 0.04;
const MAX_ACTIVE_VOICES = 48;
const MAX_DRUM_CACHE_ENTRIES = 64;
const WAVEFORM_SIZE = 256;
const SPECTRUM_SIZE = 64;
const ANALYSER_FFT_SIZE = 256;
const SMOOTH_TIME_CONSTANT = 0.015;
const SUPERSAW_DETUNE_CENTS = [-24, -11, 0, 11, 24] as const;

interface TrackBus {
  seqGate: GainNode;
  volumeGain: GainNode;
  panner: StereoPannerNode;
  delaySend?: GainNode;
  reverbSend?: GainNode;
}

interface ActiveVoice {
  id: number;
  trackId: string;
  pitch: number;
  liveKey: string | null;
  startedAt: number;
  released: boolean;
  ampGain: GainNode;
  filter: BiquadFilterNode;
  baseCutoff: number;
  ampRelease: number;
  filterRelease: number;
  stopSources: (stopAt: number) => void;
  disconnectAll: () => void;
  cleanupTimer: number | null;
}

interface ScheduledStepEvent {
  step: number;
  sectionIndex: number;
  time: number;
}

interface ExpandedTrackNotesCacheEntry {
  trackRef: SynthTrack;
  notesRef: MidiNote[];
  arpRef: SynthTrack['arp'];
  totalSteps: number;
  expanded: MidiNote[];
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return value < min ? min : value > max ? max : value;
}

function mapOscType(waveform: Waveform): OscillatorType {
  switch (waveform) {
    case 'saw':
    case 'supersaw':
      return 'sawtooth';
    case 'sine':
    case 'triangle':
    case 'square':
      return waveform;
  }
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function buildSoftClipCurve(amount: number, length = 4096): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(length * Float32Array.BYTES_PER_ELEMENT));
  const drive = 1 + clamp(amount, 0, 1) * 14;
  const norm = Math.tanh(drive);
  // Gentle makeup attenuation so increasing drive adds warmth without excessive level jump.
  const compensation = 1 / (1 + clamp(amount, 0, 1) * 0.45);
  for (let i = 0; i < length; i++) {
    const x = (i * 2) / (length - 1) - 1;
    curve[i] = (Math.tanh(drive * x) / norm) * compensation;
  }
  return curve;
}

function buildReverbImpulse(
  ctx: AudioContext,
  size: number,
  damping: number,
): AudioBuffer {
  const clampedSize = clamp(size, 0.2, 1.0);
  const clampedDamping = clamp(damping, 0, 0.95);
  const durationSec = 0.55 + clampedSize * 2.65;
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.max(1024, Math.floor(durationSec * sampleRate));
  const buffer = ctx.createBuffer(2, frameCount, sampleRate);

  const decayExponent = 2.4 + (1 - clampedSize) * 2.8;
  const lpCoeffBase = 0.12 + clampedDamping * 0.82;
  const fadeInSamples = Math.max(1, Math.floor(sampleRate * 0.006));

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    const rand = createSeededRng(ch === 0 ? 0x51a7c3d1 : 0x9b2f4e17);
    let lpState = 0;

    for (let i = 0; i < frameCount; i++) {
      const progress = i / frameCount;
      const env = Math.pow(1 - progress, decayExponent);
      const white = rand() * 2 - 1;
      // Progressively soften high frequencies over the tail for natural damping.
      const dampCoeff = clamp(lpCoeffBase * (0.45 + 0.55 * progress), 0.02, 0.96);
      lpState = lpState * dampCoeff + white * (1 - dampCoeff);
      const fadeIn = i < fadeInSamples ? i / fadeInSamples : 1;
      data[i] = lpState * env * fadeIn;
    }

    // Add sparse early reflections for spatial width and definition.
    const taps = [0.011, 0.019, 0.027, 0.039, 0.053, 0.071];
    for (let t = 0; t < taps.length; t++) {
      const offset = ch === 0 ? 0 : 0.0028 * (t % 2 === 0 ? 1 : -0.6);
      const idx = Math.floor((taps[t] * (0.65 + clampedSize * 0.7) + offset) * sampleRate);
      if (idx > 0 && idx < frameCount) {
        const polarity = (t + ch) % 2 === 0 ? 1 : -1;
        data[idx] += polarity * (0.38 - t * 0.045);
      }
    }

    // Normalize RMS energy so adjusting room size or damping preserves consistent wetness.
    let sumSq = 0;
    for (let i = 0; i < frameCount; i++) {
      sumSq += data[i] * data[i];
    }
    const rms = Math.sqrt(sumSq / frameCount);
    const targetRms = 0.075;
    const scale = rms > 1e-6 ? Math.min(2.2, targetRms / rms) : 1;
    for (let i = 0; i < frameCount; i++) {
      data[i] = clamp(data[i] * scale, -0.98, 0.98);
    }
  }

  return buffer;
}

export class RealtimeAudioEngine {
  private ctx: AudioContext | null = null;
  private project: SongProject | null = null;
  private disposed = false;

  // Audio graph nodes (created lazily with AudioContext)
  private synthDrySum: GainNode | null = null;
  private drumDrySum: GainNode | null = null;
  private delaySendBus: GainNode | null = null;
  private reverbSendBus: GainNode | null = null;

  private delayLeft: DelayNode | null = null;
  private delayRight: DelayNode | null = null;
  private delayFbLeft: GainNode | null = null;
  private delayFbRight: GainNode | null = null;
  private delayWetGain: GainNode | null = null;

  private reverbConvolver: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private lastReverbKey = '';

  private chorusDryGain: GainNode | null = null;
  private chorusWetGain: GainNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusDepthL: GainNode | null = null;
  private chorusDepthR: GainNode | null = null;

  private driveDryGain: GainNode | null = null;
  private driveWetGain: GainNode | null = null;
  private driveShaper: WaveShaperNode | null = null;
  private lastDriveKey = '';

  private limiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;

  // Per-track mixer buses
  private synthBuses = new Map<string, TrackBus>();
  private drumBuses = new Map<DrumVoiceId, TrackBus>();
  private lastTrackPitch = new Map<string, number>();

  // Caches
  private drumBufferCache = new Map<string, AudioBuffer>();
  private pulseWaveCache = new Map<string, PeriodicWave>();
  private expandedNotesCache = new Map<string, ExpandedTrackNotesCacheEntry>();
  private noiseBuffer: AudioBuffer | null = null;

  // Voices
  private nextVoiceId = 1;
  private activeVoices = new Set<ActiveVoice>();
  private liveVoices = new Map<string, ActiveVoice>();

  // Lookahead scheduler state
  private playing = false;
  private currentStep = 0;
  private nextNoteTime = 0;
  private schedulerTimer: number | null = null;
  private rafId: number | null = null;
  private stepEvents: ScheduledStepEvent[] = [];
  private lastEmittedStep = -1;
  private onStepChange: ((step: number) => void) | null = null;

  // Arrangement mode state
  private arrangementMode = false;
  private currentSectionIndex = 0;
  private currentSectionRepeat = 0;
  private lastEmittedSectionIndex = -1;
  private onSectionChange: ((sectionIndex: number) => void) | null = null;

  // MIDI state
  private midiAccess: MIDIAccess | null = null;
  private midiNoteCallback: ((pitch: number, velocity: number, on: boolean) => void) | null = null;

  // Pre-allocated analysis buffers
  private readonly timeDataL = new Float32Array(WAVEFORM_SIZE);
  private readonly timeDataR = new Float32Array(WAVEFORM_SIZE);
  private readonly freqDataL = new Uint8Array(ANALYSER_FFT_SIZE / 2);
  private readonly freqDataR = new Uint8Array(ANALYSER_FFT_SIZE / 2);
  private readonly outWaveform = new Float32Array(WAVEFORM_SIZE);
  private readonly outSpectrum = new Uint8Array(SPECTRUM_SIZE);
  private idlePhase = 0;
  private peakHoldL = 0;
  private peakHoldR = 0;

  constructor() {
    // AudioContext is created lazily on the first user gesture to honor browser autoplay policy.
  }

  public setProject(project: SongProject): void {
    this.project = project;
    this.expandedNotesCache.clear();
    if (this.ctx && !this.disposed) {
      this.syncTrackBuses(this.ctx, project, false);
      this.applyFxConfig(this.ctx, project, false);
    }
  }

  public setOnStepChange(cb: ((step: number) => void) | null): void {
    this.onStepChange = cb;
  }

  public setArrangementMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.arrangementMode === next) return;
    this.arrangementMode = next;
    this.currentSectionIndex = 0;
    this.currentSectionRepeat = 0;
    this.lastEmittedSectionIndex = -1;
    if (next) {
      this.onSectionChange?.(0);
    }
  }

  public setOnSectionChange(cb: ((sectionIndex: number) => void) | null): void {
    this.onSectionChange = cb;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public async play(): Promise<void> {
    if (this.disposed || this.playing) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume rejection if triggered outside a user gesture.
      }
    }

    if (this.disposed || !this.project) return;

    this.expandedNotesCache.clear();
    this.syncTrackBuses(ctx, this.project, true);
    this.applyFxConfig(ctx, this.project, true);

    this.playing = true;
    this.currentStep = 0;
    this.currentSectionIndex = 0;
    this.currentSectionRepeat = 0;
    this.stepEvents.length = 0;
    this.lastEmittedStep = -1;
    this.lastEmittedSectionIndex = -1;
    this.nextNoteTime = ctx.currentTime + INITIAL_START_OFFSET_SEC;

    this.scheduleAhead();
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
      this.flushStepEvents();
    }, SCHEDULER_INTERVAL_MS);

    this.startUiLoop();
  }

  public stop(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.playing = false;
    this.stepEvents.length = 0;
    this.currentStep = 0;
    this.currentSectionIndex = 0;
    this.currentSectionRepeat = 0;
    this.lastEmittedStep = -1;
    this.lastEmittedSectionIndex = -1;

    if (this.ctx) {
      const now = this.ctx.currentTime;
      // Release all sounding voices smoothly to prevent clicks or hanging notes.
      for (const voice of Array.from(this.activeVoices)) {
        this.releaseVoice(voice, now, Math.min(voice.ampRelease, 0.08));
      }
      this.liveVoices.clear();
    }

    this.onStepChange?.(0);
    this.onSectionChange?.(0);
  }

  public triggerLiveNote(trackId: string, midiPitch: number, velocity = 0.85): void {
    if (this.disposed || !this.project) return;
    const track = this.project.synthTracks.find((t) => t.id === trackId);
    if (!track) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    this.syncTrackBuses(ctx, this.project, false);
    this.applyFxConfig(ctx, this.project, false);

    const clampedPitch = clamp(Math.round(midiPitch), 12, 108);
    const liveKey = `${trackId}:${clampedPitch}`;
    const existing = this.liveVoices.get(liveKey);
    if (existing) {
      this.releaseVoice(existing, ctx.currentTime, 0.02);
      this.liveVoices.delete(liveKey);
    }

    const startTime = ctx.currentTime + 0.004;
    const voice = this.startSynthVoice(
      ctx,
      track,
      clampedPitch,
      clamp(velocity, 0.05, 1.0),
      startTime,
      null,
      true,
      liveKey,
    );
    if (voice) {
      this.liveVoices.set(liveKey, voice);
    }
  }

  public releaseLiveNote(trackId: string, midiPitch: number): void {
    const clampedPitch = clamp(Math.round(midiPitch), 12, 108);
    const liveKey = `${trackId}:${clampedPitch}`;
    const voice = this.liveVoices.get(liveKey);
    if (!voice || !this.ctx) return;

    this.liveVoices.delete(liveKey);
    this.releaseVoice(voice, this.ctx.currentTime);
  }

  public triggerChord(trackId: string, pitches: number[], velocity = 0.85): void {
    if (this.disposed || !this.project || pitches.length === 0) return;
    const track = this.project.synthTracks.find((t) => t.id === trackId);
    if (!track) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    this.syncTrackBuses(ctx, this.project, false);
    this.applyFxConfig(ctx, this.project, false);

    const uniquePitches: number[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < pitches.length; i++) {
      const clampedPitch = clamp(Math.round(pitches[i]), 12, 108);
      if (!seen.has(clampedPitch)) {
        seen.add(clampedPitch);
        uniquePitches.push(clampedPitch);
      }
    }
    if (uniquePitches.length === 0) return;

    const polyCompensation =
      uniquePitches.length > 1 ? Math.min(1, 1 / Math.sqrt(uniquePitches.length * 0.55)) : 1;
    const scaledVelocity = clamp(clamp(velocity, 0.05, 1.0) * polyCompensation, 0.05, 1.0);
    const now = ctx.currentTime;
    const startTime = now + 0.004;

    for (let i = 0; i < uniquePitches.length; i++) {
      const pitch = uniquePitches[i];
      const liveKey = `${trackId}:${pitch}`;
      const existing = this.liveVoices.get(liveKey);
      if (existing) {
        this.releaseVoice(existing, now, 0.02);
        this.liveVoices.delete(liveKey);
      }

      const voice = this.startSynthVoice(
        ctx,
        track,
        pitch,
        scaledVelocity,
        startTime,
        null,
        true,
        liveKey,
        1.0,
        false,
      );
      if (voice) {
        this.liveVoices.set(liveKey, voice);
      }
    }
  }

  public releaseChord(trackId: string, pitches: number[]): void {
    if (pitches.length === 0) return;
    for (let i = 0; i < pitches.length; i++) {
      this.releaseLiveNote(trackId, pitches[i]);
    }
  }

  public previewDrum(voice: DrumVoiceId, velocity = 0.9): void {
    if (this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    if (this.project) {
      this.syncTrackBuses(ctx, this.project, false);
      this.applyFxConfig(ctx, this.project, false);
    }

    const track = this.project?.drumTracks.find((d) => d.id === voice);
    const tuning = track?.tuning ?? 1.0;
    const decay = track?.decay ?? 1.0;
    this.scheduleDrumHit(
      ctx,
      voice,
      tuning,
      decay,
      clamp(velocity, 0.05, 1.0),
      ctx.currentTime + 0.004,
      true,
    );
  }

  public async enableMidiInput(
    onNote: (pitch: number, velocity: number, on: boolean) => void,
  ): Promise<{ ok: boolean; deviceCount: number; error?: string }> {
    this.midiNoteCallback = onNote;
    if (typeof navigator === 'undefined') {
      return { ok: false, deviceCount: 0, error: 'Web MIDI API is unavailable outside a browser.' };
    }

    if (typeof navigator.requestMIDIAccess !== 'function') {
      return { ok: false, deviceCount: 0, error: 'Web MIDI API is not supported in this browser.' };
    }

    try {
      if (!this.midiAccess) {
        this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
        this.midiAccess.onstatechange = () => {
          this.bindMidiInputs();
        };
      }
      const count = this.bindMidiInputs();
      return { ok: true, deviceCount: count };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to access MIDI devices.';
      return { ok: false, deviceCount: 0, error: message };
    }
  }

  public getAnalysisData(): AudioAnalysisData {
    let hasLiveSignal = false;

    if (this.ctx && this.ctx.state === 'running' && this.analyserL && this.analyserR) {
      this.analyserL.getFloatTimeDomainData(this.timeDataL);
      this.analyserR.getFloatTimeDomainData(this.timeDataR);
      this.analyserL.getByteFrequencyData(this.freqDataL);
      this.analyserR.getByteFrequencyData(this.freqDataR);

      let maxL = 0;
      let maxR = 0;
      for (let i = 0; i < WAVEFORM_SIZE; i++) {
        const l = this.timeDataL[i];
        const r = this.timeDataR[i];
        const absL = Math.abs(l);
        const absR = Math.abs(r);
        if (absL > maxL) maxL = absL;
        if (absR > maxR) maxR = absR;
        this.outWaveform[i] = clamp((l + r) * 0.5, -1, 1);
      }

      let maxSpec = 0;
      const binCount = this.freqDataL.length;
      const binsPerBar = binCount / SPECTRUM_SIZE;
      for (let i = 0; i < SPECTRUM_SIZE; i++) {
        const start = Math.floor(i * binsPerBar);
        const end = Math.max(start + 1, Math.min(binCount, Math.floor((i + 1) * binsPerBar)));
        let sum = 0;
        let peak = 0;
        for (let b = start; b < end; b++) {
          const val = (this.freqDataL[b] + this.freqDataR[b]) * 0.5;
          sum += val;
          if (val > peak) peak = val;
        }
        const blended = Math.round((sum / (end - start)) * 0.6 + peak * 0.4);
        this.outSpectrum[i] = blended > 255 ? 255 : blended;
        if (blended > maxSpec) maxSpec = blended;
      }

      if (this.playing || this.activeVoices.size > 0 || maxL > 0.0025 || maxR > 0.0025 || maxSpec > 2) {
        hasLiveSignal = true;
        this.peakHoldL = Math.max(clamp(maxL, 0, 1), this.peakHoldL * 0.86);
        this.peakHoldR = Math.max(clamp(maxR, 0, 1), this.peakHoldR * 0.86);
        return {
          waveform: this.outWaveform,
          spectrum: this.outSpectrum,
          leftPeak: this.peakHoldL,
          rightPeak: this.peakHoldR,
        };
      }
    }

    if (!hasLiveSignal) {
      this.idlePhase += 0.032;
      const breathe = 0.5 + 0.5 * Math.sin(this.idlePhase * 0.7);
      const amp = 0.045 + breathe * 0.035;

      for (let i = 0; i < WAVEFORM_SIZE; i++) {
        const t = i / WAVEFORM_SIZE;
        const windowEnv = 0.35 + 0.65 * Math.sin(t * Math.PI);
        const wave =
          Math.sin(t * Math.PI * 4 + this.idlePhase) * 0.65 +
          Math.sin(t * Math.PI * 9 - this.idlePhase * 1.45) * 0.25 +
          Math.sin(t * Math.PI * 16 + this.idlePhase * 0.6) * 0.1;
        this.outWaveform[i] = wave * amp * windowEnv;
      }

      for (let i = 0; i < SPECTRUM_SIZE; i++) {
        const x = i / (SPECTRUM_SIZE - 1);
        const arch = Math.exp(-Math.pow((x - 0.24) / 0.28, 2));
        const shimmer = 0.65 + 0.35 * Math.sin(i * 0.42 - this.idlePhase * 1.8);
        const value = Math.round((4 + arch * (16 + breathe * 12)) * shimmer);
        this.outSpectrum[i] = value < 0 ? 0 : value > 255 ? 255 : value;
      }

      this.peakHoldL *= 0.8;
      this.peakHoldR *= 0.8;
      if (this.peakHoldL < 0.002) this.peakHoldL = 0;
      if (this.peakHoldR < 0.002) this.peakHoldR = 0;
    }

    return {
      waveform: this.outWaveform,
      spectrum: this.outSpectrum,
      leftPeak: this.peakHoldL,
      rightPeak: this.peakHoldR,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.stop();
    this.onStepChange = null;
    this.onSectionChange = null;
    this.midiNoteCallback = null;

    if (this.midiAccess) {
      this.midiAccess.onstatechange = null;
      this.midiAccess.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
      this.midiAccess = null;
    }

    for (const voice of Array.from(this.activeVoices)) {
      if (voice.cleanupTimer !== null) {
        window.clearTimeout(voice.cleanupTimer);
        voice.cleanupTimer = null;
      }
      try {
        voice.stopSources(0);
      } catch {
        // Ignore already-stopped nodes.
      }
      voice.disconnectAll();
    }
    this.activeVoices.clear();
    this.liveVoices.clear();

    if (this.chorusLfo) {
      try {
        this.chorusLfo.stop();
      } catch {
        // Ignore stop errors during teardown.
      }
      this.chorusLfo.disconnect();
      this.chorusLfo = null;
    }

    this.synthBuses.forEach((bus) => this.disconnectTrackBus(bus));
    this.synthBuses.clear();
    this.drumBuses.forEach((bus) => this.disconnectTrackBus(bus));
    this.drumBuses.clear();

    this.drumBufferCache.clear();
    this.pulseWaveCache.clear();
    this.expandedNotesCache.clear();
    this.lastTrackPitch.clear();
    this.noiseBuffer = null;

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      void ctxToClose.close().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.buildMasterGraph(ctx);

    if (this.project) {
      this.syncTrackBuses(ctx, this.project, true);
      this.applyFxConfig(ctx, this.project, true);
    }

    return ctx;
  }

  private buildMasterGraph(ctx: AudioContext): void {
    const synthDrySum = ctx.createGain();
    const drumDrySum = ctx.createGain();
    const dryMixBus = ctx.createGain();
    const delaySendBus = ctx.createGain();
    const reverbSendBus = ctx.createGain();

    synthDrySum.gain.value = 1;
    drumDrySum.gain.value = 1;
    dryMixBus.gain.value = 1;
    delaySendBus.gain.value = 1;
    reverbSendBus.gain.value = 1;

    synthDrySum.connect(dryMixBus);
    drumDrySum.connect(dryMixBus);

    // Tempo-synced stereo ping-pong feedback delay
    const delayPreFilter = ctx.createBiquadFilter();
    delayPreFilter.type = 'lowpass';
    delayPreFilter.frequency.value = 5400;
    delayPreFilter.Q.value = 0.7;

    const delayLeft = ctx.createDelay(2.0);
    const delayRight = ctx.createDelay(2.0);
    delayLeft.delayTime.value = 0.375;
    delayRight.delayTime.value = 0.375;

    const delayDampL = ctx.createBiquadFilter();
    delayDampL.type = 'lowpass';
    delayDampL.frequency.value = 4200;

    const delayDampR = ctx.createBiquadFilter();
    delayDampR.type = 'lowpass';
    delayDampR.frequency.value = 4200;

    const delayFbLeft = ctx.createGain();
    const delayFbRight = ctx.createGain();
    delayFbLeft.gain.value = 0.35;
    delayFbRight.gain.value = 0.35;

    const delayPanL = ctx.createStereoPanner();
    const delayPanR = ctx.createStereoPanner();
    delayPanL.pan.value = -0.65;
    delayPanR.pan.value = 0.65;

    const delayWetGain = ctx.createGain();
    delayWetGain.gain.value = 0;

    delaySendBus.connect(delayPreFilter);
    delayPreFilter.connect(delayLeft);
    delayLeft.connect(delayDampL);
    delayDampL.connect(delayFbLeft);
    delayFbLeft.connect(delayRight);
    delayRight.connect(delayDampR);
    delayDampR.connect(delayFbRight);
    delayFbRight.connect(delayLeft);
    delayLeft.connect(delayPanL);
    delayRight.connect(delayPanR);
    delayPanL.connect(delayWetGain);
    delayPanR.connect(delayWetGain);

    // Algorithmic stereo convolution reverb
    const reverbConvolver = ctx.createConvolver();
    reverbConvolver.normalize = false;
    reverbConvolver.buffer = buildReverbImpulse(ctx, 0.55, 0.45);
    this.lastReverbKey = '0.55|0.45';

    const reverbWetGain = ctx.createGain();
    reverbWetGain.gain.value = 0;

    reverbSendBus.connect(reverbConvolver);
    reverbConvolver.connect(reverbWetGain);

    // Subtle stereo chorus on the dry mix bus
    const chorusDryGain = ctx.createGain();
    const chorusWetGain = ctx.createGain();
    chorusDryGain.gain.value = 1;
    chorusWetGain.gain.value = 0;

    const chorusDelayL = ctx.createDelay(0.1);
    const chorusDelayR = ctx.createDelay(0.1);
    chorusDelayL.delayTime.value = 0.018;
    chorusDelayR.delayTime.value = 0.025;

    const chorusPanL = ctx.createStereoPanner();
    const chorusPanR = ctx.createStereoPanner();
    chorusPanL.pan.value = -0.7;
    chorusPanR.pan.value = 0.7;

    const chorusLfo = ctx.createOscillator();
    chorusLfo.type = 'sine';
    chorusLfo.frequency.value = 0.8;
    const chorusDepthL = ctx.createGain();
    const chorusDepthR = ctx.createGain();
    chorusDepthL.gain.value = 0;
    chorusDepthR.gain.value = 0;

    chorusLfo.connect(chorusDepthL);
    chorusLfo.connect(chorusDepthR);
    chorusDepthL.connect(chorusDelayL.delayTime);
    chorusDepthR.connect(chorusDelayR.delayTime);
    chorusLfo.start();

    const preDriveBus = ctx.createGain();
    preDriveBus.gain.value = 1;

    dryMixBus.connect(chorusDryGain);
    dryMixBus.connect(chorusDelayL);
    dryMixBus.connect(chorusDelayR);
    chorusDelayL.connect(chorusPanL);
    chorusDelayR.connect(chorusPanR);
    chorusPanL.connect(chorusWetGain);
    chorusPanR.connect(chorusWetGain);

    chorusDryGain.connect(preDriveBus);
    chorusWetGain.connect(preDriveBus);
    delayWetGain.connect(preDriveBus);
    reverbWetGain.connect(preDriveBus);

    // Soft-clip saturation drive stage with click-free dry/wet bypass
    const driveDryGain = ctx.createGain();
    const driveWetGain = ctx.createGain();
    driveDryGain.gain.value = 1;
    driveWetGain.gain.value = 0;

    const driveShaper = ctx.createWaveShaper();
    driveShaper.oversample = '2x';
    driveShaper.curve = buildSoftClipCurve(0.2);
    this.lastDriveKey = '0.20';

    const postDriveBus = ctx.createGain();
    postDriveBus.gain.value = 1;

    preDriveBus.connect(driveDryGain);
    preDriveBus.connect(driveShaper);
    driveShaper.connect(driveWetGain);
    driveDryGain.connect(postDriveBus);
    driveWetGain.connect(postDriveBus);

    // Master brickwall-style limiter
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;

    // Master gain and stereo analysers
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.85;
    masterGain.channelCount = 2;
    masterGain.channelCountMode = 'explicit';

    const splitter = ctx.createChannelSplitter(2);
    const analyserL = ctx.createAnalyser();
    const analyserR = ctx.createAnalyser();
    analyserL.fftSize = ANALYSER_FFT_SIZE;
    analyserR.fftSize = ANALYSER_FFT_SIZE;
    analyserL.smoothingTimeConstant = 0.78;
    analyserR.smoothingTimeConstant = 0.78;

    postDriveBus.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(ctx.destination);
    masterGain.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);

    this.synthDrySum = synthDrySum;
    this.drumDrySum = drumDrySum;
    this.delaySendBus = delaySendBus;
    this.reverbSendBus = reverbSendBus;
    this.delayLeft = delayLeft;
    this.delayRight = delayRight;
    this.delayFbLeft = delayFbLeft;
    this.delayFbRight = delayFbRight;
    this.delayWetGain = delayWetGain;
    this.reverbConvolver = reverbConvolver;
    this.reverbWetGain = reverbWetGain;
    this.chorusDryGain = chorusDryGain;
    this.chorusWetGain = chorusWetGain;
    this.chorusLfo = chorusLfo;
    this.chorusDepthL = chorusDepthL;
    this.chorusDepthR = chorusDepthR;
    this.driveDryGain = driveDryGain;
    this.driveWetGain = driveWetGain;
    this.driveShaper = driveShaper;
    this.limiter = limiter;
    this.masterGain = masterGain;
    this.analyserL = analyserL;
    this.analyserR = analyserR;
  }

  private setParam(param: AudioParam, value: number, now: number, immediate: boolean): void {
    const safeVal = Number.isFinite(value) ? value : 0;
    if (immediate) {
      param.cancelScheduledValues(now);
      param.setValueAtTime(safeVal, now);
    } else {
      param.setTargetAtTime(safeVal, now, SMOOTH_TIME_CONSTANT);
    }
  }

  private applyFxConfig(ctx: AudioContext, project: SongProject, immediate: boolean): void {
    const fx: FxRackConfig = project.fx;
    const now = ctx.currentTime;
    const stepSec = 60 / clamp(project.bpm, 40, 240) / 4;

    // Delay
    if (this.delayLeft && this.delayRight && this.delayFbLeft && this.delayFbRight && this.delayWetGain) {
      const delaySec = clamp(stepSec * clamp(fx.delayTimeSteps, 1, 8), 0.02, 1.95);
      const fb = fx.delayEnabled ? clamp(fx.delayFeedback, 0, 0.85) : 0;
      const wet = fx.delayEnabled ? clamp(fx.delayMix, 0, 1) : 0;
      this.setParam(this.delayLeft.delayTime, delaySec, now, immediate);
      this.setParam(this.delayRight.delayTime, delaySec, now, immediate);
      this.setParam(this.delayFbLeft.gain, fb, now, immediate);
      this.setParam(this.delayFbRight.gain, fb, now, immediate);
      this.setParam(this.delayWetGain.gain, wet, now, immediate);
    }

    // Reverb
    if (this.reverbConvolver && this.reverbWetGain) {
      const sizeQ = (Math.round(clamp(fx.reverbSize, 0.2, 1.0) * 20) / 20).toFixed(2);
      const dampQ = (Math.round(clamp(fx.reverbDamping, 0, 0.95) * 20) / 20).toFixed(2);
      const reverbKey = `${sizeQ}|${dampQ}`;
      if (reverbKey !== this.lastReverbKey) {
        this.reverbConvolver.buffer = buildReverbImpulse(ctx, Number(sizeQ), Number(dampQ));
        this.lastReverbKey = reverbKey;
      }
      const wet = fx.reverbEnabled ? clamp(fx.reverbMix, 0, 1) : 0;
      this.setParam(this.reverbWetGain.gain, wet, now, immediate);
    }

    // Chorus
    if (this.chorusLfo && this.chorusDepthL && this.chorusDepthR && this.chorusDryGain && this.chorusWetGain) {
      const rate = clamp(fx.chorusRate, 0.1, 5.0);
      const wet = fx.chorusEnabled ? clamp(fx.chorusMix, 0, 1) : 0;
      const depthSec = fx.chorusEnabled ? clamp(fx.chorusDepth, 0, 1) * 0.0065 : 0;
      this.setParam(this.chorusLfo.frequency, rate, now, immediate);
      this.setParam(this.chorusDepthL.gain, depthSec, now, immediate);
      this.setParam(this.chorusDepthR.gain, -depthSec, now, immediate);
      this.setParam(this.chorusDryGain.gain, 1 - wet * 0.25, now, immediate);
      this.setParam(this.chorusWetGain.gain, wet * 0.72, now, immediate);
    }

    // Drive
    if (this.driveShaper && this.driveDryGain && this.driveWetGain) {
      const amtQ = (Math.round(clamp(fx.driveAmount, 0, 1) * 50) / 50).toFixed(2);
      if (amtQ !== this.lastDriveKey) {
        this.driveShaper.curve = buildSoftClipCurve(Number(amtQ));
        this.lastDriveKey = amtQ;
      }
      const wet = fx.driveEnabled ? clamp(fx.driveAmount, 0, 1) : 0;
      this.setParam(this.driveDryGain.gain, 1 - wet, now, immediate);
      this.setParam(this.driveWetGain.gain, wet, now, immediate);
    }

    // Limiter (keep node inline at 1:1 when bypassed to avoid lookahead comb-filtering)
    if (this.limiter) {
      this.setParam(this.limiter.threshold, fx.limiterEnabled ? -1.5 : 0, now, immediate);
      this.setParam(this.limiter.ratio, fx.limiterEnabled ? 20 : 1, now, immediate);
    }

    // Master volume
    if (this.masterGain) {
      this.setParam(this.masterGain.gain, clamp(fx.masterVolume, 0, 1.25), now, immediate);
    }
  }

  private syncTrackBuses(ctx: AudioContext, project: SongProject, immediate: boolean): void {
    if (!this.synthDrySum || !this.drumDrySum || !this.delaySendBus || !this.reverbSendBus) return;
    const now = ctx.currentTime;

    const anySolo =
      project.synthTracks.some((t) => t.solo) || project.drumTracks.some((t) => t.solo);

    // Sync synth track buses
    const activeSynthIds = new Set<string>();
    for (const track of project.synthTracks) {
      activeSynthIds.add(track.id);
      let bus = this.synthBuses.get(track.id);
      if (!bus) {
        const seqGate = ctx.createGain();
        const volumeGain = ctx.createGain();
        const panner = ctx.createStereoPanner();
        const delaySend = ctx.createGain();
        const reverbSend = ctx.createGain();

        seqGate.connect(volumeGain);
        volumeGain.connect(panner);
        panner.connect(this.synthDrySum);
        panner.connect(delaySend);
        panner.connect(reverbSend);
        delaySend.connect(this.delaySendBus);
        reverbSend.connect(this.reverbSendBus);

        bus = { seqGate, volumeGain, panner, delaySend, reverbSend };
        this.synthBuses.set(track.id, bus);
      }

      const audible = !track.mute && (!anySolo || track.solo);
      this.setParam(bus.seqGate.gain, audible ? 1 : 0, now, immediate);
      this.setParam(bus.volumeGain.gain, clamp(track.volume, 0, 1.2), now, immediate);
      this.setParam(bus.panner.pan, clamp(track.pan, -1, 1), now, immediate);
      if (bus.delaySend) {
        this.setParam(bus.delaySend.gain, clamp(track.delaySend, 0, 1), now, immediate);
      }
      if (bus.reverbSend) {
        this.setParam(bus.reverbSend.gain, clamp(track.reverbSend, 0, 1), now, immediate);
      }
    }

    for (const [id, bus] of Array.from(this.synthBuses.entries())) {
      if (!activeSynthIds.has(id)) {
        this.disconnectTrackBus(bus);
        this.synthBuses.delete(id);
        this.lastTrackPitch.delete(id);
      }
    }

    // Sync drum track buses
    const activeDrumIds = new Set<DrumVoiceId>();
    for (const track of project.drumTracks) {
      activeDrumIds.add(track.id);
      let bus = this.drumBuses.get(track.id);
      if (!bus) {
        const seqGate = ctx.createGain();
        const volumeGain = ctx.createGain();
        const panner = ctx.createStereoPanner();

        seqGate.connect(volumeGain);
        volumeGain.connect(panner);
        panner.connect(this.drumDrySum);

        bus = { seqGate, volumeGain, panner };
        this.drumBuses.set(track.id, bus);
      }

      const audible = !track.mute && (!anySolo || track.solo);
      this.setParam(bus.seqGate.gain, audible ? 1 : 0, now, immediate);
      this.setParam(bus.volumeGain.gain, clamp(track.volume, 0, 1.2), now, immediate);
      this.setParam(bus.panner.pan, clamp(track.pan, -1, 1), now, immediate);
    }

    for (const [id, bus] of Array.from(this.drumBuses.entries())) {
      if (!activeDrumIds.has(id)) {
        this.disconnectTrackBus(bus);
        this.drumBuses.delete(id);
      }
    }
  }

  private disconnectTrackBus(bus: TrackBus): void {
    bus.seqGate.disconnect();
    bus.volumeGain.disconnect();
    bus.panner.disconnect();
    bus.delaySend?.disconnect();
    bus.reverbSend?.disconnect();
  }

  private getExpandedTrackNotes(track: SynthTrack, totalSteps: number): MidiNote[] {
    const cached = this.expandedNotesCache.get(track.id);
    if (
      cached &&
      cached.trackRef === track &&
      cached.notesRef === track.notes &&
      cached.arpRef === track.arp &&
      cached.totalSteps === totalSteps
    ) {
      return cached.expanded;
    }

    const expanded = expandTrackNotes(track, totalSteps);
    this.expandedNotesCache.set(track.id, {
      trackRef: track,
      notesRef: track.notes,
      arpRef: track.arp,
      totalSteps,
      expanded,
    });
    return expanded;
  }

  private scheduleAhead(): void {
    if (!this.playing || !this.ctx || !this.project || this.disposed) return;

    // Prevent large bursts if the browser tab was backgrounded.
    if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
      this.nextNoteTime = this.ctx.currentTime + 0.02;
    }

    while (this.nextNoteTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const project = this.project;
      const totalSteps = Math.max(16, project.totalSteps || 16);
      const step = this.currentStep % totalSteps;
      const baseStepSec = 60 / clamp(project.bpm, 40, 240) / 4;
      const swing = clamp(project.swing, 0, 0.5);

      const sections =
        this.arrangementMode &&
        Array.isArray(project.arrangement) &&
        project.arrangement.length > 0
          ? project.arrangement
          : null;

      let activeSection: SongSection | null = null;
      let activeSectionIndex = -1;
      if (sections) {
        if (this.currentSectionIndex >= sections.length) {
          this.currentSectionIndex = 0;
          this.currentSectionRepeat = 0;
        }
        activeSectionIndex = this.currentSectionIndex;
        activeSection = sections[activeSectionIndex];
      }

      this.scheduleStepContent(
        this.ctx,
        project,
        step,
        this.nextNoteTime,
        baseStepSec,
        totalSteps,
        activeSection,
      );
      this.stepEvents.push({
        step,
        sectionIndex: activeSectionIndex,
        time: this.nextNoteTime,
      });

      // Apply groove swing to odd 16th steps while preserving exact bar length.
      const stepDuration =
        step % 2 === 0 ? baseStepSec * (1 + swing) : baseStepSec * (1 - swing);
      this.nextNoteTime += Math.max(0.02, stepDuration);

      const nextStep = step + 1;
      if (nextStep >= totalSteps) {
        this.currentStep = 0;
        if (sections && activeSection) {
          const targetRepeats = Math.max(1, Math.round(clamp(activeSection.repeats, 1, 4)));
          this.currentSectionRepeat += 1;
          if (this.currentSectionRepeat >= targetRepeats) {
            this.currentSectionRepeat = 0;
            this.currentSectionIndex = (this.currentSectionIndex + 1) % sections.length;
          }
        }
      } else {
        this.currentStep = nextStep;
      }
    }
  }

  private scheduleStepContent(
    ctx: AudioContext,
    project: SongProject,
    step: number,
    stepTime: number,
    baseStepSec: number,
    totalSteps: number,
    activeSection: SongSection | null,
  ): void {
    const anySolo =
      project.synthTracks.some((t) => t.solo) || project.drumTracks.some((t) => t.solo);
    const filterScale =
      activeSection?.filterScale !== undefined ? clamp(activeSection.filterScale, 0.4, 1.3) : 1.0;

    for (const track of project.synthTracks) {
      const audible = !track.mute && (!anySolo || track.solo);
      if (!audible) continue;
      if (activeSection && !activeSection.activeSynthTrackIds.includes(track.id)) {
        continue;
      }

      const notes = this.getExpandedTrackNotes(track, totalSteps);
      for (let i = 0; i < notes.length; i++) {
        const note: MidiNote = notes[i];
        const wrappedStart = ((note.startStep % totalSteps) + totalSteps) % totalSteps;
        if (wrappedStart >= step && wrappedStart < step + 1) {
          const subOffsetSec = (wrappedStart - step) * baseStepSec;
          const durationSec = Math.max(0.02, note.durationSteps * baseStepSec);
          this.startSynthVoice(
            ctx,
            track,
            clamp(note.pitch, 12, 108),
            clamp(note.velocity, 0.05, 1.0),
            stepTime + subOffsetSec,
            durationSec,
            false,
            null,
            filterScale,
          );
        }
      }
    }

    for (const drum of project.drumTracks) {
      const audible = !drum.mute && (!anySolo || drum.solo);
      if (!audible) continue;
      if (activeSection && !activeSection.activeDrumTrackIds.includes(drum.id)) {
        continue;
      }

      const stepData = drum.steps[step];
      if (!stepData || !stepData.active) continue;
      this.scheduleDrumHit(
        ctx,
        drum.id,
        drum.tuning,
        drum.decay,
        clamp(stepData.velocity, 0.05, 1.0),
        stepTime,
        false,
      );
    }
  }

  private startUiLoop(): void {
    if (this.rafId !== null || typeof window === 'undefined') return;
    const tick = () => {
      if (!this.playing || this.disposed) {
        this.rafId = null;
        return;
      }
      this.flushStepEvents();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private flushStepEvents(): void {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime + 0.006;
    let latestStep: number | null = null;
    let latestSection: number | null = null;

    while (this.stepEvents.length > 0 && this.stepEvents[0].time <= now) {
      const evt = this.stepEvents.shift();
      if (evt) {
        latestStep = evt.step;
        if (evt.sectionIndex >= 0) {
          latestSection = evt.sectionIndex;
        }
      }
    }

    if (latestSection !== null && latestSection !== this.lastEmittedSectionIndex) {
      this.lastEmittedSectionIndex = latestSection;
      this.onSectionChange?.(latestSection);
    }

    if (latestStep !== null && latestStep !== this.lastEmittedStep) {
      this.lastEmittedStep = latestStep;
      this.onStepChange?.(latestStep);
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const rand = createSeededRng(0x1f3d7a29);
    for (let i = 0; i < length; i++) {
      data[i] = rand() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getPulseWave(ctx: AudioContext, pulseWidth: number): PeriodicWave {
    const pw = clamp(pulseWidth, 0.1, 0.9);
    const key = pw.toFixed(2);
    const cached = this.pulseWaveCache.get(key);
    if (cached) return cached;

    const harmonics = 48;
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    for (let n = 1; n <= harmonics; n++) {
      real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * pw);
    }
    const wave = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    this.pulseWaveCache.set(key, wave);
    return wave;
  }

  private createOscillatorGroup(
    ctx: AudioContext,
    waveform: Waveform,
    pulseWidth: number,
    baseFreq: number,
    startFreq: number,
    glide: number,
    startTime: number,
    detuneCents: number,
    targetGain: GainNode,
    pitchTargets: OscillatorNode[],
    nodesToDisconnect: AudioNode[],
  ): OscillatorNode[] {
    const nodes: OscillatorNode[] = [];
    const detunes = waveform === 'supersaw' ? SUPERSAW_DETUNE_CENTS : ([0] as const);
    const perOscScale = waveform === 'supersaw' ? 0.38 : 1.0;

    let groupOut: AudioNode = targetGain;
    if (perOscScale !== 1.0) {
      const internalGain = ctx.createGain();
      internalGain.gain.value = perOscScale;
      internalGain.connect(targetGain);
      nodesToDisconnect.push(internalGain);
      groupOut = internalGain;
    }

    for (let i = 0; i < detunes.length; i++) {
      const osc = ctx.createOscillator();
      if (waveform === 'square' && Math.abs(pulseWidth - 0.5) > 0.03) {
        osc.setPeriodicWave(this.getPulseWave(ctx, pulseWidth));
      } else {
        osc.type = mapOscType(waveform);
      }
      osc.detune.setValueAtTime(detuneCents + detunes[i], startTime);
      if (glide > 0.001 && startFreq !== baseFreq) {
        osc.frequency.setValueAtTime(Math.max(16, startFreq), startTime);
        osc.frequency.exponentialRampToValueAtTime(Math.max(16, baseFreq), startTime + glide);
      } else {
        osc.frequency.setValueAtTime(Math.max(16, baseFreq), startTime);
      }
      osc.connect(groupOut);
      nodes.push(osc);
      pitchTargets.push(osc);
    }

    return nodes;
  }

  private startSynthVoice(
    ctx: AudioContext,
    track: SynthTrack,
    midiPitch: number,
    velocity: number,
    startTime: number,
    durationSec: number | null,
    bypassGate: boolean,
    liveKey: string | null,
    filterScale = 1.0,
    allowGlide = true,
  ): ActiveVoice | null {
    const bus = this.synthBuses.get(track.id);
    if (!bus) return null;

    // Enforce gentle polyphony limit by releasing the oldest voice if saturated.
    if (this.activeVoices.size >= MAX_ACTIVE_VOICES) {
      const oldest = this.activeVoices.values().next().value;
      if (oldest) {
        this.releaseVoice(oldest, ctx.currentTime, 0.025);
        if (oldest.liveKey) {
          this.liveVoices.delete(oldest.liveKey);
        }
      }
    }

    const patch: SynthPatch = track.patch;
    const nyquistSafe = Math.min(18000, ctx.sampleRate * 0.45);
    const freq1 = midiToFreq(midiPitch);
    const freq2 = midiToFreq(midiPitch + clamp(patch.osc2Semitones, -24, 24));
    const subFreq = midiToFreq(midiPitch - 12);

    const prevPitch = allowGlide ? this.lastTrackPitch.get(track.id) : undefined;
    const glide = allowGlide ? clamp(patch.glide, 0, 0.3) : 0;
    const startFreq1 = prevPitch !== undefined && glide > 0.001 ? midiToFreq(prevPitch) : freq1;
    const startFreq2 =
      prevPitch !== undefined && glide > 0.001
        ? midiToFreq(prevPitch + clamp(patch.osc2Semitones, -24, 24))
        : freq2;
    const startSubFreq =
      prevPitch !== undefined && glide > 0.001 ? midiToFreq(prevPitch - 12) : subFreq;
    if (allowGlide) {
      this.lastTrackPitch.set(track.id, midiPitch);
    }

    const nodesToDisconnect: AudioNode[] = [];
    const sourcesToStop: Array<OscillatorNode | AudioBufferSourceNode> = [];
    const pitchTargets: OscillatorNode[] = [];

    const oscMix = clamp(patch.oscMix, 0, 1);
    const osc1Gain = ctx.createGain();
    const osc2Gain = ctx.createGain();
    osc1Gain.gain.value = Math.cos(oscMix * Math.PI * 0.5);
    osc2Gain.gain.value = Math.sin(oscMix * Math.PI * 0.5);

    const filter = ctx.createBiquadFilter();
    filter.type = patch.filterType;
    filter.Q.value = clamp(patch.filterResonance, 0.5, 14);

    const lfoAmpStage = ctx.createGain();
    lfoAmpStage.gain.value = 1;

    const ampGain = ctx.createGain();
    ampGain.gain.setValueAtTime(0.0001, startTime);

    osc1Gain.connect(filter);
    osc2Gain.connect(filter);
    filter.connect(lfoAmpStage);
    lfoAmpStage.connect(ampGain);
    ampGain.connect(bypassGate ? bus.volumeGain : bus.seqGate);
    nodesToDisconnect.push(osc1Gain, osc2Gain, filter, lfoAmpStage, ampGain);

    // Osc1 & Osc2
    const osc1Nodes = this.createOscillatorGroup(
      ctx,
      patch.osc1Wave,
      patch.pulseWidth,
      freq1,
      startFreq1,
      glide,
      startTime,
      0,
      osc1Gain,
      pitchTargets,
      nodesToDisconnect,
    );
    const osc2Nodes = this.createOscillatorGroup(
      ctx,
      patch.osc2Wave,
      patch.pulseWidth,
      freq2,
      startFreq2,
      glide,
      startTime,
      clamp(patch.osc2DetuneCents, -100, 100),
      osc2Gain,
      pitchTargets,
      nodesToDisconnect,
    );
    sourcesToStop.push(...osc1Nodes, ...osc2Nodes);
    nodesToDisconnect.push(...osc1Nodes, ...osc2Nodes);

    // FM modulation from Osc2 to Osc1
    const fmIndex = clamp(patch.fmIndex, 0, 4);
    if (fmIndex > 0.001 && osc2Nodes.length > 0) {
      const fmGain = ctx.createGain();
      fmGain.gain.value = freq1 * fmIndex * 0.85;
      osc2Nodes[0].connect(fmGain);
      for (const target of osc1Nodes) {
        fmGain.connect(target.frequency);
      }
      nodesToDisconnect.push(fmGain);
    }

    // Sub oscillator (one octave below)
    const subLevel = clamp(patch.subLevel, 0, 1);
    if (subLevel > 0.001) {
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      if (glide > 0.001 && startSubFreq !== subFreq) {
        subOsc.frequency.setValueAtTime(Math.max(16, startSubFreq), startTime);
        subOsc.frequency.exponentialRampToValueAtTime(Math.max(16, subFreq), startTime + glide);
      } else {
        subOsc.frequency.setValueAtTime(Math.max(16, subFreq), startTime);
      }
      const subGain = ctx.createGain();
      subGain.gain.value = subLevel * 0.55;
      subOsc.connect(subGain);
      subGain.connect(filter);
      sourcesToStop.push(subOsc);
      pitchTargets.push(subOsc);
      nodesToDisconnect.push(subOsc, subGain);
    }

    // White noise layer
    const noiseLevel = clamp(patch.noiseLevel, 0, 1);
    if (noiseLevel > 0.001) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getNoiseBuffer(ctx);
      noiseSrc.loop = true;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = noiseLevel * 0.28;
      noiseSrc.connect(noiseGain);
      noiseGain.connect(filter);
      sourcesToStop.push(noiseSrc);
      nodesToDisconnect.push(noiseSrc, noiseGain);
    }

    // LFO modulation
    const lfoDepth = clamp(patch.lfoDepth, 0, 1);
    if (patch.lfoTarget !== 'none' && lfoDepth > 0.001) {
      const lfoOsc = ctx.createOscillator();
      lfoOsc.type = patch.lfoWave === 'saw' ? 'sawtooth' : patch.lfoWave;
      lfoOsc.frequency.setValueAtTime(clamp(patch.lfoRate, 0.1, 20), startTime);
      const lfoGain = ctx.createGain();

      if (patch.lfoTarget === 'cutoff') {
        lfoGain.gain.value = lfoDepth * 2400;
        lfoOsc.connect(lfoGain);
        lfoGain.connect(filter.frequency);
      } else if (patch.lfoTarget === 'pitch') {
        lfoGain.gain.value = lfoDepth * 60;
        lfoOsc.connect(lfoGain);
        for (const osc of pitchTargets) {
          lfoGain.connect(osc.detune);
        }
      } else if (patch.lfoTarget === 'amp') {
        const depthAmp = lfoDepth * 0.35;
        lfoAmpStage.gain.setValueAtTime(1 - depthAmp, startTime);
        lfoGain.gain.value = depthAmp;
        lfoOsc.connect(lfoGain);
        lfoGain.connect(lfoAmpStage.gain);
      }

      sourcesToStop.push(lfoOsc);
      nodesToDisconnect.push(lfoOsc, lfoGain);
    }

    // Filter envelope
    const safeFilterScale = clamp(filterScale, 0.4, 1.3);
    const baseCutoff = clamp(patch.filterCutoff * safeFilterScale, 60, nyquistSafe);
    const fEnvAmt = clamp(patch.filterEnvAmount, -4000, 8000);
    const peakCutoff = clamp(baseCutoff + fEnvAmt, 40, nyquistSafe);
    const fA = clamp(patch.filterEnv.attack, 0.001, 2.0);
    const fD = clamp(patch.filterEnv.decay, 0.01, 2.0);
    const fS = clamp(patch.filterEnv.sustain, 0, 1);
    const fR = clamp(patch.filterEnv.release, 0.01, 3.0);
    const sustainCutoff = clamp(baseCutoff + fEnvAmt * fS, 40, nyquistSafe);

    filter.frequency.setValueAtTime(baseCutoff, startTime);

    // Amplitude envelope
    const peakAmp = clamp(velocity, 0.05, 1.0) * 0.42;
    const aA = clamp(patch.ampEnv.attack, 0.001, 2.0);
    const aD = clamp(patch.ampEnv.decay, 0.01, 2.0);
    const aS = clamp(patch.ampEnv.sustain, 0, 1);
    const aR = clamp(patch.ampEnv.release, 0.01, 3.0);
    const sustainAmp = Math.max(0.0001, peakAmp * aS);

    const voice: ActiveVoice = {
      id: this.nextVoiceId++,
      trackId: track.id,
      pitch: midiPitch,
      liveKey,
      startedAt: startTime,
      released: false,
      ampGain,
      filter,
      baseCutoff,
      ampRelease: aR,
      filterRelease: fR,
      stopSources: (stopAt: number) => {
        for (const src of sourcesToStop) {
          try {
            src.stop(stopAt);
          } catch {
            // Ignore already stopped sources.
          }
        }
      },
      disconnectAll: () => {
        for (const node of nodesToDisconnect) {
          try {
            node.disconnect();
          } catch {
            // Ignore already disconnected nodes.
          }
        }
      },
      cleanupTimer: null,
    };

    if (durationSec !== null) {
      // Deterministic envelope schedule for sequencer notes
      const noteOff = startTime + durationSec;
      const stopAt = noteOff + aR + 0.06;

      if (durationSec < aA) {
        const partialAmp = Math.max(0.0001, peakAmp * (durationSec / aA));
        ampGain.gain.linearRampToValueAtTime(partialAmp, noteOff);
      } else {
        ampGain.gain.linearRampToValueAtTime(peakAmp, startTime + aA);
        if (durationSec < aA + aD) {
          const decayFrac = (durationSec - aA) / aD;
          const midAmp = Math.max(0.0001, peakAmp + (sustainAmp - peakAmp) * decayFrac);
          ampGain.gain.linearRampToValueAtTime(midAmp, noteOff);
        } else {
          ampGain.gain.linearRampToValueAtTime(sustainAmp, startTime + aA + aD);
          ampGain.gain.setValueAtTime(sustainAmp, noteOff);
        }
      }

      if (durationSec < fA) {
        const partialCutoff = clamp(
          baseCutoff + (peakCutoff - baseCutoff) * (durationSec / fA),
          40,
          nyquistSafe,
        );
        filter.frequency.linearRampToValueAtTime(partialCutoff, noteOff);
      } else {
        filter.frequency.linearRampToValueAtTime(peakCutoff, startTime + fA);
        if (durationSec < fA + fD) {
          const decayFrac = (durationSec - fA) / fD;
          const midCutoff = clamp(
            peakCutoff + (sustainCutoff - peakCutoff) * decayFrac,
            40,
            nyquistSafe,
          );
          filter.frequency.linearRampToValueAtTime(midCutoff, noteOff);
        } else {
          filter.frequency.linearRampToValueAtTime(sustainCutoff, startTime + fA + fD);
          filter.frequency.setValueAtTime(sustainCutoff, noteOff);
        }
      }

      ampGain.gain.linearRampToValueAtTime(0.0001, noteOff + aR);
      filter.frequency.linearRampToValueAtTime(baseCutoff, noteOff + fR);

      for (const src of sourcesToStop) {
        src.start(startTime);
        src.stop(stopAt);
      }

      const delayMs = Math.max(20, (stopAt - ctx.currentTime + 0.05) * 1000);
      voice.cleanupTimer = window.setTimeout(() => {
        this.finalizeVoice(voice);
      }, delayMs);
    } else {
      // Open-ended envelope for live keyboard / MIDI playback
      ampGain.gain.linearRampToValueAtTime(peakAmp, startTime + aA);
      ampGain.gain.setTargetAtTime(sustainAmp, startTime + aA, Math.max(0.005, aD / 3));
      filter.frequency.linearRampToValueAtTime(peakCutoff, startTime + fA);
      filter.frequency.setTargetAtTime(sustainCutoff, startTime + fA, Math.max(0.005, fD / 3));

      for (const src of sourcesToStop) {
        src.start(startTime);
      }
    }

    this.activeVoices.add(voice);
    return voice;
  }

  private releaseVoice(voice: ActiveVoice, releaseTime: number, overrideReleaseSec?: number): void {
    if (voice.released) return;
    voice.released = true;

    const releaseSec = clamp(overrideReleaseSec ?? voice.ampRelease, 0.01, 3.0);
    const filterRelSec = clamp(overrideReleaseSec ?? voice.filterRelease, 0.01, 3.0);
    const t = Math.max(releaseTime, voice.startedAt + 0.001);

    this.holdAndTarget(voice.ampGain.gain, 0.0001, t, Math.max(0.004, releaseSec / 4));
    this.holdAndTarget(voice.filter.frequency, voice.baseCutoff, t, Math.max(0.004, filterRelSec / 4));

    const stopAt = t + releaseSec + 0.06;
    voice.stopSources(stopAt);

    if (voice.cleanupTimer !== null) {
      window.clearTimeout(voice.cleanupTimer);
    }
    const now = this.ctx?.currentTime ?? t;
    const delayMs = Math.max(15, (stopAt - now + 0.04) * 1000);
    voice.cleanupTimer = window.setTimeout(() => {
      this.finalizeVoice(voice);
    }, delayMs);
  }

  private holdAndTarget(
    param: AudioParam,
    target: number,
    atTime: number,
    timeConstant: number,
  ): void {
    const withHold = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
    if (typeof withHold.cancelAndHoldAtTime === 'function') {
      withHold.cancelAndHoldAtTime(atTime);
    } else {
      param.cancelScheduledValues(atTime);
      param.setValueAtTime(Math.max(0.0001, param.value), atTime);
    }
    param.setTargetAtTime(target, atTime, timeConstant);
  }

  private finalizeVoice(voice: ActiveVoice): void {
    if (voice.cleanupTimer !== null) {
      window.clearTimeout(voice.cleanupTimer);
      voice.cleanupTimer = null;
    }
    this.activeVoices.delete(voice);
    if (voice.liveKey && this.liveVoices.get(voice.liveKey) === voice) {
      this.liveVoices.delete(voice.liveKey);
    }
    voice.disconnectAll();
  }

  private getDrumBuffer(
    ctx: AudioContext,
    voice: DrumVoiceId,
    tuning: number,
    decay: number,
  ): AudioBuffer {
    const safeTuning = clamp(tuning, 0.5, 2.0);
    const safeDecay = clamp(decay, 0.3, 2.5);
    const key = `${voice}|${safeTuning.toFixed(3)}|${safeDecay.toFixed(3)}`;

    const cached = this.drumBufferCache.get(key);
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const pcm = synthesizeDrumHit(voice, ctx.sampleRate, 1.0, safeTuning, safeDecay);
    const buffer = ctx.createBuffer(1, Math.max(1, pcm.length), ctx.sampleRate);
    buffer.getChannelData(0).set(pcm);

    if (this.drumBufferCache.size >= MAX_DRUM_CACHE_ENTRIES) {
      const oldestKey = this.drumBufferCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.drumBufferCache.delete(oldestKey);
      }
    }
    this.drumBufferCache.set(key, buffer);
    return buffer;
  }

  private scheduleDrumHit(
    ctx: AudioContext,
    voice: DrumVoiceId,
    tuning: number,
    decay: number,
    velocity: number,
    when: number,
    bypassGate: boolean,
  ): void {
    const buffer = this.getDrumBuffer(ctx, voice, tuning, decay);
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const hitGain = ctx.createGain();
    hitGain.gain.setValueAtTime(clamp(velocity, 0.05, 1.0), when);
    src.connect(hitGain);

    const bus = this.drumBuses.get(voice);
    if (bus) {
      hitGain.connect(bypassGate ? bus.volumeGain : bus.seqGate);
    } else if (this.drumDrySum) {
      hitGain.connect(this.drumDrySum);
    } else {
      return;
    }

    src.onended = () => {
      src.disconnect();
      hitGain.disconnect();
    };
    src.start(when);
  }

  private bindMidiInputs(): number {
    if (!this.midiAccess) return 0;
    let count = 0;
    this.midiAccess.inputs.forEach((input) => {
      count += 1;
      input.onmidimessage = (event: MIDIMessageEvent) => {
        const data = event.data;
        if (!data || data.length < 3 || !this.midiNoteCallback) return;
        const status = data[0] & 0xf0;
        const pitch = data[1];
        const rawVelocity = data[2];
        if (status === 0x90 && rawVelocity > 0) {
          this.midiNoteCallback(pitch, rawVelocity / 127, true);
        } else if (status === 0x80 || (status === 0x90 && rawVelocity === 0)) {
          this.midiNoteCallback(pitch, 0, false);
        }
      };
    });
    return count;
  }
}
