import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

const leadNotes = [
  makeNote('lf-lead', 0, 74, 2, 2.2, 0.72), // D5
  makeNote('lf-lead', 1, 72, 5, 1.5, 0.64), // C5
  makeNote('lf-lead', 2, 69, 7, 2.5, 0.76), // A4
  makeNote('lf-lead', 3, 71, 11, 2.0, 0.7), // B4
  makeNote('lf-lead', 4, 72, 14, 1.8, 0.66), // C5
  makeNote('lf-lead', 5, 76, 17, 2.8, 0.78), // E5
  makeNote('lf-lead', 6, 74, 21, 1.8, 0.68), // D5
  makeNote('lf-lead', 7, 72, 24, 2.5, 0.74), // C5
  makeNote('lf-lead', 8, 69, 28, 3.0, 0.68), // A4
];

const padNotes = makeChordProgression('lf-pad', [
  { pitches: [50, 53, 57, 60], startStep: 0, durationSteps: 7.2, velocity: 0.74 }, // Dm7
  { pitches: [55, 59, 62, 65], startStep: 8, durationSteps: 7.2, velocity: 0.72 }, // G7
  { pitches: [48, 52, 55, 59], startStep: 16, durationSteps: 7.2, velocity: 0.74 }, // Cmaj7
  { pitches: [57, 60, 64, 67], startStep: 24, durationSteps: 7.2, velocity: 0.72 }, // Am7
]);

const bassNotes = [
  makeNote('lf-bass', 0, 38, 0, 3.2, 0.9), // D2
  makeNote('lf-bass', 1, 41, 6, 1.8, 0.74), // F2
  makeNote('lf-bass', 2, 43, 8, 3.2, 0.88), // G2
  makeNote('lf-bass', 3, 47, 14, 1.6, 0.72), // B2
  makeNote('lf-bass', 4, 36, 16, 3.2, 0.9), // C2
  makeNote('lf-bass', 5, 43, 22, 1.6, 0.76), // G2
  makeNote('lf-bass', 6, 45, 24, 3.2, 0.88), // A2
  makeNote('lf-bass', 7, 40, 30, 1.6, 0.72), // E2
];

const arpNotes = [
  makeNote('lf-arp', 0, 65, 3, 1.5, 0.56),
  makeNote('lf-arp', 1, 69, 6, 1.5, 0.48),
  makeNote('lf-arp', 2, 71, 10, 1.5, 0.54),
  makeNote('lf-arp', 3, 65, 13, 1.5, 0.46),
  makeNote('lf-arp', 4, 67, 19, 1.5, 0.58),
  makeNote('lf-arp', 5, 71, 22, 1.5, 0.5),
  makeNote('lf-arp', 6, 72, 26, 1.5, 0.54),
  makeNote('lf-arp', 7, 67, 29, 1.5, 0.48),
];

export const lofiChordsPreset: SongPreset = {
  id: 'lofi-chill-chords',
  name: 'Lo-Fi Chill Chords',
  genre: 'Lo-Fi Hip-Hop / Jazzhop',
  description: 'Warm mellow Rhodes-style D-Dorian chords, dusty swung boom-bap drums, and gentle tape drive.',
  project: {
    version: 1,
    id: 'lofi-chill-chords',
    name: 'Lo-Fi Chill Chords',
    description: '88 BPM D-Dorian study beat with subtle pitch wobble, swing, and analog saturation.',
    bpm: 88,
    swing: 0.34,
    totalSteps: 32,
    rootNote: 2,
    scale: 'dorian',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Lead',
        color: '#fcd34d',
        volume: 0.66,
        pan: 0.14,
        mute: false,
        solo: false,
        delaySend: 0.32,
        reverbSend: 0.44,
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 6,
          osc2Semitones: 0,
          oscMix: 0.42,
          fmIndex: 0.14,
          subLevel: 0,
          noiseLevel: 0.04,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1950,
          filterResonance: 1.0,
          filterEnvAmount: 900,
          ampEnv: { attack: 0.028, decay: 0.34, sustain: 0.55, release: 0.36 },
          filterEnv: { attack: 0.02, decay: 0.28, sustain: 0.4, release: 0.3 },
          lfoRate: 1.8,
          lfoDepth: 0.09,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0.03,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Pad',
        color: '#fb923c',
        volume: 0.82,
        pan: -0.1,
        mute: false,
        solo: false,
        delaySend: 0.12,
        reverbSend: 0.46,
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'triangle',
          osc2DetuneCents: 5,
          osc2Semitones: 12,
          oscMix: 0.28,
          fmIndex: 0.38,
          subLevel: 0.1,
          noiseLevel: 0.045,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1450,
          filterResonance: 0.9,
          filterEnvAmount: 980,
          ampEnv: { attack: 0.014, decay: 0.58, sustain: 0.56, release: 0.48 },
          filterEnv: { attack: 0.01, decay: 0.45, sustain: 0.28, release: 0.38 },
          lfoRate: 1.15,
          lfoDepth: 0.07,
          lfoTarget: 'pitch',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Bass',
        color: '#f59e0b',
        volume: 0.92,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0,
        reverbSend: 0.08,
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 0,
          osc2Semitones: -12,
          oscMix: 0.48,
          fmIndex: 0,
          subLevel: 0.46,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 460,
          filterResonance: 1.2,
          filterEnvAmount: 380,
          ampEnv: { attack: 0.008, decay: 0.26, sustain: 0.62, release: 0.2 },
          filterEnv: { attack: 0.006, decay: 0.2, sustain: 0.25, release: 0.16 },
          lfoRate: 0.9,
          lfoDepth: 0,
          lfoTarget: 'none',
          lfoWave: 'sine',
          glide: 0.025,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Arp',
        color: '#fde68a',
        volume: 0.44,
        pan: -0.28,
        mute: false,
        solo: false,
        delaySend: 0.4,
        reverbSend: 0.42,
        patch: {
          osc1Wave: 'sine',
          osc2Wave: 'triangle',
          osc2DetuneCents: -4,
          osc2Semitones: 12,
          oscMix: 0.34,
          fmIndex: 0.72,
          subLevel: 0,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 2300,
          filterResonance: 1.0,
          filterEnvAmount: 1100,
          ampEnv: { attack: 0.005, decay: 0.28, sustain: 0.12, release: 0.32 },
          filterEnv: { attack: 0.004, decay: 0.22, sustain: 0.15, release: 0.24 },
          lfoRate: 2.2,
          lfoDepth: 0.05,
          lfoTarget: 'pitch',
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
        volume: 0.88,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.82,
        decay: 1.08,
        steps: makeDrumPattern([
          0.92, 0, 0, 0, 0, 0, 0, 0.54, 0, 0, 0.84, 0, 0, 0, 0, 0,
          0.9, 0, 0, 0, 0, 0, 0, 0.48, 0, 0, 0.82, 0, 0, 0, 0, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.74,
        pan: 0.04,
        mute: false,
        solo: false,
        tuning: 0.86,
        decay: 0.94,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.84, 0, 0, 0, 0, 0, 0, 0, 0.88, 0, 0, 0.28,
          0, 0, 0, 0, 0.84, 0, 0, 0, 0, 0, 0, 0, 0.86, 0, 0.3, 0,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.52,
        pan: -0.2,
        mute: false,
        solo: false,
        tuning: 0.88,
        decay: 0.72,
        steps: makeDrumPattern([
          0.56, 0, 0.36, 0, 0.58, 0, 0.32, 0, 0.56, 0, 0.42, 0, 0.58, 0, 0.34, 0.24,
          0.56, 0, 0.36, 0, 0.58, 0, 0.32, 0, 0.56, 0, 0.44, 0, 0.58, 0.26, 0.38, 0,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.48,
        pan: 0.18,
        mute: false,
        solo: false,
        tuning: 0.9,
        decay: 1.05,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.62, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.66, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.34,
      delayMix: 0.22,
      reverbEnabled: true,
      reverbSize: 0.62,
      reverbDamping: 0.64,
      reverbMix: 0.3,
      chorusEnabled: true,
      chorusRate: 0.7,
      chorusDepth: 0.38,
      chorusMix: 0.28,
      driveEnabled: true,
      driveAmount: 0.24,
      limiterEnabled: true,
      masterVolume: 0.94,
    },
  },
};
