import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// G Natural Minor: G, A, Bb, C, D, Eb, F
const stabSteps: Array<{ step: number; pitches: number[]; vel: number }> = [
  { step: 0, pitches: [55, 58, 62, 65], vel: 0.86 }, // Gm7
  { step: 3, pitches: [55, 58, 62, 65], vel: 0.72 },
  { step: 6, pitches: [55, 58, 62, 65], vel: 0.8 },
  { step: 10, pitches: [55, 60, 63, 67], vel: 0.84 }, // Cm7
  { step: 14, pitches: [55, 60, 63, 67], vel: 0.76 },
  { step: 16, pitches: [51, 55, 58, 62], vel: 0.86 }, // Ebmaj7
  { step: 19, pitches: [51, 55, 58, 62], vel: 0.74 },
  { step: 22, pitches: [51, 55, 58, 62], vel: 0.8 },
  { step: 26, pitches: [50, 53, 57, 60], vel: 0.84 }, // Dm7
  { step: 30, pitches: [50, 53, 57, 60], vel: 0.76 },
];
const leadNotes = stabSteps.flatMap((hit, idx) =>
  hit.pitches.map((pitch, pIdx) =>
    makeNote('dh-lead', idx * 4 + pIdx, pitch, hit.step, 1.15, hit.vel),
  ),
);

const padNotes = makeChordProgression('dh-pad', [
  { pitches: [55, 58, 62, 65], startStep: 0, durationSteps: 7.8, velocity: 0.64 }, // Gm7
  { pitches: [55, 60, 63, 67], startStep: 8, durationSteps: 7.8, velocity: 0.62 }, // Cm7
  { pitches: [51, 55, 58, 62], startStep: 16, durationSteps: 7.8, velocity: 0.64 }, // Ebmaj7
  { pitches: [50, 53, 57, 60], startStep: 24, durationSteps: 7.8, velocity: 0.62 }, // Dm7
]);

const bassNotes = [
  makeNote('dh-bass', 0, 43, 0, 1.4, 0.94), // G2
  makeNote('dh-bass', 1, 43, 2, 1.0, 0.76), // G2
  makeNote('dh-bass', 2, 46, 3, 1.2, 0.88), // Bb2
  makeNote('dh-bass', 3, 43, 6, 1.5, 0.9), // G2
  makeNote('dh-bass', 4, 36, 8, 1.4, 0.94), // C2
  makeNote('dh-bass', 5, 43, 10, 1.2, 0.82), // G2
  makeNote('dh-bass', 6, 41, 13, 1.2, 0.84), // F2
  makeNote('dh-bass', 7, 43, 14, 1.4, 0.88), // G2
  makeNote('dh-bass', 8, 39, 16, 1.4, 0.94), // Eb2
  makeNote('dh-bass', 9, 39, 18, 1.0, 0.78), // Eb2
  makeNote('dh-bass', 10, 46, 19, 1.2, 0.86), // Bb2
  makeNote('dh-bass', 11, 39, 22, 1.4, 0.88), // Eb2
  makeNote('dh-bass', 12, 38, 24, 1.4, 0.94), // D2
  makeNote('dh-bass', 13, 45, 26, 1.2, 0.82), // A2
  makeNote('dh-bass', 14, 41, 29, 1.2, 0.84), // F2
  makeNote('dh-bass', 15, 38, 30, 1.5, 0.9), // D2
];

// Held minor7 chord blocks expanded via crisp upward 1/16 arpeggiator
const arpChords = makeChordProgression('dh-arp', [
  { pitches: [62, 65, 67], startStep: 0, durationSteps: 7.5, velocity: 0.62 }, // Gm7 top
  { pitches: [60, 63, 67], startStep: 8, durationSteps: 7.5, velocity: 0.62 }, // Cm7
  { pitches: [58, 62, 67], startStep: 16, durationSteps: 7.5, velocity: 0.64 }, // Ebmaj7
  { pitches: [57, 60, 65], startStep: 24, durationSteps: 7.5, velocity: 0.6 }, // Dm7
]);

export const deepHousePreset: SongPreset = {
  id: 'deep-house-groove',
  name: 'Deep House Groove',
  genre: 'Deep House / Club',
  description:
    'Bouncy 4-on-the-floor kick, hypnotic G-minor7 stabs, rolling sub bass, and wide plucked arps.',
  project: {
    version: 2,
    id: 'deep-house-groove',
    name: 'Deep House Groove',
    description:
      '124 BPM G-minor late-night club groove with FM organ stabs, punchy rolling bass, and swung hats.',
    bpm: 124,
    swing: 0.16,
    totalSteps: 32,
    rootNote: 7,
    scale: 'minor',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Minor7 Stabs',
        color: '#2dd4bf',
        volume: 0.68,
        pan: -0.14,
        mute: false,
        solo: false,
        delaySend: 0.54,
        reverbSend: 0.36,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'sine',
          osc2DetuneCents: 7,
          osc2Semitones: 12,
          oscMix: 0.38,
          fmIndex: 1.25,
          subLevel: 0.08,
          noiseLevel: 0.02,
          pulseWidth: 0.4,
          filterType: 'lowpass',
          filterCutoff: 760,
          filterResonance: 3.2,
          filterEnvAmount: 2900,
          ampEnv: { attack: 0.004, decay: 0.22, sustain: 0.16, release: 0.16 },
          filterEnv: { attack: 0.003, decay: 0.18, sustain: 0.12, release: 0.14 },
          lfoRate: 1.6,
          lfoDepth: 0.12,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Velvet Pad',
        color: '#818cf8',
        volume: 0.52,
        pan: 0.16,
        mute: false,
        solo: false,
        delaySend: 0.2,
        reverbSend: 0.62,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'triangle',
          osc2DetuneCents: -8,
          osc2Semitones: 0,
          oscMix: 0.34,
          fmIndex: 0.06,
          subLevel: 0.1,
          noiseLevel: 0.03,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1120,
          filterResonance: 1.3,
          filterEnvAmount: 650,
          ampEnv: { attack: 0.22, decay: 0.45, sustain: 0.76, release: 0.62 },
          filterEnv: { attack: 0.28, decay: 0.55, sustain: 0.45, release: 0.5 },
          lfoRate: 0.45,
          lfoDepth: 0.24,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Rolling Sub Bass',
        color: '#f59e0b',
        volume: 0.94,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0.04,
        reverbSend: 0.08,
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 0,
          osc2Semitones: 12,
          oscMix: 0.3,
          fmIndex: 0.62,
          subLevel: 0.68,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 280,
          filterResonance: 2.2,
          filterEnvAmount: 1150,
          ampEnv: { attack: 0.004, decay: 0.2, sustain: 0.34, release: 0.09 },
          filterEnv: { attack: 0.003, decay: 0.16, sustain: 0.1, release: 0.08 },
          lfoRate: 2.0,
          lfoDepth: 0,
          lfoTarget: 'none',
          lfoWave: 'sine',
          glide: 0.015,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Hypno Pluck Arp',
        color: '#38bdf8',
        volume: 0.46,
        pan: 0.34,
        mute: false,
        solo: false,
        delaySend: 0.56,
        reverbSend: 0.34,
        arp: {
          mode: 'up',
          rateSteps: 1,
          octaves: 2,
          gate: 0.45,
        },
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'triangle',
          osc2DetuneCents: 8,
          osc2Semitones: 0,
          oscMix: 0.4,
          fmIndex: 0.32,
          subLevel: 0,
          noiseLevel: 0.01,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1450,
          filterResonance: 2.6,
          filterEnvAmount: 2100,
          ampEnv: { attack: 0.002, decay: 0.11, sustain: 0.08, release: 0.1 },
          filterEnv: { attack: 0.002, decay: 0.1, sustain: 0.08, release: 0.09 },
          lfoRate: 1.4,
          lfoDepth: 0.15,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: arpChords,
      },
    ],
    drumTracks: [
      {
        id: 'kick',
        name: 'Kick',
        color: '#fb7185',
        volume: 0.96,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.95,
        decay: 1.02,
        steps: makeDrumPattern([
          0.98, 0, 0, 0, 0.94, 0, 0, 0, 0.98, 0, 0, 0, 0.94, 0, 0, 0,
          0.98, 0, 0, 0, 0.94, 0, 0, 0, 0.98, 0, 0, 0, 0.94, 0, 0, 0.45,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.52,
        pan: -0.1,
        mute: false,
        solo: false,
        tuning: 1.24,
        decay: 0.64,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0.36, 0, 0, 0, 0, 0, 0, 0.4, 0,
          0, 0, 0, 0, 0, 0, 0, 0.38, 0, 0, 0, 0, 0, 0, 0.42, 0.48,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.7,
        pan: -0.18,
        mute: false,
        solo: false,
        tuning: 1.16,
        decay: 0.96,
        steps: makeDrumPattern([
          0.34, 0.22, 0.88, 0.28, 0.32, 0.24, 0.9, 0.3, 0.34, 0.22, 0.88, 0.28, 0.32, 0.26, 0.92, 0.38,
          0.34, 0.22, 0.88, 0.28, 0.32, 0.24, 0.9, 0.3, 0.34, 0.22, 0.88, 0.32, 0.32, 0.3, 0.94, 0.42,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.82,
        pan: 0.14,
        mute: false,
        solo: false,
        tuning: 1.06,
        decay: 1.08,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.86, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0,
          0, 0, 0, 0, 0.86, 0, 0, 0, 0, 0, 0, 0, 0.92, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.44,
      delayMix: 0.3,
      reverbEnabled: true,
      reverbSize: 0.66,
      reverbDamping: 0.46,
      reverbMix: 0.28,
      chorusEnabled: true,
      chorusRate: 0.8,
      chorusDepth: 0.42,
      chorusMix: 0.26,
      driveEnabled: true,
      driveAmount: 0.2,
      limiterEnabled: true,
      masterVolume: 0.88,
    },
    arrangement: [
      {
        id: 'dh-intro',
        name: 'Intro',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.66,
      },
      {
        id: 'dh-verse',
        name: 'Groove Verse',
        color: '#2dd4bf',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'hihat', 'clap'],
        filterScale: 0.92,
      },
      {
        id: 'dh-drop',
        name: 'Chorus / Drop',
        color: '#f59e0b',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.18,
      },
      {
        id: 'dh-bridge',
        name: 'Club Break',
        color: '#818cf8',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.8,
      },
      {
        id: 'dh-outro',
        name: 'Outro',
        color: '#10b981',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.62,
      },
    ],
  },
};
