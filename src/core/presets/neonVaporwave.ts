import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// F Major: F, G, A, Bb, C, D, E
const leadNotes = [
  makeNote('nv-lead', 0, 72, 0, 3.0, 0.8), // C5
  makeNote('nv-lead', 1, 74, 3, 1.0, 0.72), // D5
  makeNote('nv-lead', 2, 76, 4, 3.5, 0.84), // E5
  makeNote('nv-lead', 3, 72, 8, 2.5, 0.78), // C5
  makeNote('nv-lead', 4, 69, 11, 2.5, 0.74), // A4
  makeNote('nv-lead', 5, 74, 14, 1.8, 0.76), // D5
  makeNote('nv-lead', 6, 77, 16, 3.5, 0.86), // F5
  makeNote('nv-lead', 7, 76, 20, 2.0, 0.78), // E5
  makeNote('nv-lead', 8, 74, 22, 1.8, 0.74), // D5
  makeNote('nv-lead', 9, 79, 24, 3.0, 0.84), // G5
  makeNote('nv-lead', 10, 76, 27, 1.5, 0.74), // E5
  makeNote('nv-lead', 11, 72, 29, 2.8, 0.78), // C5
];

const padNotes = makeChordProgression('nv-pad', [
  { pitches: [53, 57, 60, 64], startStep: 0, durationSteps: 7.8, velocity: 0.72 }, // Fmaj7
  { pitches: [50, 57, 60, 64], startStep: 8, durationSteps: 7.8, velocity: 0.7 }, // Dm9
  { pitches: [46, 53, 57, 62], startStep: 16, durationSteps: 7.8, velocity: 0.72 }, // Bbmaj7
  { pitches: [48, 55, 57, 62], startStep: 24, durationSteps: 7.8, velocity: 0.7 }, // C6/9
]);

const bassNotes = [
  makeNote('nv-bass', 0, 41, 0, 3.5, 0.9), // F2
  makeNote('nv-bass', 1, 41, 4, 2.0, 0.8), // F2
  makeNote('nv-bass', 2, 48, 6, 1.6, 0.74), // C3
  makeNote('nv-bass', 3, 38, 8, 3.5, 0.88), // D2
  makeNote('nv-bass', 4, 38, 12, 2.0, 0.8), // D2
  makeNote('nv-bass', 5, 45, 14, 1.6, 0.72), // A2
  makeNote('nv-bass', 6, 34, 16, 3.5, 0.92), // Bb1
  makeNote('nv-bass', 7, 34, 20, 2.0, 0.82), // Bb1
  makeNote('nv-bass', 8, 41, 22, 1.6, 0.74), // F2
  makeNote('nv-bass', 9, 36, 24, 3.5, 0.9), // C2
  makeNote('nv-bass', 10, 43, 28, 2.0, 0.8), // G2
  makeNote('nv-bass', 11, 36, 30, 1.8, 0.76), // C2
];

// Held chord spans expanded through the upDown 2-octave arpeggiator
const arpChords = makeChordProgression('nv-arp', [
  { pitches: [60, 64, 69], startStep: 0, durationSteps: 7.8, velocity: 0.68 }, // Fmaj7 upper triad
  { pitches: [57, 60, 64], startStep: 8, durationSteps: 7.8, velocity: 0.66 }, // Dm7 upper triad
  { pitches: [58, 62, 65], startStep: 16, durationSteps: 7.8, velocity: 0.68 }, // Bb triad
  { pitches: [60, 62, 67], startStep: 24, durationSteps: 7.8, velocity: 0.66 }, // Csus2
]);

export const neonVaporwavePreset: SongPreset = {
  id: 'neon-vaporwave',
  name: 'Neon Vaporwave',
  genre: 'Vaporwave / Chillwave',
  description:
    'Dreamy slowed chorus chords, warm analog bass, nostalgic FM arpeggio, and reverberant 80s drums.',
  project: {
    version: 2,
    id: 'neon-vaporwave',
    name: 'Neon Vaporwave',
    description:
      '92 BPM F-major VHS daydream drenched in lush stereo chorus, warm tape drive, and shimmering arpeggios.',
    bpm: 92,
    swing: 0.14,
    totalSteps: 32,
    rootNote: 5,
    scale: 'major',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'DX Brass Lead',
        color: '#f472b6',
        volume: 0.72,
        pan: 0.12,
        mute: false,
        solo: false,
        delaySend: 0.48,
        reverbSend: 0.56,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'triangle',
          osc2DetuneCents: 11,
          osc2Semitones: 0,
          oscMix: 0.38,
          fmIndex: 0.45,
          subLevel: 0.08,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 2150,
          filterResonance: 1.6,
          filterEnvAmount: 1500,
          ampEnv: { attack: 0.045, decay: 0.34, sustain: 0.7, release: 0.42 },
          filterEnv: { attack: 0.035, decay: 0.4, sustain: 0.42, release: 0.36 },
          lfoRate: 4.4,
          lfoDepth: 0.11,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0.035,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'VHS Chorus Pad',
        color: '#c084fc',
        volume: 0.74,
        pan: -0.14,
        mute: false,
        solo: false,
        delaySend: 0.24,
        reverbSend: 0.72,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'triangle',
          osc2DetuneCents: -9,
          osc2Semitones: 12,
          oscMix: 0.28,
          fmIndex: 0.08,
          subLevel: 0.12,
          noiseLevel: 0.04,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1320,
          filterResonance: 1.1,
          filterEnvAmount: 760,
          ampEnv: { attack: 0.28, decay: 0.55, sustain: 0.82, release: 0.9 },
          filterEnv: { attack: 0.34, decay: 0.7, sustain: 0.5, release: 0.75 },
          lfoRate: 0.55,
          lfoDepth: 0.18,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Warm Analog Bass',
        color: '#fb923c',
        volume: 0.9,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0.05,
        reverbSend: 0.12,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'sine',
          osc2DetuneCents: -5,
          osc2Semitones: 0,
          oscMix: 0.45,
          fmIndex: 0,
          subLevel: 0.52,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 420,
          filterResonance: 2.1,
          filterEnvAmount: 980,
          ampEnv: { attack: 0.008, decay: 0.24, sustain: 0.62, release: 0.16 },
          filterEnv: { attack: 0.006, decay: 0.22, sustain: 0.24, release: 0.14 },
          lfoRate: 1.2,
          lfoDepth: 0,
          lfoTarget: 'none',
          lfoWave: 'sine',
          glide: 0.03,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Mallsoft Arp',
        color: '#38bdf8',
        volume: 0.56,
        pan: 0.32,
        mute: false,
        solo: false,
        delaySend: 0.58,
        reverbSend: 0.52,
        arp: {
          mode: 'upDown',
          rateSteps: 2,
          octaves: 2,
          gate: 0.72,
        },
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 6,
          osc2Semitones: 12,
          oscMix: 0.34,
          fmIndex: 1.05,
          subLevel: 0,
          noiseLevel: 0.01,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 3100,
          filterResonance: 1.4,
          filterEnvAmount: 1650,
          ampEnv: { attack: 0.005, decay: 0.26, sustain: 0.2, release: 0.38 },
          filterEnv: { attack: 0.004, decay: 0.22, sustain: 0.18, release: 0.28 },
          lfoRate: 2.2,
          lfoDepth: 0.06,
          lfoTarget: 'pitch',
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
        volume: 0.9,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.84,
        decay: 1.32,
        steps: makeDrumPattern([
          0.92, 0, 0, 0, 0, 0, 0, 0.52, 0, 0, 0.84, 0, 0, 0, 0, 0,
          0.92, 0, 0, 0, 0, 0, 0, 0.48, 0, 0, 0.86, 0, 0, 0, 0.44, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.82,
        pan: 0.04,
        mute: false,
        solo: false,
        tuning: 0.78,
        decay: 1.58,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.86, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0,
          0, 0, 0, 0, 0.86, 0, 0, 0, 0, 0, 0, 0, 0.92, 0, 0, 0.46,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.54,
        pan: -0.22,
        mute: false,
        solo: false,
        tuning: 0.92,
        decay: 0.94,
        steps: makeDrumPattern([
          0.52, 0, 0.68, 0, 0.44, 0, 0.68, 0.28, 0.52, 0, 0.68, 0, 0.44, 0, 0.72, 0.3,
          0.52, 0, 0.68, 0, 0.44, 0, 0.68, 0.28, 0.52, 0, 0.68, 0, 0.44, 0.34, 0.72, 0.36,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.62,
        pan: 0.18,
        mute: false,
        solo: false,
        tuning: 0.86,
        decay: 1.42,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.54, 0, 0, 0, 0, 0, 0, 0, 0.72, 0, 0, 0,
          0, 0, 0, 0, 0.54, 0, 0, 0, 0, 0, 0, 0, 0.76, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.46,
      delayMix: 0.36,
      reverbEnabled: true,
      reverbSize: 0.86,
      reverbDamping: 0.48,
      reverbMix: 0.44,
      chorusEnabled: true,
      chorusRate: 0.55,
      chorusDepth: 0.72,
      chorusMix: 0.52,
      driveEnabled: true,
      driveAmount: 0.16,
      limiterEnabled: true,
      masterVolume: 0.92,
    },
    arrangement: [
      {
        id: 'nv-intro',
        name: 'Intro',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.68,
      },
      {
        id: 'nv-verse',
        name: 'Verse',
        color: '#c084fc',
        repeats: 2,
        activeSynthTrackIds: ['track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat'],
        filterScale: 0.9,
      },
      {
        id: 'nv-chorus',
        name: 'Chorus / Drop',
        color: '#f472b6',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.14,
      },
      {
        id: 'nv-bridge',
        name: 'Dream Bridge',
        color: '#fb923c',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.8,
      },
      {
        id: 'nv-outro',
        name: 'Outro',
        color: '#818cf8',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.64,
      },
    ],
  },
};
