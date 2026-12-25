import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// G Harmonic Minor: G, A, A#, C, D, D#, F#
const leadNotes = [
  makeNote('cb-lead', 0, 79, 0, 1.5, 0.92), // G5
  makeNote('cb-lead', 1, 74, 2, 1.0, 0.82), // D5
  makeNote('cb-lead', 2, 78, 3, 1.0, 0.86), // F#5
  makeNote('cb-lead', 3, 79, 4, 2.0, 0.94), // G5
  makeNote('cb-lead', 4, 82, 6, 1.8, 0.92), // A#5

  makeNote('cb-lead', 5, 81, 8, 1.5, 0.9), // A5
  makeNote('cb-lead', 6, 79, 10, 1.0, 0.82), // G5
  makeNote('cb-lead', 7, 75, 11, 1.0, 0.86), // D#5
  makeNote('cb-lead', 8, 74, 12, 2.0, 0.9), // D5
  makeNote('cb-lead', 9, 75, 14, 1.8, 0.86), // D#5

  makeNote('cb-lead', 10, 72, 16, 1.5, 0.92), // C5
  makeNote('cb-lead', 11, 75, 18, 1.0, 0.84), // D#5
  makeNote('cb-lead', 12, 79, 19, 1.0, 0.88), // G5
  makeNote('cb-lead', 13, 84, 20, 2.0, 0.96), // C6
  makeNote('cb-lead', 14, 82, 22, 1.5, 0.9), // A#5

  makeNote('cb-lead', 15, 81, 24, 1.5, 0.92), // A5
  makeNote('cb-lead', 16, 78, 26, 1.5, 0.9), // F#5
  makeNote('cb-lead', 17, 74, 28, 1.5, 0.88), // D5
  makeNote('cb-lead', 18, 78, 30, 1.0, 0.92), // F#5
  makeNote('cb-lead', 19, 81, 31, 0.9, 0.96), // A5
];

const padNotes = makeChordProgression('cb-pad', [
  { pitches: [55, 58, 62], startStep: 0, durationSteps: 7.5, velocity: 0.62 }, // Gm
  { pitches: [51, 55, 58], startStep: 8, durationSteps: 7.5, velocity: 0.62 }, // Eb
  { pitches: [48, 51, 55], startStep: 16, durationSteps: 7.5, velocity: 0.62 }, // Cm
  { pitches: [50, 54, 57], startStep: 24, durationSteps: 7.5, velocity: 0.66 }, // D
]);

const bassBars = [
  [43, 55, 43, 46, 43, 55, 50, 46], // Gm
  [39, 51, 39, 43, 39, 51, 46, 43], // Eb
  [36, 48, 36, 39, 36, 48, 43, 39], // Cm
  [38, 50, 42, 54, 45, 57, 50, 42], // D7 climbing run
];
const bassNotes = bassBars.flatMap((bar, barIdx) =>
  bar.map((pitch, i) =>
    makeNote('cb-bass', barIdx * 8 + i, pitch, barIdx * 8 + i, 0.8, i % 2 === 0 ? 0.94 : 0.78),
  ),
);

const arpBars = [
  [67, 70, 74, 79, 74, 70, 67, 74], // Gm
  [63, 67, 70, 75, 70, 67, 63, 70], // Eb
  [60, 63, 67, 72, 67, 63, 60, 67], // Cm
  [62, 66, 69, 74, 78, 74, 69, 66], // D7
];
const arpNotes = arpBars.flatMap((bar, barIdx) =>
  bar.map((pitch, i) =>
    makeNote('cb-arp', barIdx * 8 + i, pitch, barIdx * 8 + i, 0.75, i % 4 === 0 ? 0.74 : 0.56),
  ),
);

export const chiptuneBossPreset: SongPreset = {
  id: 'chiptune-boss-theme',
  name: 'Chiptune Boss Theme',
  genre: 'Chiptune / Arcade',
  description: 'High-energy square/pulse-width lead, rapid G-harmonic-minor arpeggios, and punchy arcade drums.',
  project: {
    version: 1,
    id: 'chiptune-boss-theme',
    name: 'Chiptune Boss Theme',
    description: '152 BPM G-harmonic-minor final battle cue with pulse-width shimmer and octave bass.',
    bpm: 152,
    swing: 0,
    totalSteps: 32,
    rootNote: 7,
    scale: 'harmonicMinor',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Lead',
        color: '#22c55e',
        volume: 0.74,
        pan: -0.06,
        mute: false,
        solo: false,
        delaySend: 0.24,
        reverbSend: 0.16,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'square',
          osc2DetuneCents: 10,
          osc2Semitones: 12,
          oscMix: 0.24,
          fmIndex: 0,
          subLevel: 0.12,
          noiseLevel: 0,
          pulseWidth: 0.25,
          filterType: 'lowpass',
          filterCutoff: 9800,
          filterResonance: 1.4,
          filterEnvAmount: 1800,
          ampEnv: { attack: 0.002, decay: 0.14, sustain: 0.62, release: 0.08 },
          filterEnv: { attack: 0.002, decay: 0.16, sustain: 0.4, release: 0.08 },
          lfoRate: 7.4,
          lfoDepth: 0.12,
          lfoTarget: 'pitch',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Pad',
        color: '#a3e635',
        volume: 0.48,
        pan: -0.24,
        mute: false,
        solo: false,
        delaySend: 0.14,
        reverbSend: 0.22,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'saw',
          osc2DetuneCents: -8,
          osc2Semitones: 0,
          oscMix: 0.35,
          fmIndex: 0,
          subLevel: 0,
          noiseLevel: 0,
          pulseWidth: 0.35,
          filterType: 'lowpass',
          filterCutoff: 3200,
          filterResonance: 1.2,
          filterEnvAmount: 900,
          ampEnv: { attack: 0.01, decay: 0.22, sustain: 0.56, release: 0.14 },
          filterEnv: { attack: 0.01, decay: 0.25, sustain: 0.45, release: 0.12 },
          lfoRate: 3.5,
          lfoDepth: 0.15,
          lfoTarget: 'cutoff',
          lfoWave: 'square',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Bass',
        color: '#f97316',
        volume: 0.88,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0,
        reverbSend: 0.04,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'triangle',
          osc2DetuneCents: 0,
          osc2Semitones: -12,
          oscMix: 0.42,
          fmIndex: 0,
          subLevel: 0.36,
          noiseLevel: 0,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1950,
          filterResonance: 1.6,
          filterEnvAmount: 1400,
          ampEnv: { attack: 0.001, decay: 0.1, sustain: 0.42, release: 0.04 },
          filterEnv: { attack: 0.001, decay: 0.09, sustain: 0.2, release: 0.04 },
          lfoRate: 4.0,
          lfoDepth: 0,
          lfoTarget: 'none',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Arp',
        color: '#38bdf8',
        volume: 0.54,
        pan: 0.3,
        mute: false,
        solo: false,
        delaySend: 0.32,
        reverbSend: 0.18,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'square',
          osc2DetuneCents: 6,
          osc2Semitones: 0,
          oscMix: 0.2,
          fmIndex: 0,
          subLevel: 0,
          noiseLevel: 0,
          pulseWidth: 0.18,
          filterType: 'lowpass',
          filterCutoff: 7400,
          filterResonance: 1.5,
          filterEnvAmount: 1600,
          ampEnv: { attack: 0.001, decay: 0.08, sustain: 0.24, release: 0.05 },
          filterEnv: { attack: 0.001, decay: 0.08, sustain: 0.2, release: 0.05 },
          lfoRate: 8.0,
          lfoDepth: 0.08,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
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
        volume: 0.92,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 1.15,
        decay: 0.72,
        steps: makeDrumPattern([
          0.95, 0, 0, 0.72, 0, 0, 0.86, 0, 0.92, 0, 0, 0.72, 0, 0, 0.84, 0,
          0.95, 0, 0, 0.72, 0, 0, 0.86, 0, 0.94, 0, 0, 0.78, 0, 0, 0.88, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.82,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 1.28,
        decay: 0.62,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.92, 0, 0, 0.56,
          0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.88, 0.66, 0.8, 0.96,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.62,
        pan: -0.14,
        mute: false,
        solo: false,
        tuning: 1.32,
        decay: 0.48,
        steps: makeDrumPattern([
          0.74, 0.36, 0.68, 0.36, 0.74, 0.36, 0.68, 0.36, 0.74, 0.36, 0.68, 0.36, 0.74, 0.36, 0.68, 0.48,
          0.74, 0.36, 0.68, 0.36, 0.74, 0.36, 0.68, 0.36, 0.74, 0.36, 0.68, 0.44, 0.74, 0.56, 0.78, 0.68,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.62,
        pan: 0.14,
        mute: false,
        solo: false,
        tuning: 1.22,
        decay: 0.7,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.66, 0, 0, 0, 0, 0, 0, 0, 0.7, 0, 0, 0,
          0, 0, 0, 0, 0.66, 0, 0, 0, 0, 0, 0, 0, 0.82, 0, 0, 0.72,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 2,
      delayFeedback: 0.3,
      delayMix: 0.22,
      reverbEnabled: true,
      reverbSize: 0.44,
      reverbDamping: 0.52,
      reverbMix: 0.18,
      chorusEnabled: false,
      chorusRate: 1.5,
      chorusDepth: 0.25,
      chorusMix: 0.15,
      driveEnabled: true,
      driveAmount: 0.18,
      limiterEnabled: true,
      masterVolume: 0.9,
    },
    arrangement: [
      {
        id: 'cb-intro',
        name: 'Intro',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: ['track-bass', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.84,
      },
      {
        id: 'cb-verse',
        name: 'Phase One',
        color: '#a3e635',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat'],
        filterScale: 1.0,
      },
      {
        id: 'cb-chorus',
        name: 'Final Boss Drop',
        color: '#22c55e',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.18,
      },
      {
        id: 'cb-bridge',
        name: 'Interlude',
        color: '#f97316',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['snare', 'hihat', 'clap'],
        filterScale: 0.88,
      },
      {
        id: 'cb-outro',
        name: 'Victory Loop',
        color: '#10b981',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass'],
        activeDrumTrackIds: ['kick', 'snare', 'clap'],
        filterScale: 0.92,
      },
    ],
  },
};
