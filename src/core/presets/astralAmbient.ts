import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

const leadNotes = [
  makeNote('aa-lead', 0, 76, 0, 3.5, 0.76), // E5
  makeNote('aa-lead', 1, 71, 4, 3.0, 0.7), // B4 (#4 Lydian!)
  makeNote('aa-lead', 2, 72, 8, 3.5, 0.74), // C5
  makeNote('aa-lead', 3, 79, 13, 2.5, 0.68), // G5
  makeNote('aa-lead', 4, 76, 16, 4.0, 0.78), // E5
  makeNote('aa-lead', 5, 74, 21, 2.5, 0.7), // D5
  makeNote('aa-lead', 6, 71, 24, 3.5, 0.72), // B4
  makeNote('aa-lead', 7, 69, 28, 3.5, 0.66), // A4
];

const padNotes = makeChordProgression('aa-pad', [
  { pitches: [53, 57, 60, 64], startStep: 0, durationSteps: 8, velocity: 0.74 }, // Fmaj7
  { pitches: [55, 59, 62, 69], startStep: 8, durationSteps: 8, velocity: 0.72 }, // G6/9
  { pitches: [52, 55, 59, 62], startStep: 16, durationSteps: 8, velocity: 0.72 }, // Em7
  { pitches: [53, 57, 59, 64], startStep: 24, durationSteps: 8, velocity: 0.76 }, // Fmaj7(#11)
]);

const bassNotes = [
  makeNote('aa-bass', 0, 41, 0, 7.5, 0.86), // F2
  makeNote('aa-bass', 1, 43, 8, 7.5, 0.82), // G2
  makeNote('aa-bass', 2, 40, 16, 7.5, 0.84), // E2
  makeNote('aa-bass', 3, 41, 24, 7.5, 0.86), // F2
];

const arpNotes = [
  makeNote('aa-arp', 0, 81, 2, 1.5, 0.62), // A5
  makeNote('aa-arp', 1, 84, 6, 1.5, 0.56), // C6
  makeNote('aa-arp', 2, 83, 10, 1.5, 0.6), // B5
  makeNote('aa-arp', 3, 79, 14, 1.5, 0.54), // G5
  makeNote('aa-arp', 4, 83, 18, 1.5, 0.58), // B5
  makeNote('aa-arp', 5, 86, 22, 1.5, 0.62), // D6
  makeNote('aa-arp', 6, 84, 26, 1.5, 0.58), // C6
  makeNote('aa-arp', 7, 81, 30, 1.8, 0.52), // A5
];

export const astralAmbientPreset: SongPreset = {
  id: 'astral-ambient',
  name: 'Astral Ambient',
  genre: 'Ambient / Downtempo',
  description: 'Lush evolving F-Lydian pads, crystalline FM chimes, and a sparse ethereal heartbeat.',
  project: {
    version: 1,
    id: 'astral-ambient',
    name: 'Astral Ambient',
    description: '84 BPM F-Lydian soundscape with deep algorithmic reverb and delicate bell harmonics.',
    bpm: 84,
    swing: 0,
    totalSteps: 32,
    rootNote: 5,
    scale: 'lydian',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Lead',
        color: '#67e8f9',
        volume: 0.72,
        pan: -0.18,
        mute: false,
        solo: false,
        delaySend: 0.68,
        reverbSend: 0.74,
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'sine',
          osc2DetuneCents: 3,
          osc2Semitones: 12,
          oscMix: 0.2,
          fmIndex: 1.65,
          subLevel: 0,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 4200,
          filterResonance: 0.9,
          filterEnvAmount: 1400,
          ampEnv: { attack: 0.015, decay: 0.85, sustain: 0.24, release: 1.45 },
          filterEnv: { attack: 0.01, decay: 0.65, sustain: 0.2, release: 0.9 },
          lfoRate: 2.8,
          lfoDepth: 0.08,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0.02,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Pad',
        color: '#c084fc',
        volume: 0.74,
        pan: 0.06,
        mute: false,
        solo: false,
        delaySend: 0.3,
        reverbSend: 0.86,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'triangle',
          osc2DetuneCents: -6,
          osc2Semitones: 12,
          oscMix: 0.35,
          fmIndex: 0.05,
          subLevel: 0.14,
          noiseLevel: 0.04,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1180,
          filterResonance: 1.0,
          filterEnvAmount: 780,
          ampEnv: { attack: 0.55, decay: 0.8, sustain: 0.82, release: 1.6 },
          filterEnv: { attack: 0.7, decay: 0.95, sustain: 0.55, release: 1.3 },
          lfoRate: 0.35,
          lfoDepth: 0.28,
          lfoTarget: 'cutoff',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Bass',
        color: '#60a5fa',
        volume: 0.82,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0,
        reverbSend: 0.28,
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'triangle',
          osc2DetuneCents: 2,
          osc2Semitones: 0,
          oscMix: 0.25,
          fmIndex: 0,
          subLevel: 0.42,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 340,
          filterResonance: 0.8,
          filterEnvAmount: 220,
          ampEnv: { attack: 0.18, decay: 0.45, sustain: 0.8, release: 0.8 },
          filterEnv: { attack: 0.2, decay: 0.5, sustain: 0.5, release: 0.6 },
          lfoRate: 0.4,
          lfoDepth: 0.12,
          lfoTarget: 'amp',
          lfoWave: 'sine',
          glide: 0.08,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Arp',
        color: '#f0abfc',
        volume: 0.48,
        pan: 0.36,
        mute: false,
        solo: false,
        delaySend: 0.76,
        reverbSend: 0.72,
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 7,
          osc2Semitones: 0,
          oscMix: 0.5,
          fmIndex: 1.9,
          subLevel: 0,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 3600,
          filterResonance: 1.1,
          filterEnvAmount: 1800,
          ampEnv: { attack: 0.008, decay: 0.48, sustain: 0.1, release: 0.9 },
          filterEnv: { attack: 0.005, decay: 0.42, sustain: 0.1, release: 0.7 },
          lfoRate: 1.6,
          lfoDepth: 0.1,
          lfoTarget: 'amp',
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
        volume: 0.72,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.78,
        decay: 1.65,
        steps: makeDrumPattern([
          0.78, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0,
          0.76, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.28,
        pan: -0.08,
        mute: false,
        solo: false,
        tuning: 0.85,
        decay: 1.5,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.36, 0, 0, 0,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.34,
        pan: 0.26,
        mute: false,
        solo: false,
        tuning: 0.92,
        decay: 1.4,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.34, 0, 0, 0, 0, 0, 0.26, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 0.34, 0, 0, 0, 0, 0, 0, 0, 0.3, 0, 0.24, 0,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.38,
        pan: -0.22,
        mute: false,
        solo: false,
        tuning: 0.82,
        decay: 1.9,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.44, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.48, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 6,
      delayFeedback: 0.56,
      delayMix: 0.44,
      reverbEnabled: true,
      reverbSize: 0.94,
      reverbDamping: 0.28,
      reverbMix: 0.56,
      chorusEnabled: true,
      chorusRate: 0.45,
      chorusDepth: 0.62,
      chorusMix: 0.46,
      driveEnabled: false,
      driveAmount: 0,
      limiterEnabled: true,
      masterVolume: 0.94,
    },
    arrangement: [
      {
        id: 'aa-intro',
        name: 'Intro',
        color: '#67e8f9',
        repeats: 1,
        activeSynthTrackIds: ['track-pad'],
        activeDrumTrackIds: [],
        filterScale: 0.7,
      },
      {
        id: 'aa-verse',
        name: 'Drift',
        color: '#c084fc',
        repeats: 2,
        activeSynthTrackIds: ['track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.92,
      },
      {
        id: 'aa-chorus',
        name: 'Chorus / Bloom',
        color: '#f0abfc',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.12,
      },
      {
        id: 'aa-bridge',
        name: 'Nebula Bridge',
        color: '#60a5fa',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.86,
      },
      {
        id: 'aa-outro',
        name: 'Outro',
        color: '#818cf8',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: [],
        filterScale: 0.62,
      },
    ],
  },
};
