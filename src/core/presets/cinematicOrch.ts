import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// D Natural Minor: D, E, F, G, A, Bb, C
const leadNotes = [
  makeNote('co-lead', 0, 62, 0, 3.5, 0.88), // D4
  makeNote('co-lead', 1, 69, 4, 3.5, 0.92), // A4
  makeNote('co-lead', 2, 70, 8, 2.8, 0.9), // Bb4
  makeNote('co-lead', 3, 69, 11, 1.0, 0.8), // A4
  makeNote('co-lead', 4, 65, 12, 3.5, 0.86), // F4
  makeNote('co-lead', 5, 67, 16, 3.5, 0.9), // G4
  makeNote('co-lead', 6, 72, 20, 3.5, 0.94), // C5
  makeNote('co-lead', 7, 70, 24, 2.0, 0.88), // Bb4
  makeNote('co-lead', 8, 69, 26, 2.0, 0.86), // A4
  makeNote('co-lead', 9, 64, 28, 3.5, 0.88), // E4
];

const padNotes = makeChordProgression('co-pad', [
  { pitches: [50, 57, 62, 65], startStep: 0, durationSteps: 7.8, velocity: 0.72 }, // Dm
  { pitches: [46, 53, 58, 62], startStep: 8, durationSteps: 7.8, velocity: 0.72 }, // Bb
  { pitches: [48, 55, 60, 64], startStep: 16, durationSteps: 7.8, velocity: 0.74 }, // C
  { pitches: [43, 50, 55, 58], startStep: 24, durationSteps: 3.8, velocity: 0.7 }, // Gm
  { pitches: [45, 52, 57, 60], startStep: 28, durationSteps: 3.8, velocity: 0.74 }, // Am
]);

const bassNotes = [
  makeNote('co-bass', 0, 38, 0, 7.6, 0.92), // D2
  makeNote('co-bass', 1, 34, 8, 7.6, 0.92), // Bb1
  makeNote('co-bass', 2, 36, 16, 7.6, 0.92), // C2
  makeNote('co-bass', 3, 31, 24, 3.8, 0.88), // G1
  makeNote('co-bass', 4, 33, 28, 3.8, 0.92), // A1
];

// Driving spiccato string ostinato expanded via upDown 1/16 arpeggiator
const arpChords = makeChordProgression('co-arp', [
  { pitches: [50, 57, 62, 65], startStep: 0, durationSteps: 7.8, velocity: 0.74 }, // Dm
  { pitches: [46, 53, 58, 62], startStep: 8, durationSteps: 7.8, velocity: 0.72 }, // Bb
  { pitches: [48, 55, 60, 64], startStep: 16, durationSteps: 7.8, velocity: 0.74 }, // C
  { pitches: [45, 52, 57, 62], startStep: 24, durationSteps: 7.8, velocity: 0.76 }, // Asus4
]);

export const cinematicOrchPreset: SongPreset = {
  id: 'cinematic-orchestral',
  name: 'Cinematic Orchestral',
  genre: 'Cinematic / Trailer',
  description:
    'Sweeping D-minor supersaw brass and strings, driving spiccato ostinato arp, and thunderous war drums.',
  project: {
    version: 2,
    id: 'cinematic-orchestral',
    name: 'Cinematic Orchestral',
    description:
      '96 BPM D-minor hybrid trailer score with heroic French horn lead, cavernous reverb, and ostinato strings.',
    bpm: 96,
    swing: 0,
    totalSteps: 32,
    rootNote: 2,
    scale: 'minor',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Heroic Horn',
        color: '#fbbf24',
        volume: 0.76,
        pan: -0.08,
        mute: false,
        solo: false,
        delaySend: 0.24,
        reverbSend: 0.68,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'saw',
          osc2DetuneCents: 6,
          osc2Semitones: 12,
          oscMix: 0.32,
          fmIndex: 0.12,
          subLevel: 0.22,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1180,
          filterResonance: 1.8,
          filterEnvAmount: 2200,
          ampEnv: { attack: 0.075, decay: 0.42, sustain: 0.76, release: 0.62 },
          filterEnv: { attack: 0.09, decay: 0.52, sustain: 0.48, release: 0.55 },
          lfoRate: 4.8,
          lfoDepth: 0.07,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0.02,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Sweeping Strings',
        color: '#ef4444',
        volume: 0.72,
        pan: 0.1,
        mute: false,
        solo: false,
        delaySend: 0.16,
        reverbSend: 0.78,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'saw',
          osc2DetuneCents: -10,
          osc2Semitones: 12,
          oscMix: 0.26,
          fmIndex: 0,
          subLevel: 0.14,
          noiseLevel: 0.03,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1650,
          filterResonance: 1.1,
          filterEnvAmount: 1100,
          ampEnv: { attack: 0.3, decay: 0.6, sustain: 0.84, release: 0.95 },
          filterEnv: { attack: 0.36, decay: 0.75, sustain: 0.58, release: 0.8 },
          lfoRate: 0.4,
          lfoDepth: 0.2,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Sub Brass Pedal',
        color: '#f97316',
        volume: 0.9,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0,
        reverbSend: 0.34,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'supersaw',
          osc2DetuneCents: -8,
          osc2Semitones: 0,
          oscMix: 0.45,
          fmIndex: 0.1,
          subLevel: 0.64,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 460,
          filterResonance: 1.6,
          filterEnvAmount: 840,
          ampEnv: { attack: 0.14, decay: 0.45, sustain: 0.82, release: 0.58 },
          filterEnv: { attack: 0.18, decay: 0.6, sustain: 0.44, release: 0.48 },
          lfoRate: 0.5,
          lfoDepth: 0.14,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0.04,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Spiccato Ostinato',
        color: '#38bdf8',
        volume: 0.62,
        pan: 0.24,
        mute: false,
        solo: false,
        delaySend: 0.36,
        reverbSend: 0.46,
        arp: {
          mode: 'upDown',
          rateSteps: 1,
          octaves: 2,
          gate: 0.58,
        },
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'square',
          osc2DetuneCents: 9,
          osc2Semitones: 0,
          oscMix: 0.3,
          fmIndex: 0.16,
          subLevel: 0,
          noiseLevel: 0.04,
          pulseWidth: 0.44,
          filterType: 'lowpass',
          filterCutoff: 2250,
          filterResonance: 1.7,
          filterEnvAmount: 1900,
          ampEnv: { attack: 0.004, decay: 0.14, sustain: 0.22, release: 0.16 },
          filterEnv: { attack: 0.003, decay: 0.15, sustain: 0.16, release: 0.14 },
          lfoRate: 1.5,
          lfoDepth: 0.08,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: arpChords,
      },
    ],
    drumTracks: [
      {
        id: 'kick',
        name: 'Taiko / Kick',
        color: '#fb7185',
        volume: 0.96,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.64,
        decay: 1.85,
        steps: makeDrumPattern([
          0.98, 0, 0, 0.72, 0, 0, 0.82, 0, 0.92, 0, 0, 0, 0.86, 0, 0.64, 0,
          0.98, 0, 0, 0.74, 0, 0, 0.84, 0, 0.94, 0, 0, 0.68, 0.88, 0, 0.76, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Field Snare',
        color: '#fbbf24',
        volume: 0.76,
        pan: -0.1,
        mute: false,
        solo: false,
        tuning: 0.84,
        decay: 1.32,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.76, 0, 0, 0, 0, 0, 0, 0, 0.84, 0, 0.44, 0.56,
          0, 0, 0, 0, 0.78, 0, 0, 0, 0, 0, 0, 0, 0.88, 0.54, 0.68, 0.82,
        ]),
      },
      {
        id: 'hihat',
        name: 'Tension Pulse',
        color: '#34d399',
        volume: 0.5,
        pan: 0.2,
        mute: false,
        solo: false,
        tuning: 1.08,
        decay: 0.74,
        steps: makeDrumPattern([
          0.62, 0.28, 0.48, 0.28, 0.62, 0.28, 0.48, 0.34, 0.62, 0.28, 0.48, 0.28, 0.62, 0.34, 0.54, 0.4,
          0.62, 0.28, 0.48, 0.28, 0.62, 0.28, 0.48, 0.34, 0.62, 0.28, 0.48, 0.36, 0.66, 0.42, 0.6, 0.48,
        ]),
      },
      {
        id: 'clap',
        name: 'Anvil Hit',
        color: '#f472b6',
        volume: 0.74,
        pan: 0.14,
        mute: false,
        solo: false,
        tuning: 0.74,
        decay: 1.75,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0.86, 0, 0, 0, 0.92, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 4,
      delayFeedback: 0.36,
      delayMix: 0.24,
      reverbEnabled: true,
      reverbSize: 0.95,
      reverbDamping: 0.32,
      reverbMix: 0.48,
      chorusEnabled: true,
      chorusRate: 0.5,
      chorusDepth: 0.45,
      chorusMix: 0.3,
      driveEnabled: true,
      driveAmount: 0.18,
      limiterEnabled: true,
      masterVolume: 0.9,
    },
    arrangement: [
      {
        id: 'co-intro',
        name: 'Intro',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['kick'],
        filterScale: 0.62,
      },
      {
        id: 'co-verse',
        name: 'Rising Tension',
        color: '#f97316',
        repeats: 2,
        activeSynthTrackIds: ['track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.88,
      },
      {
        id: 'co-climax',
        name: 'Chorus / Climax',
        color: '#ef4444',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.22,
      },
      {
        id: 'co-bridge',
        name: 'Elegy Bridge',
        color: '#fbbf24',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad'],
        activeDrumTrackIds: ['kick', 'clap'],
        filterScale: 0.82,
      },
      {
        id: 'co-outro',
        name: 'Outro',
        color: '#64748b',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass'],
        activeDrumTrackIds: ['kick'],
        filterScale: 0.58,
      },
    ],
  },
};
