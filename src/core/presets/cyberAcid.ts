import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

const acidBassNotes = [
  makeNote('ca-bass', 0, 40, 0, 0.9, 0.96), // E2
  makeNote('ca-bass', 1, 52, 1, 0.8, 0.82), // E3
  makeNote('ca-bass', 2, 40, 2, 0.9, 0.76), // E2
  makeNote('ca-bass', 3, 41, 3, 1.1, 0.94), // F2
  makeNote('ca-bass', 4, 40, 4, 0.85, 0.9), // E2
  makeNote('ca-bass', 5, 47, 6, 0.9, 0.86), // B2
  makeNote('ca-bass', 6, 41, 7, 0.9, 0.92), // F2
  makeNote('ca-bass', 7, 40, 8, 1.2, 0.95), // E2
  makeNote('ca-bass', 8, 43, 10, 0.9, 0.86), // G2
  makeNote('ca-bass', 9, 41, 11, 0.9, 0.92), // F2
  makeNote('ca-bass', 10, 40, 12, 0.9, 0.88), // E2
  makeNote('ca-bass', 11, 52, 13, 0.8, 0.96), // E3
  makeNote('ca-bass', 12, 53, 14, 0.85, 0.9), // F3
  makeNote('ca-bass', 13, 47, 15, 0.85, 0.84), // B2

  makeNote('ca-bass', 14, 40, 16, 0.9, 0.96), // E2
  makeNote('ca-bass', 15, 52, 17, 0.8, 0.84), // E3
  makeNote('ca-bass', 16, 40, 18, 0.9, 0.76), // E2
  makeNote('ca-bass', 17, 43, 19, 1.1, 0.94), // G2
  makeNote('ca-bass', 18, 41, 20, 0.85, 0.92), // F2
  makeNote('ca-bass', 19, 40, 22, 0.9, 0.85), // E2
  makeNote('ca-bass', 20, 50, 23, 0.9, 0.9), // D3
  makeNote('ca-bass', 21, 52, 24, 1.2, 0.95), // E3
  makeNote('ca-bass', 22, 48, 26, 0.9, 0.86), // C3
  makeNote('ca-bass', 23, 47, 27, 0.9, 0.92), // B2
  makeNote('ca-bass', 24, 43, 28, 0.9, 0.88), // G2
  makeNote('ca-bass', 25, 41, 29, 0.9, 0.94), // F2
  makeNote('ca-bass', 26, 40, 30, 0.85, 0.9), // E2
  makeNote('ca-bass', 27, 41, 31, 0.85, 0.92), // F2
];

const leadNotes = [
  makeNote('ca-lead', 0, 76, 0, 1.5, 0.86), // E5
  makeNote('ca-lead', 1, 77, 3, 1.2, 0.88), // F5
  makeNote('ca-lead', 2, 71, 6, 1.5, 0.78), // B4
  makeNote('ca-lead', 3, 72, 10, 1.5, 0.82), // C5
  makeNote('ca-lead', 4, 71, 14, 1.2, 0.78), // B4
  makeNote('ca-lead', 5, 76, 16, 1.5, 0.88), // E5
  makeNote('ca-lead', 6, 79, 19, 1.2, 0.84), // G5
  makeNote('ca-lead', 7, 77, 22, 1.5, 0.9), // F5
  makeNote('ca-lead', 8, 76, 26, 1.5, 0.82), // E5
  makeNote('ca-lead', 9, 74, 29, 2.0, 0.84), // D5
];

const padNotes = makeChordProgression('ca-pad', [
  { pitches: [52, 59, 64], startStep: 0, durationSteps: 7.5, velocity: 0.62 }, // E5 drone
  { pitches: [53, 60, 64], startStep: 8, durationSteps: 7.5, velocity: 0.62 }, // Fmaj7no3
  { pitches: [52, 59, 65], startStep: 16, durationSteps: 7.5, velocity: 0.64 }, // Phrygian tension
  { pitches: [55, 62, 67], startStep: 24, durationSteps: 7.5, velocity: 0.6 }, // G5
]);

const arpNotes = [
  64, 71, 65, 64, 76, 65, 71, 64,
  65, 72, 64, 65, 77, 64, 72, 65,
  64, 67, 71, 64, 76, 71, 67, 65,
  62, 67, 71, 65, 74, 71, 65, 64,
].map((pitch, step) => makeNote('ca-arp', step, pitch, step, 0.6, step % 4 === 0 ? 0.7 : 0.48));

export const cyberAcidPreset: SongPreset = {
  id: 'cyber-acid-303',
  name: 'Cyber Acid 303',
  genre: 'Acid Techno / Breakbeat',
  description: 'Resonant squelchy Phrygian acid bassline with stabby rave leads and tight breakbeat drums.',
  project: {
    version: 1,
    id: 'cyber-acid-303',
    name: 'Cyber Acid 303',
    description: '132 BPM E-Phrygian acid weapon with high-Q filter sweeps and analog drive.',
    bpm: 132,
    swing: 0.08,
    totalSteps: 32,
    rootNote: 4,
    scale: 'phrygian',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Lead',
        color: '#84cc16',
        volume: 0.66,
        pan: -0.1,
        mute: false,
        solo: false,
        delaySend: 0.48,
        reverbSend: 0.24,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'saw',
          osc2DetuneCents: 14,
          osc2Semitones: 0,
          oscMix: 0.45,
          fmIndex: 0.55,
          subLevel: 0.1,
          noiseLevel: 0.03,
          pulseWidth: 0.28,
          filterType: 'lowpass',
          filterCutoff: 1450,
          filterResonance: 4.8,
          filterEnvAmount: 3600,
          ampEnv: { attack: 0.004, decay: 0.16, sustain: 0.28, release: 0.14 },
          filterEnv: { attack: 0.003, decay: 0.15, sustain: 0.12, release: 0.12 },
          lfoRate: 6.4,
          lfoDepth: 0.16,
          lfoTarget: 'cutoff',
          lfoWave: 'saw',
          glide: 0.015,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Pad',
        color: '#14b8a6',
        volume: 0.48,
        pan: -0.2,
        mute: false,
        solo: false,
        delaySend: 0.22,
        reverbSend: 0.52,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'triangle',
          osc2DetuneCents: -10,
          osc2Semitones: 0,
          oscMix: 0.25,
          fmIndex: 0.12,
          subLevel: 0.08,
          noiseLevel: 0.05,
          pulseWidth: 0.5,
          filterType: 'bandpass',
          filterCutoff: 1150,
          filterResonance: 1.8,
          filterEnvAmount: 650,
          ampEnv: { attack: 0.14, decay: 0.35, sustain: 0.72, release: 0.42 },
          filterEnv: { attack: 0.25, decay: 0.45, sustain: 0.45, release: 0.45 },
          lfoRate: 0.55,
          lfoDepth: 0.32,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Bass',
        color: '#facc15',
        volume: 0.94,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0.22,
        reverbSend: 0.06,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'square',
          osc2DetuneCents: 0,
          osc2Semitones: 0,
          oscMix: 0.28,
          fmIndex: 0,
          subLevel: 0.38,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 280,
          filterResonance: 9.8,
          filterEnvAmount: 4200,
          ampEnv: { attack: 0.002, decay: 0.15, sustain: 0.35, release: 0.06 },
          filterEnv: { attack: 0.002, decay: 0.14, sustain: 0.08, release: 0.05 },
          lfoRate: 1.1,
          lfoDepth: 0.18,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
          glide: 0.04,
        },
        notes: acidBassNotes,
      },
      {
        id: 'track-arp',
        name: 'Arp',
        color: '#06b6d4',
        volume: 0.48,
        pan: 0.32,
        mute: false,
        solo: false,
        delaySend: 0.54,
        reverbSend: 0.2,
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 5,
          osc2Semitones: 12,
          oscMix: 0.42,
          fmIndex: 1.25,
          subLevel: 0,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 2900,
          filterResonance: 2.2,
          filterEnvAmount: 2200,
          ampEnv: { attack: 0.002, decay: 0.085, sustain: 0.08, release: 0.08 },
          filterEnv: { attack: 0.002, decay: 0.09, sustain: 0.05, release: 0.08 },
          lfoRate: 4.0,
          lfoDepth: 0,
          lfoTarget: 'none',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: arpNotes,
      },
    ],
    drumTracks: [
      {
        id: 'kick',
        name: 'Kick',
        color: '#fb7185',
        volume: 0.98,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 1.02,
        decay: 0.95,
        steps: makeDrumPattern([
          0.98, 0, 0, 0, 0, 0, 0.84, 0, 0, 0, 0.92, 0, 0, 0, 0.4, 0,
          0.98, 0, 0, 0, 0, 0, 0.82, 0, 0.92, 0, 0, 0, 0, 0, 0.72, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.84,
        pan: 0.02,
        mute: false,
        solo: false,
        tuning: 1.12,
        decay: 0.82,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.92, 0, 0, 0, 0, 0, 0, 0, 0.86, 0, 0, 0.56,
          0, 0, 0, 0, 0.94, 0, 0, 0, 0, 0, 0.48, 0, 0.9, 0, 0, 0.58,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.68,
        pan: -0.22,
        mute: false,
        solo: false,
        tuning: 1.18,
        decay: 0.76,
        steps: makeDrumPattern([
          0.6, 0.3, 0.82, 0.28, 0.5, 0.32, 0.82, 0.36, 0.6, 0.3, 0.82, 0.28, 0.5, 0.38, 0.86, 0.44,
          0.6, 0.3, 0.82, 0.28, 0.5, 0.32, 0.82, 0.36, 0.6, 0.3, 0.82, 0.34, 0.5, 0.42, 0.88, 0.52,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.7,
        pan: 0.14,
        mute: false,
        solo: false,
        tuning: 1.08,
        decay: 0.92,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.84, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.88, 0, 0, 0.42,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.52,
      delayMix: 0.36,
      reverbEnabled: true,
      reverbSize: 0.58,
      reverbDamping: 0.45,
      reverbMix: 0.24,
      chorusEnabled: false,
      chorusRate: 1.2,
      chorusDepth: 0.35,
      chorusMix: 0.2,
      driveEnabled: true,
      driveAmount: 0.32,
      limiterEnabled: true,
      masterVolume: 0.92,
    },
    arrangement: [
      {
        id: 'ca-intro',
        name: 'Intro',
        color: '#84cc16',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.66,
      },
      {
        id: 'ca-verse',
        name: 'Acid Build',
        color: '#14b8a6',
        repeats: 2,
        activeSynthTrackIds: ['track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat'],
        filterScale: 0.94,
      },
      {
        id: 'ca-drop',
        name: 'Chorus / Drop',
        color: '#facc15',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.2,
      },
      {
        id: 'ca-bridge',
        name: 'Breakdown',
        color: '#06b6d4',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.78,
      },
      {
        id: 'ca-outro',
        name: 'Outro',
        color: '#22c55e',
        repeats: 1,
        activeSynthTrackIds: ['track-bass', 'track-pad'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.64,
      },
    ],
  },
};
