import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

const leadNotes = [
  makeNote('ms-lead', 0, 76, 0, 3, 0.88), // E5
  makeNote('ms-lead', 1, 79, 3, 1, 0.76), // G5
  makeNote('ms-lead', 2, 81, 4, 4, 0.92), // A5
  makeNote('ms-lead', 3, 77, 8, 3, 0.84), // F5
  makeNote('ms-lead', 4, 76, 11, 1, 0.74), // E5
  makeNote('ms-lead', 5, 72, 12, 4, 0.88), // C5
  makeNote('ms-lead', 6, 79, 16, 3, 0.9), // G5
  makeNote('ms-lead', 7, 76, 19, 1, 0.76), // E5
  makeNote('ms-lead', 8, 72, 20, 4, 0.86), // C5
  makeNote('ms-lead', 9, 74, 24, 2, 0.84), // D5
  makeNote('ms-lead', 10, 76, 26, 2, 0.88), // E5
  makeNote('ms-lead', 11, 71, 28, 3.5, 0.82), // B4
];

const padNotes = makeChordProgression('ms-pad', [
  { pitches: [57, 60, 64, 67], startStep: 0, durationSteps: 7.5, velocity: 0.68 }, // Am7
  { pitches: [53, 57, 60, 64], startStep: 8, durationSteps: 7.5, velocity: 0.68 }, // Fmaj7
  { pitches: [55, 60, 64, 67], startStep: 16, durationSteps: 7.5, velocity: 0.7 }, // C
  { pitches: [55, 59, 62, 67], startStep: 24, durationSteps: 7.5, velocity: 0.68 }, // G
]);

const bassRoots = [
  { root: 45, oct: 57 }, // A2 -> A3
  { root: 41, oct: 53 }, // F2 -> F3
  { root: 36, oct: 48 }, // C2 -> C3
  { root: 43, oct: 55 }, // G2 -> G3
];
const bassNotes = bassRoots.flatMap((bar, barIdx) => {
  const start = barIdx * 8;
  return [
    makeNote('ms-bass', barIdx * 4 + 0, bar.root, start, 1.7, 0.94),
    makeNote('ms-bass', barIdx * 4 + 1, bar.root, start + 2, 1.7, 0.86),
    makeNote('ms-bass', barIdx * 4 + 2, bar.root, start + 4, 1.7, 0.92),
    makeNote('ms-bass', barIdx * 4 + 3, bar.oct, start + 6, 1.4, 0.78),
  ];
});

const arpPatterns = [
  [69, 72, 76, 81, 76, 72, 69, 76], // Am
  [65, 69, 72, 77, 72, 69, 65, 72], // F
  [60, 64, 67, 72, 67, 64, 60, 67], // C
  [62, 67, 71, 74, 71, 67, 62, 71], // G
];
const arpNotes = arpPatterns.flatMap((chord, barIdx) =>
  chord.map((pitch, i) =>
    makeNote('ms-arp', barIdx * 8 + i, pitch, barIdx * 8 + i, 0.8, i % 2 === 0 ? 0.66 : 0.48),
  ),
);

export const midnightSynthwavePreset: SongPreset = {
  id: 'midnight-synthwave',
  name: 'Midnight Synthwave',
  genre: 'Outrun / Retrowave',
  description: 'Retro driving bass, shimmering supersaw chords, nostalgic lead, and crisp gated snare.',
  project: {
    version: 1,
    id: 'midnight-synthwave',
    name: 'Midnight Synthwave',
    description: '116 BPM A-minor outrun anthem built with PolyBLEP saws and vintage stereo chorus.',
    bpm: 116,
    swing: 0.06,
    totalSteps: 32,
    rootNote: 9,
    scale: 'minor',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'Lead',
        color: '#22d3ee',
        volume: 0.78,
        pan: 0.08,
        mute: false,
        solo: false,
        delaySend: 0.42,
        reverbSend: 0.34,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'square',
          osc2DetuneCents: 9,
          osc2Semitones: 0,
          oscMix: 0.32,
          fmIndex: 0.08,
          subLevel: 0.14,
          noiseLevel: 0.02,
          pulseWidth: 0.42,
          filterType: 'lowpass',
          filterCutoff: 3200,
          filterResonance: 2.4,
          filterEnvAmount: 2400,
          ampEnv: { attack: 0.012, decay: 0.24, sustain: 0.68, release: 0.28 },
          filterEnv: { attack: 0.008, decay: 0.32, sustain: 0.35, release: 0.26 },
          lfoRate: 5.2,
          lfoDepth: 0.12,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0.025,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Pad',
        color: '#a855f7',
        volume: 0.62,
        pan: -0.14,
        mute: false,
        solo: false,
        delaySend: 0.18,
        reverbSend: 0.58,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'saw',
          osc2DetuneCents: -7,
          osc2Semitones: 12,
          oscMix: 0.22,
          fmIndex: 0,
          subLevel: 0.12,
          noiseLevel: 0.03,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1550,
          filterResonance: 1.2,
          filterEnvAmount: 900,
          ampEnv: { attack: 0.18, decay: 0.42, sustain: 0.78, release: 0.65 },
          filterEnv: { attack: 0.22, decay: 0.6, sustain: 0.52, release: 0.6 },
          lfoRate: 0.6,
          lfoDepth: 0.22,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Bass',
        color: '#f97316',
        volume: 0.9,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0.04,
        reverbSend: 0.08,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'square',
          osc2DetuneCents: -6,
          osc2Semitones: 0,
          oscMix: 0.4,
          fmIndex: 0,
          subLevel: 0.55,
          noiseLevel: 0.01,
          pulseWidth: 0.46,
          filterType: 'lowpass',
          filterCutoff: 420,
          filterResonance: 3.1,
          filterEnvAmount: 1950,
          ampEnv: { attack: 0.004, decay: 0.18, sustain: 0.42, release: 0.09 },
          filterEnv: { attack: 0.003, decay: 0.16, sustain: 0.14, release: 0.08 },
          lfoRate: 2.0,
          lfoDepth: 0,
          lfoTarget: 'none',
          lfoWave: 'sine',
          glide: 0.01,
        },
        notes: bassNotes,
      },
      {
        id: 'track-arp',
        name: 'Arp',
        color: '#38bdf8',
        volume: 0.52,
        pan: 0.3,
        mute: false,
        solo: false,
        delaySend: 0.52,
        reverbSend: 0.28,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'saw',
          osc2DetuneCents: 11,
          osc2Semitones: 0,
          oscMix: 0.36,
          fmIndex: 0.22,
          subLevel: 0,
          noiseLevel: 0.02,
          pulseWidth: 0.32,
          filterType: 'lowpass',
          filterCutoff: 2400,
          filterResonance: 2.0,
          filterEnvAmount: 1800,
          ampEnv: { attack: 0.003, decay: 0.12, sustain: 0.18, release: 0.12 },
          filterEnv: { attack: 0.002, decay: 0.14, sustain: 0.1, release: 0.1 },
          lfoRate: 3.5,
          lfoDepth: 0.08,
          lfoTarget: 'cutoff',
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
        volume: 0.96,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.96,
        decay: 1.05,
        steps: makeDrumPattern([
          0.95, 0, 0, 0, 0.9, 0, 0, 0, 0.95, 0, 0, 0, 0.9, 0, 0, 0,
          0.95, 0, 0, 0, 0.9, 0, 0, 0, 0.95, 0, 0, 0, 0.9, 0, 0.45, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Snare',
        color: '#fbbf24',
        volume: 0.84,
        pan: 0.04,
        mute: false,
        solo: false,
        tuning: 0.94,
        decay: 1.38,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.92, 0, 0, 0,
          0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.92, 0, 0.42, 0.56,
        ]),
      },
      {
        id: 'hihat',
        name: 'Hi-Hat',
        color: '#34d399',
        volume: 0.62,
        pan: -0.18,
        mute: false,
        solo: false,
        tuning: 1.04,
        decay: 0.85,
        steps: makeDrumPattern([
          0.42, 0, 0.72, 0, 0.36, 0, 0.74, 0, 0.42, 0, 0.72, 0, 0.36, 0, 0.76, 0.32,
          0.42, 0, 0.72, 0, 0.36, 0, 0.74, 0, 0.42, 0, 0.72, 0, 0.36, 0.38, 0.7, 0.44,
        ]),
      },
      {
        id: 'clap',
        name: 'Clap',
        color: '#f472b6',
        volume: 0.68,
        pan: 0.16,
        mute: false,
        solo: false,
        tuning: 1.0,
        decay: 1.25,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.62, 0, 0, 0, 0, 0, 0, 0, 0.74, 0, 0, 0,
          0, 0, 0, 0, 0.62, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.44,
      delayMix: 0.34,
      reverbEnabled: true,
      reverbSize: 0.72,
      reverbDamping: 0.38,
      reverbMix: 0.32,
      chorusEnabled: true,
      chorusRate: 0.85,
      chorusDepth: 0.48,
      chorusMix: 0.36,
      driveEnabled: true,
      driveAmount: 0.16,
      limiterEnabled: true,
      masterVolume: 0.92,
    },
    arrangement: [
      {
        id: 'ms-intro',
        name: 'Intro',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat'],
        filterScale: 0.72,
      },
      {
        id: 'ms-verse',
        name: 'Verse',
        color: '#a855f7',
        repeats: 2,
        activeSynthTrackIds: ['track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat'],
        filterScale: 0.92,
      },
      {
        id: 'ms-chorus',
        name: 'Chorus / Drop',
        color: '#f43f5e',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.15,
      },
      {
        id: 'ms-bridge',
        name: 'Bridge',
        color: '#f59e0b',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.84,
      },
      {
        id: 'ms-outro',
        name: 'Outro',
        color: '#10b981',
        repeats: 1,
        activeSynthTrackIds: ['track-pad', 'track-bass'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.66,
      },
    ],
  },
};
