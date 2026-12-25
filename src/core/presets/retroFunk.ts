import type { SongPreset } from '../types';
import { makeChordProgression, makeDrumPattern, makeNote } from './helpers';

// Bb Dorian: Bb, C, Db, Eb, F, G, Ab
const clavHits: Array<{ step: number; dur: number; pitches: number[]; vel: number }> = [
  { step: 0, dur: 0.9, pitches: [58, 61, 65, 68], vel: 0.88 }, // Bbm7
  { step: 2, dur: 0.8, pitches: [58, 61, 65, 68], vel: 0.74 },
  { step: 5, dur: 1.1, pitches: [60, 63, 67, 70], vel: 0.84 }, // Cm7 passing stab
  { step: 8, dur: 0.9, pitches: [55, 58, 61, 65], vel: 0.88 }, // Eb9
  { step: 11, dur: 0.85, pitches: [55, 58, 61, 65], vel: 0.76 },
  { step: 14, dur: 1.1, pitches: [58, 61, 65, 68], vel: 0.82 }, // Bbm7 pickup
  { step: 16, dur: 0.9, pitches: [58, 61, 65, 68], vel: 0.88 }, // Bbm7
  { step: 18, dur: 0.8, pitches: [58, 61, 65, 68], vel: 0.74 },
  { step: 21, dur: 1.1, pitches: [60, 63, 67, 70], vel: 0.86 }, // Cm7
  { step: 24, dur: 0.9, pitches: [56, 60, 63, 65], vel: 0.88 }, // Ab6
  { step: 27, dur: 0.9, pitches: [55, 58, 61, 65], vel: 0.82 }, // Eb9
  { step: 30, dur: 1.0, pitches: [58, 61, 65, 68], vel: 0.86 }, // Bbm7
];
const leadNotes = clavHits.flatMap((hit, idx) =>
  hit.pitches.map((pitch, pIdx) =>
    makeNote('rf-lead', idx * 4 + pIdx, pitch, hit.step, hit.dur, hit.vel),
  ),
);

const padNotes = makeChordProgression('rf-pad', [
  { pitches: [58, 61, 65, 68], startStep: 0, durationSteps: 7.2, velocity: 0.62 }, // Bbm7
  { pitches: [55, 58, 61, 65], startStep: 8, durationSteps: 7.2, velocity: 0.62 }, // Eb9
  { pitches: [58, 61, 65, 68], startStep: 16, durationSteps: 7.2, velocity: 0.64 }, // Bbm7
  { pitches: [56, 60, 63, 65], startStep: 24, durationSteps: 3.6, velocity: 0.62 }, // Ab6
  { pitches: [55, 58, 61, 65], startStep: 28, durationSteps: 3.6, velocity: 0.64 }, // Eb9
]);

const bassNotes = [
  makeNote('rf-bass', 0, 34, 0, 1.4, 0.96), // Bb1
  makeNote('rf-bass', 1, 46, 2, 0.85, 0.88), // Bb2 slap octave
  makeNote('rf-bass', 2, 34, 3, 0.9, 0.82), // Bb1
  makeNote('rf-bass', 3, 37, 5, 0.9, 0.86), // Db2
  makeNote('rf-bass', 4, 39, 6, 1.2, 0.9), // Eb2
  makeNote('rf-bass', 5, 39, 8, 1.4, 0.96), // Eb2
  makeNote('rf-bass', 6, 51, 10, 0.85, 0.86), // Eb3 pop
  makeNote('rf-bass', 7, 43, 12, 0.9, 0.86), // G2 (Dorian 6th)
  makeNote('rf-bass', 8, 41, 14, 1.2, 0.9), // F2
  makeNote('rf-bass', 9, 34, 16, 1.4, 0.96), // Bb1
  makeNote('rf-bass', 10, 46, 18, 0.85, 0.88), // Bb2
  makeNote('rf-bass', 11, 44, 20, 0.9, 0.84), // Ab2
  makeNote('rf-bass', 12, 41, 22, 1.2, 0.9), // F2
  makeNote('rf-bass', 13, 44, 24, 1.4, 0.94), // Ab2
  makeNote('rf-bass', 14, 43, 26, 0.9, 0.86), // G2
  makeNote('rf-bass', 15, 39, 28, 1.4, 0.92), // Eb2
  makeNote('rf-bass', 16, 36, 30, 1.2, 0.88), // C2 turnaround
];

// Held boogie chord spans expanded through deterministic seeded random arpeggiator
const arpChords = makeChordProgression('rf-arp', [
  { pitches: [65, 68, 70, 73], startStep: 0, durationSteps: 7.6, velocity: 0.64 }, // Bbm7 upper
  { pitches: [63, 67, 70, 73], startStep: 8, durationSteps: 7.6, velocity: 0.64 }, // Eb7 upper
  { pitches: [65, 68, 70, 73], startStep: 16, durationSteps: 7.6, velocity: 0.66 }, // Bbm7 upper
  { pitches: [63, 67, 68, 72], startStep: 24, durationSteps: 7.6, velocity: 0.64 }, // Abmaj7/Eb
]);

export const retroFunkPreset: SongPreset = {
  id: 'retro-funk-boogie',
  name: 'Retro Funk Boogie',
  genre: 'Electro-Funk / Boogie',
  description:
    'Funky Bb-Dorian FM clavinet stabs, rubbery slap synth bass, deterministic sparkle arp, and swung disco hats.',
  project: {
    version: 2,
    id: 'retro-funk-boogie',
    name: 'Retro Funk Boogie',
    description:
      '112 BPM Bb-Dorian electro-boogie pocket with gritty FM clav, octave slap bass, and disco handclaps.',
    bpm: 112,
    swing: 0.22,
    totalSteps: 32,
    rootNote: 10,
    scale: 'dorian',
    synthTracks: [
      {
        id: 'track-lead',
        name: 'FM Clavinet',
        color: '#facc15',
        volume: 0.72,
        pan: -0.18,
        mute: false,
        solo: false,
        delaySend: 0.34,
        reverbSend: 0.26,
        patch: {
          osc1Wave: 'square',
          osc2Wave: 'saw',
          osc2DetuneCents: 6,
          osc2Semitones: 12,
          oscMix: 0.42,
          fmIndex: 1.45,
          subLevel: 0,
          noiseLevel: 0.03,
          pulseWidth: 0.26,
          filterType: 'lowpass',
          filterCutoff: 1180,
          filterResonance: 4.2,
          filterEnvAmount: 3600,
          ampEnv: { attack: 0.002, decay: 0.16, sustain: 0.14, release: 0.1 },
          filterEnv: { attack: 0.002, decay: 0.14, sustain: 0.12, release: 0.09 },
          lfoRate: 3.2,
          lfoDepth: 0.08,
          lfoTarget: 'cutoff',
          lfoWave: 'triangle',
          glide: 0,
        },
        notes: leadNotes,
      },
      {
        id: 'track-pad',
        name: 'Boogie Brass',
        color: '#fb7185',
        volume: 0.56,
        pan: 0.2,
        mute: false,
        solo: false,
        delaySend: 0.18,
        reverbSend: 0.42,
        patch: {
          osc1Wave: 'supersaw',
          osc2Wave: 'saw',
          osc2DetuneCents: -9,
          osc2Semitones: 0,
          oscMix: 0.3,
          fmIndex: 0.14,
          subLevel: 0.1,
          noiseLevel: 0.02,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 1480,
          filterResonance: 1.7,
          filterEnvAmount: 1450,
          ampEnv: { attack: 0.055, decay: 0.32, sustain: 0.68, release: 0.34 },
          filterEnv: { attack: 0.06, decay: 0.36, sustain: 0.38, release: 0.3 },
          lfoRate: 4.5,
          lfoDepth: 0.07,
          lfoTarget: 'pitch',
          lfoWave: 'sine',
          glide: 0,
        },
        notes: padNotes,
      },
      {
        id: 'track-bass',
        name: 'Slap Synth Bass',
        color: '#f97316',
        volume: 0.94,
        pan: 0,
        mute: false,
        solo: false,
        delaySend: 0.05,
        reverbSend: 0.08,
        patch: {
          osc1Wave: 'saw',
          osc2Wave: 'square',
          osc2DetuneCents: -4,
          osc2Semitones: 0,
          oscMix: 0.44,
          fmIndex: 0.65,
          subLevel: 0.56,
          noiseLevel: 0.02,
          pulseWidth: 0.34,
          filterType: 'lowpass',
          filterCutoff: 340,
          filterResonance: 4.6,
          filterEnvAmount: 2950,
          ampEnv: { attack: 0.002, decay: 0.18, sustain: 0.34, release: 0.08 },
          filterEnv: { attack: 0.002, decay: 0.15, sustain: 0.12, release: 0.07 },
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
        name: 'Disco Sparkle Arp',
        color: '#38bdf8',
        volume: 0.48,
        pan: 0.34,
        mute: false,
        solo: false,
        delaySend: 0.48,
        reverbSend: 0.34,
        arp: {
          mode: 'random',
          rateSteps: 2,
          octaves: 2,
          gate: 0.52,
        },
        patch: {
          osc1Wave: 'triangle',
          osc2Wave: 'sine',
          osc2DetuneCents: 7,
          osc2Semitones: 12,
          oscMix: 0.38,
          fmIndex: 1.1,
          subLevel: 0,
          noiseLevel: 0.01,
          pulseWidth: 0.5,
          filterType: 'lowpass',
          filterCutoff: 3400,
          filterResonance: 1.8,
          filterEnvAmount: 1900,
          ampEnv: { attack: 0.002, decay: 0.14, sustain: 0.12, release: 0.14 },
          filterEnv: { attack: 0.002, decay: 0.14, sustain: 0.1, release: 0.12 },
          lfoRate: 4.2,
          lfoDepth: 0.08,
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
        volume: 0.94,
        pan: 0,
        mute: false,
        solo: false,
        tuning: 0.98,
        decay: 0.92,
        steps: makeDrumPattern([
          0.96, 0, 0, 0, 0.88, 0, 0, 0, 0.94, 0, 0.66, 0, 0.88, 0, 0, 0,
          0.96, 0, 0, 0, 0.88, 0, 0, 0, 0.94, 0, 0.7, 0, 0.88, 0, 0.56, 0,
        ]),
      },
      {
        id: 'snare',
        name: 'Funk Snare',
        color: '#fbbf24',
        volume: 0.82,
        pan: 0.04,
        mute: false,
        solo: false,
        tuning: 1.08,
        decay: 0.9,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.92, 0, 0, 0.32, 0, 0, 0, 0, 0.94, 0, 0, 0.38,
          0, 0, 0, 0, 0.92, 0, 0, 0.34, 0, 0, 0, 0, 0.94, 0, 0.42, 0.52,
        ]),
      },
      {
        id: 'hihat',
        name: 'Disco Hats',
        color: '#34d399',
        volume: 0.68,
        pan: -0.22,
        mute: false,
        solo: false,
        tuning: 1.18,
        decay: 0.82,
        steps: makeDrumPattern([
          0.62, 0.28, 0.88, 0.3, 0.54, 0.3, 0.88, 0.36, 0.62, 0.28, 0.88, 0.3, 0.54, 0.34, 0.92, 0.4,
          0.62, 0.28, 0.88, 0.3, 0.54, 0.3, 0.88, 0.36, 0.62, 0.28, 0.88, 0.34, 0.54, 0.38, 0.94, 0.46,
        ]),
      },
      {
        id: 'clap',
        name: 'Disco Clap',
        color: '#f472b6',
        volume: 0.78,
        pan: 0.16,
        mute: false,
        solo: false,
        tuning: 1.04,
        decay: 1.05,
        steps: makeDrumPattern([
          0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 0, 0, 0.86, 0, 0, 0,
          0, 0, 0, 0, 0.82, 0, 0, 0, 0, 0, 0, 0, 0.88, 0, 0.68, 0,
        ]),
      },
    ],
    fx: {
      delayEnabled: true,
      delayTimeSteps: 3,
      delayFeedback: 0.36,
      delayMix: 0.26,
      reverbEnabled: true,
      reverbSize: 0.56,
      reverbDamping: 0.46,
      reverbMix: 0.24,
      chorusEnabled: true,
      chorusRate: 0.95,
      chorusDepth: 0.52,
      chorusMix: 0.34,
      driveEnabled: true,
      driveAmount: 0.22,
      limiterEnabled: true,
      masterVolume: 0.9,
    },
    arrangement: [
      {
        id: 'rf-intro',
        name: 'Intro',
        color: '#f97316',
        repeats: 1,
        activeSynthTrackIds: ['track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'hihat'],
        filterScale: 0.78,
      },
      {
        id: 'rf-verse',
        name: 'Boogie Verse',
        color: '#facc15',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat'],
        filterScale: 0.96,
      },
      {
        id: 'rf-chorus',
        name: 'Chorus / Drop',
        color: '#fb7185',
        repeats: 2,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        filterScale: 1.2,
      },
      {
        id: 'rf-bridge',
        name: 'Breakdown',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-pad', 'track-bass'],
        activeDrumTrackIds: ['hihat', 'clap'],
        filterScale: 0.88,
      },
      {
        id: 'rf-outro',
        name: 'Outro',
        color: '#a855f7',
        repeats: 1,
        activeSynthTrackIds: ['track-lead', 'track-bass', 'track-arp'],
        activeDrumTrackIds: ['kick', 'hihat', 'clap'],
        filterScale: 0.74,
      },
    ],
  },
};
