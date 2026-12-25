import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// C Major: C, D, E, F, G, A, B
const leadNotes = [
  makeNote('wm-lead', 0, 76, 0, 2.0, 0.86), // E5
  makeNote('wm-lead', 1, 79, 2, 2.0, 0.82), // G5
  makeNote('wm-lead', 2, 84, 4, 2.5, 0.9), // C6
  makeNote('wm-lead', 3, 83, 7, 1.0, 0.78), // B5
  makeNote('wm-lead', 4, 81, 8, 2.0, 0.86), // A5
  makeNote('wm-lead', 5, 79, 10, 2.0, 0.82), // G5
  makeNote('wm-lead', 6, 76, 12, 2.5, 0.84), // E5
  makeNote('wm-lead', 7, 74, 15, 1.0, 0.76), // D5
  makeNote('wm-lead', 8, 72, 16, 2.0, 0.86), // C5
  makeNote('wm-lead', 9, 69, 18, 2.0, 0.8), // A4
  makeNote('wm-lead', 10, 72, 20, 2.0, 0.84), // C5
  makeNote('wm-lead', 11, 76, 22, 1.8, 0.82), // E5
  makeNote('wm-lead', 12, 74, 24, 2.0, 0.86), // D5
  makeNote('wm-lead', 13, 79, 26, 2.0, 0.88), // G5
  makeNote('wm-lead', 14, 77, 28, 1.8, 0.82), // F5
  makeNote('wm-lead', 15, 74, 30, 1.8, 0.8), // D5
];

const padNotes = makeChordProgression('wm-pad', [
  { pitches: [60, 64, 67, 71], startStep: 0, durationSteps: 7.8, velocity: 0.7 }, // Cmaj7
  { pitches: [57, 60, 64, 67], startStep: 8, durationSteps: 7.8, velocity: 0.68 }, // Am7
  { pitches: [53, 57, 60, 64], startStep: 16, durationSteps: 7.8, velocity: 0.7 }, // Fmaj7
  { pitches: [55, 59, 62, 64], startStep: 24, durationSteps: 7.8, velocity: 0.68 }, // G6
]);

const bassNotes = [
  makeNote('wm-bass', 0, 36, 0, 7.6, 0.88), // C2
  makeNote('wm-bass', 1, 45, 8, 7.6, 0.84), // A2
  makeNote('wm-bass', 2, 41, 16, 7.6, 0.88), // F2
  makeNote('wm-bass', 3, 43, 24, 7.6, 0.88), // G2
];

// Held bell chord spans expanded through cascading downward music-box arpeggiator
const arpChords = makeChordProgression('wm-arp', [
  { pitches: [67, 72, 76], startStep: 0, durationSteps: 7.8, velocity: 0.7 }, // C major high
  { pitches: [64, 69, 72], startStep: 8, durationSteps: 7.8, velocity: 0.68 }, // Am high
  { pitches: [65, 69, 72], startStep: 16, durationSteps: 7.8, velocity: 0.7 }, // F major high
  { pitches: [67, 71, 74], startStep: 24, durationSteps: 7.8, velocity: 0.68 }, // G major high
]);

export const winterMusicBoxPreset: SongPreset = {
  id: 'winter-music-box',
  name: 'Winter Music Box',
  genre: 'Holiday / Celesta',
  description:
    'Festive twinkling FM celesta and music-box bell arpeggios, cozy sleigh-bell hi-hats, and warm holiday pad.',
  project: {
    version: 2,
    id: 'winter-music-box',
    name: 'Winter Music Box',
    description:
      '108 BPM C-major winter wonderland miniature with crystalline FM bells, cascading snowflake arps, and warm hearthside chords.',
    bpm: 108,
    swing: 0.08,
    totalSteps: 32,
    rootNote: 0,
    scale: 'major',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Celesta Bells',
        color: '#bae6fd',
        volume: 0.74,
        pan: -0.14,
        mute: false,
        solo: false,
        delaySend: 0.46,
        reverbSend: 0.64,
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'sine',
          osc2DetuneCents: 4,
          osc2Semitones: 12,
          oscMix: 0.24,
          fmIndex: 2.05,
          subLevel: 0,
          noiseLevel: 0.01,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 6400,
          filterResonance: 1.0,
          filterEnvAmount: 2200,
          ampEnv: { attack: 0.003, decay: 0.58, sustain: 0.14, release: 0.92 },
          filterEnv: { attack: 0.002, decay: 0.42, sustain: 0.2, release: 0.65 },
          lfoRate: 3.4,
          lfoDepth: 0.05,
          lfoTarget: 'amp',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Warm Holiday Pad',
        color: '#fda4af',
        volume: 0.74,
        pan: 0.08,
        mute: false,
        solo: false,
        delaySend: 0.18,
        reverbSend: 0.74,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'triangle',
          osc2DetuneCents: -6,
          osc2Semitones: 0,
          oscMix: 0.42,
          fmIndex: 0.06,
          subLevel: 0.12,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1240,
          filterResonance: 1.0,
          filterEnvAmount: 720,
          ampEnv: { attack: 0.26, decay: 0.52, sustain: 0.84, release: 0.95 },
          filterEnv: { attack: 0.3, decay: 0.64, sustain: 0.52, release: 0.8 },
          lfoRate: 0.45,
          lfoDepth: 0.16,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Hearthside Bass',
        color: '#fcd34d',
        volume: 0.86,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0,
        reverbSend: 0.22,
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 2,
          osc2Semitones: 0,
          oscMix: 0.38,
          fmIndex: 0,
          subLevel: 0.46,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 420,
          filterResonance: 0.9,
          filterEnvAmount: 320,
          ampEnv: { attack: 0.06, decay: 0.38, sustain: 0.78, release: 0.52 },
          filterEnv: { attack: 0.08, decay: 0.4, sustain: 0.4, release: 0.42 },
          lfoRate: 0.6,
          lfoDepth: 0.08,
          lfoTarget: 'amp',
          lfoWave: 'sine',
          glide: 0.04,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Music Box Arp',
        color: '#e0f2fe',
        volume: 0.56,
        pan: 0.28,
        mute: false,
        solo: false,
        delaySend: 0.54,
        reverbSend: 0.66,
        arp: {
          mode: 'down',
          rateSteps: 1,
          octaves: 2,
          gate: 0.82,
        },
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'triangle',
          osc2DetuneCents: 3,
          osc2Semitones: 19,
          oscMix: 0.22,
          fmIndex: 1.75,
          subLevel: 0,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 5600,
          filterResonance: 1.1,
          filterEnvAmount: 1900,
          ampEnv: { attack: 0.002, decay: 0.32, sustain: 0.08, release: 0.54 },
          filterEnv: { attack: 0.002, decay: 0.26, sustain: 0.12, release: 0.4 },
          lfoRate: 2.4,
          lfoDepth: 0.06,
          lfoTarget: 'amp',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: arpChords,
      },
    ],
    drumTracks: [
      {
        id: 'kick',
        name: 'Soft Timpani',
        color: '#fb7185',
        volume: 0.76,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.78,
        decay: 1.42,
        steps: makeDrumPattern([
          0.84, 0, 0, 0, 0, 0, 0, 0, 0.76, 0, 0, 0, 0, 0, 0, 0,
          0.84, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0, 0, 0, 0.44, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Brush Snare',
        color: '#fbbf24',
        volume: 0.44,
        pan: -0.1,
        mute: false,
        solo: false,
        tuning: 1.06,
        decay: 0.88,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.48, 0, 0, 0, 0, 0, 0, 0, 0.56, 0, 0, 0,
          0, 0, 0, 0, 0.48, 0, 0, 0, 0, 0, 0, 0, 0.6, 0, 0, 0,
        ]),
      },
      {
        id: 'hihat',
        name: 'Sleigh Bells',
        color: '#34d399',
        volume: 0.64,
        pan: 0.22,
        mute: false,
        solo: false,
        tuning: 1.78,
        decay: 1.28,
        steps: makeDrumPattern([
          0.66, 0.28, 0.54, 0.34, 0.66, 0.28, 0.54, 0.36, 0.66, 0.28, 0.54, 0.34, 0.66, 0.32, 0.58, 0.42,
          0.66, 0.28, 0.54, 0.34, 0.66, 0.28, 0.54, 0.36, 0.66, 0.28, 0.54, 0.38, 0.68, 0.38, 0.62, 0.46,
        ]),
      },
      {
        id: 'clap',
        name: 'Frost Snap',
        color: '#f472b6',
        volume: 0.46,
        pan: -0.18,
        mute: false,
        solo: false,
        tuning: 1.26,
        decay: 1.15,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.56, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.62, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.44,
      delayMix: 0.32,
      reverbEnabled: true,
      reverbSize: 0.88,
      reverbDamping: 0.26,
      reverbMix: 0.46,
      chorusEnabled: true,
      chorusRate: 0.58,
      chorusDepth: 0.44,
      chorusMix: 0.3,
      driveEnabled: false,
      driveAmount: 0,
      limiterEnabled: true,
      masterVolume: 0.94,
    },
    arrangement: [
      {
        id: 'wm-intro',
        name: 'Intro',
        color: '#bae6fd',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.76,
      },
      {
        id: 'wm-verse',
        name: 'Music Box Verse',
        color: '#e0f2fe',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.94,
      },
      {
        id: 'wm-chorus',
        name: 'Chorus / Snowfall',
        color: '#fda4af',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.15,
      },
      {
        id: 'wm-bridge',
        name: 'Chiming Bridge',
        color: '#fcd34d',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.88,
      },
      {
        id: 'wm-outro',
        name: 'Outro',
        color: '#93c5fd',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.68,
      },
    ],
  },
};
