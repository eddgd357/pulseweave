import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// E Natural Minor: E, F#, G, A, B, C, D
const leadNotes = [
  makeNote('ld-lead', 0, 76, 0, 3.0, 0.86), // E5
  makeNote('ld-lead', 1, 78, 3, 1.5, 0.8), // F#5
  makeNote('ld-lead', 2, 79, 5, 2.5, 0.88), // G5
  makeNote('ld-lead', 3, 83, 8, 3.5, 0.92), // B5
  makeNote('ld-lead', 4, 79, 12, 2.0, 0.82), // G5
  makeNote('ld-lead', 5, 78, 14, 1.8, 0.8), // F#5
  makeNote('ld-lead', 6, 79, 16, 3.0, 0.88), // G5
  makeNote('ld-lead', 7, 81, 19, 1.5, 0.84), // A5
  makeNote('ld-lead', 8, 83, 21, 2.8, 0.9), // B5
  makeNote('ld-lead', 9, 86, 24, 3.0, 0.92), // D6
  makeNote('ld-lead', 10, 81, 27, 2.0, 0.84), // A5
  makeNote('ld-lead', 11, 78, 29, 2.8, 0.82), // F#5
];

const padNotes = makeChordProgression('ld-pad', [
  { pitches: [52, 55, 59, 66], startStep: 0, durationSteps: 7.8, velocity: 0.68 }, // Em9
  { pitches: [48, 55, 59, 64], startStep: 8, durationSteps: 7.8, velocity: 0.68 }, // Cmaj7
  { pitches: [55, 59, 62, 66], startStep: 16, durationSteps: 7.8, velocity: 0.7 }, // Gmaj7
  { pitches: [47, 54, 57, 62], startStep: 24, durationSteps: 7.8, velocity: 0.68 }, // Bm7
]);

const bassNotes = [
  makeNote('ld-bass', 0, 40, 0, 5.5, 0.92), // E2
  makeNote('ld-bass', 1, 43, 6, 1.8, 0.84), // G2
  makeNote('ld-bass', 2, 36, 8, 5.5, 0.92), // C2
  makeNote('ld-bass', 3, 38, 14, 1.8, 0.84), // D2
  makeNote('ld-bass', 4, 31, 16, 5.5, 0.94), // G1
  makeNote('ld-bass', 5, 33, 22, 1.8, 0.84), // A1
  makeNote('ld-bass', 6, 35, 24, 5.5, 0.92), // B1
  makeNote('ld-bass', 7, 38, 30, 1.8, 0.86), // D2
];

// Held liquid piano/bell chords expanded via shimmering upward 1/8 arpeggiator
const arpChords = makeChordProgression('ld-arp', [
  { pitches: [64, 67, 71], startStep: 0, durationSteps: 7.8, velocity: 0.66 }, // Em
  { pitches: [60, 64, 67], startStep: 8, durationSteps: 7.8, velocity: 0.66 }, // C
  { pitches: [62, 66, 67], startStep: 16, durationSteps: 7.8, velocity: 0.68 }, // Gmaj7
  { pitches: [59, 62, 66], startStep: 24, durationSteps: 7.8, velocity: 0.66 }, // Bm
]);

export const liquidDnbPreset: SongPreset = {
  id: 'liquid-dnb',
  name: 'Liquid DnB',
  genre: 'Liquid Drum & Bass',
  description:
    'Brisk 172 BPM syncopated breakbeat, warm rolling Reese bass, lush E-minor pads, and sparkling lead.',
  project: {
    version: 2,
    id: 'liquid-dnb',
    name: 'Liquid DnB',
    description:
      '172 BPM E-minor atmospheric drum and bass with gliding Reese sub, silky vocal lead, and crisp two-step breaks.',
    bpm: 172,
    swing: 0.04,
    totalSteps: 32,
    rootNote: 4,
    scale: 'minor',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Sparkling Lead',
        color: '#22d3ee',
        volume: 0.72,
        pan: 0.1,
        mute: false,
        solo: false,
        delaySend: 0.52,
        reverbSend: 0.54,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'sine',
          osc2DetuneCents: 10,
          osc2Semitones: 12,
          oscMix: 0.34,
          fmIndex: 0.24,
          subLevel: 0.06,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 3400,
          filterResonance: 2.0,
          filterEnvAmount: 2100,
          ampEnv: { attack: 0.015, decay: 0.24, sustain: 0.66, release: 0.34 },
          filterEnv: { attack: 0.012, decay: 0.28, sustain: 0.38, release: 0.28 },
          lfoRate: 5.6,
          lfoDepth: 0.09,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0.055,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Atmosphere Pad',
        color: '#a855f7',
        volume: 0.62,
        pan: -0.14,
        mute: false,
        solo: false,
        delaySend: 0.26,
        reverbSend: 0.76,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'triangle',
          osc2DetuneCents: -9,
          osc2Semitones: 12,
          oscMix: 0.32,
          fmIndex: 0.05,
          subLevel: 0.1,
          noiseLevel: 0.03,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1500,
          filterResonance: 1.1,
          filterEnvAmount: 820,
          ampEnv: { attack: 0.2, decay: 0.42, sustain: 0.8, release: 0.75 },
          filterEnv: { attack: 0.24, decay: 0.55, sustain: 0.52, release: 0.65 },
          lfoRate: 0.5,
          lfoDepth: 0.22,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Rolling Reese Bass',
        color: '#10b981',
        volume: 0.92,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0.04,
        reverbSend: 0.12,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'saw',
          osc2DetuneCents: 26,
          osc2Semitones: 0,
          oscMix: 0.5,
          fmIndex: 0.08,
          subLevel: 0.68,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 360,
          filterResonance: 2.4,
          filterEnvAmount: 780,
          ampEnv: { attack: 0.015, decay: 0.28, sustain: 0.78, release: 0.22 },
          filterEnv: { attack: 0.04, decay: 0.42, sustain: 0.36, release: 0.2 },
          lfoRate: 1.4,
          lfoDepth: 0.22,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0.065,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Liquid Keys Arp',
        color: '#f472b6',
        volume: 0.54,
        pan: 0.32,
        mute: false,
        solo: false,
        delaySend: 0.56,
        reverbSend: 0.48,
        arp: {
          mode: 'up',
          rateSteps: 2,
          octaves: 2,
          gate: 0.68,
        },
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'triangle',
          osc2DetuneCents: 5,
          osc2Semitones: 12,
          oscMix: 0.36,
          fmIndex: 1.2,
          subLevel: 0,
          noiseLevel: 0.01,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 3800,
          filterResonance: 1.3,
          filterEnvAmount: 1600,
          ampEnv: { attack: 0.004, decay: 0.24, sustain: 0.18, release: 0.28 },
          filterEnv: { attack: 0.003, decay: 0.2, sustain: 0.16, release: 0.22 },
          lfoRate: 2.6,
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
        name: 'Kick',
        color: '#fb7185',
        volume: 0.94,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 1.08,
        decay: 0.78,
        steps: makeDrumPattern([
          0.98, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0,
          0.98, 0, 0, 0, 0, 0, 0.56, 0, 0, 0, 0.92, 0, 0, 0, 0, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Break Snare',
        color: '#fbbf24',
        volume: 0.86,
        pan: 0.03,
        mute: false,
        solo: false,
        tuning: 1.32,
        decay: 0.66,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.94, 0, 0, 0.42, 0, 0.38, 0, 0, 0.94, 0, 0, 0.48,
          0, 0, 0, 0, 0.94, 0, 0, 0.44, 0, 0.4, 0, 0, 0.96, 0, 0.46, 0.58,
        ]),
      },
      {
        id: 'hihat',
        name: 'Break Hat',
        color: '#34d399',
        volume: 0.64,
        pan: -0.2,
        mute: false,
        solo: false,
        tuning: 1.28,
        decay: 0.58,
        steps: makeDrumPattern([
          0.74, 0.32, 0.82, 0.34, 0.64, 0.36, 0.84, 0.38, 0.74, 0.32, 0.82, 0.34, 0.64, 0.38, 0.86, 0.46,
          0.74, 0.32, 0.82, 0.34, 0.64, 0.36, 0.84, 0.38, 0.74, 0.32, 0.82, 0.38, 0.64, 0.44, 0.88, 0.52,
        ]),
      },
      {
        id: 'clap',
        name: 'Air Clap',
        color: '#f472b6',
        volume: 0.58,
        pan: 0.16,
        mute: false,
        solo: false,
        tuning: 1.2,
        decay: 0.84,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.62, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0,
          0, 0, 0, 0, 0.62, 0, 0, 0, 0, 0, 0, 0, 0.84, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.42,
      delayMix: 0.3,
      reverbEnabled: true,
      reverbSize: 0.78,
      reverbDamping: 0.36,
      reverbMix: 0.34,
      chorusEnabled: true,
      chorusRate: 0.72,
      chorusDepth: 0.48,
      chorusMix: 0.32,
      driveEnabled: true,
      driveAmount: 0.14,
      limiterEnabled: true,
      masterVolume: 0.9,
    },
    arrangement: [
      {
        id: 'ld-intro',
        name: 'Intro',
        color: '#a855f7',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.72,
      },
      {
        id: 'ld-verse',
        name: 'Roller Verse',
        color: '#10b981',
        repeats: 2,
        activeSynthTrackIds: ['track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat'],
        filterScale: 0.94,
      },
      {
        id: 'ld-drop',
        name: 'Chorus / Drop',
        color: '#22d3ee',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.18,
      },
      {
        id: 'ld-bridge',
        name: 'Liquid Break',
        color: '#f472b6',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.8,
      },
      {
        id: 'ld-outro',
        name: 'Outro',
        color: '#6366f1',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.66,
      },
    ],
  },
};
