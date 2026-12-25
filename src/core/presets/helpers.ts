import type { DrumStep, MidiNote } from '../types';

export function makeNote(
  idPrefix: string,
  index: number,
  pitch: number,
  startStep: number,
  durationSteps: number,
  velocity = 0.85,
): MidiNote {
  return {
    id: `${idPrefix}-n${index}`,
    pitch,
    startStep,
    durationSteps,
    velocity,
  };
}

export function makeChordProgression(
  idPrefix: string,
  chords: Array<{ pitches: number[]; startStep: number; durationSteps: number; velocity?: number }>,
): MidiNote[] {
  const notes: MidiNote[] = [];
  let idx = 0;
  for (const chord of chords) {
    const vel = chord.velocity ?? 0.72;
    for (const pitch of chord.pitches) {
      notes.push(makeNote(idPrefix, idx, pitch, chord.startStep, chord.durationSteps, vel));
      idx += 1;
    }
  }
  return notes;
}

export function makeDrumPattern(pattern: Array<number>, totalSteps = 32): DrumStep[] {
  const steps: DrumStep[] = [];
  for (let i = 0; i < totalSteps; i += 1) {
    const vel = pattern[i] ?? 0;
    steps.push({
      active: vel > 0,
      velocity: vel > 0 ? Math.max(0.1, Math.min(1.0, vel)) : 0.7,
    });
  }
  return steps;
}
