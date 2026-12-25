export type Waveform = 'sine' | 'triangle' | 'saw' | 'square' | 'supersaw';

export type FilterType = 'lowpass' | 'highpass' | 'bandpass' | 'notch';

export type LfoTarget = 'none' | 'cutoff' | 'pitch' | 'amp';

export type ScaleName =
  | 'major'
  | 'minor'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'pentatonicMajor'
  | 'pentatonicMinor'
  | 'harmonicMinor'
  | 'blues'
  | 'chromatic';

export type DrumVoiceId = 'kick' | 'snare' | 'hihat' | 'clap';

export type ArpMode = 'off' | 'up' | 'down' | 'upDown' | 'random';

export type StageVisualTheme = 'cyberGrid' | 'auroraTunnel' | 'prismPulse';

export interface ArpConfig {
  mode: ArpMode;
  /** Step spacing per arpeggiated hit (1 = 1/16, 2 = 1/8, 4 = 1/4) */
  rateSteps: number;
  /** Octave span (1..3) */
  octaves: number;
  /** Gate length fraction (0.2..1.0) */
  gate: number;
}

export interface SongSection {
  id: string;
  name: string;
  color: string;
  /** Number of pattern loops (bars = loops * (totalSteps/16), 1..4 loops) */
  repeats: number;
  activeSynthTrackIds: string[];
  activeDrumTrackIds: DrumVoiceId[];
  /** Optional brightness multiplier for section dynamics (0.4..1.3) */
  filterScale?: number;
}

export interface AdsrConfig {
  /** Attack time in seconds (0.001..2.0) */
  attack: number;
  /** Decay time in seconds (0.01..2.0) */
  decay: number;
  /** Sustain level (0..1) */
  sustain: number;
  /** Release time in seconds (0.01..3.0) */
  release: number;
}

export interface SynthPatch {
  osc1Wave: Waveform;
  osc2Wave: Waveform;
  /** Detune of oscillator 2 in cents (-100..100) */
  osc2DetuneCents: number;
  /** Coarse pitch offset of oscillator 2 in semitones (-24..24) */
  osc2Semitones: number;
  /** Balance between Osc1 (0) and Osc2 (1) */
  oscMix: number;
  /** Phase/frequency modulation depth from Osc2 to Osc1 (0..4) */
  fmIndex: number;
  /** Sub-oscillator sine level one octave down (0..1) */
  subLevel: number;
  /** White noise layer level (0..1) */
  noiseLevel: number;
  /** Square wave pulse width (0.1..0.9) */
  pulseWidth: number;
  filterType: FilterType;
  /** Filter cutoff frequency in Hz (60..14000) */
  filterCutoff: number;
  /** Filter resonance / Q (0.5..14) */
  filterResonance: number;
  /** Filter envelope modulation depth in Hz (-4000..8000) */
  filterEnvAmount: number;
  ampEnv: AdsrConfig;
  filterEnv: AdsrConfig;
  /** LFO frequency in Hz (0.1..20) */
  lfoRate: number;
  /** LFO modulation depth (0..1) */
  lfoDepth: number;
  lfoTarget: LfoTarget;
  lfoWave: Exclude<Waveform, 'supersaw'>;
  /** Portamento glide time in seconds (0..0.3) */
  glide: number;
}

export interface MidiNote {
  id: string;
  /** MIDI note number (24..96) */
  pitch: number;
  /** Step start offset (16 steps = 1 bar, 1 step = 1/16 note) */
  startStep: number;
  /** Note duration in 1/16-note steps */
  durationSteps: number;
  /** Velocity (0.05..1.0) */
  velocity: number;
}

export interface SynthTrack {
  id: string;
  name: string;
  color: string;
  patch: SynthPatch;
  notes: MidiNote[];
  /** Linear gain (0..1.2) */
  volume: number;
  /** Stereo pan (-1 left .. +1 right) */
  pan: number;
  mute: boolean;
  solo: boolean;
  /** Send level to ping-pong delay bus (0..1) */
  delaySend: number;
  /** Send level to algorithmic reverb bus (0..1) */
  reverbSend: number;
  /** Optional real-time / offline algorithmic arpeggiator */
  arp?: ArpConfig;
}

export interface DrumStep {
  active: boolean;
  /** Velocity (0.1..1.0) */
  velocity: number;
}

export interface DrumTrack {
  id: DrumVoiceId;
  name: string;
  color: string;
  /** Linear gain (0..1.2) */
  volume: number;
  /** Stereo pan (-1 left .. +1 right) */
  pan: number;
  mute: boolean;
  solo: boolean;
  /** Tuning multiplier (0.5..2.0) */
  tuning: number;
  /** Decay multiplier (0.3..2.5) */
  decay: number;
  steps: DrumStep[];
}

export interface FxRackConfig {
  delayEnabled: boolean;
  /** Delay time in 1/16-note steps (1..8) */
  delayTimeSteps: number;
  /** Delay feedback amount (0..0.85) */
  delayFeedback: number;
  /** Wet mix of delay bus (0..1) */
  delayMix: number;

  reverbEnabled: boolean;
  /** Room size multiplier (0.2..1.0) */
  reverbSize: number;
  /** High-frequency damping (0..0.95) */
  reverbDamping: number;
  /** Wet mix of reverb bus (0..1) */
  reverbMix: number;

  chorusEnabled: boolean;
  /** Chorus LFO rate in Hz (0.1..5.0) */
  chorusRate: number;
  /** Chorus modulation depth (0..1) */
  chorusDepth: number;
  /** Chorus wet mix (0..1) */
  chorusMix: number;

  driveEnabled: boolean;
  /** Soft-clip saturation drive amount (0..1) */
  driveAmount: number;

  limiterEnabled: boolean;
  /** Master output gain (0..1.25) */
  masterVolume: number;
}

export interface SongProject {
  version: 1 | 2;
  id: string;
  name: string;
  description?: string;
  /** Tempo in beats per minute (60..200) */
  bpm: number;
  /** Groove swing amount on odd 16th steps (0..0.5) */
  swing: number;
  /** Pattern length in 1/16-note steps (16..128, multiples of 16) */
  totalSteps: number;
  /** Scale root MIDI pitch class (0 = C .. 11 = B) */
  rootNote: number;
  scale: ScaleName;
  synthTracks: SynthTrack[];
  drumTracks: DrumTrack[];
  fx: FxRackConfig;
  /** Optional multi-section song arrangement timeline (Intro / Verse / Chorus / Drop / Outro) */
  arrangement?: SongSection[];
}

export interface SongPreset {
  id: string;
  name: string;
  genre: string;
  description: string;
  project: SongProject;
}

export interface ValidationDiagnostic {
  severity: 'error' | 'warning';
  message: string;
  path?: string;
}

export interface RenderResult {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSeconds: number;
  peakLinear: number;
  peakDb: number;
  rmsDb: number;
}

export interface AudioAnalysisData {
  waveform: Float32Array;
  spectrum: Uint8Array;
  leftPeak: number;
  rightPeak: number;
}

export const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export const SCALE_LABELS: Record<ScaleName, string> = {
  major: 'Major',
  minor: 'Natural Minor',
  dorian: 'Dorian',
  phrygian: 'Phrygian',
  lydian: 'Lydian',
  pentatonicMajor: 'Major Pentatonic',
  pentatonicMinor: 'Minor Pentatonic',
  harmonicMinor: 'Harmonic Minor',
  blues: 'Blues',
  chromatic: 'Chromatic',
};
