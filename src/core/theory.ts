import { NOTE_NAMES, type ScaleName } from './types';

export const SCALE_INTERVALS: Record<ScaleName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  pentatonicMajor: [0, 2, 4, 7, 9],
  pentatonicMinor: [0, 3, 5, 7, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

function normalizePitchClass(value: number): number {
  const rounded = Math.round(value);
  return ((rounded % 12) + 12) % 12;
}

export function midiToFreq(midi: number): number {
  if (!Number.isFinite(midi)) {
    return 440;
  }
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number): number {
  if (!Number.isFinite(freq) || freq <= 0) {
    return 0;
  }
  return 69 + 12 * Math.log2(freq / 440);
}

export function midiToNoteName(midi: number): string {
  const rounded = Math.round(Number.isFinite(midi) ? midi : 60);
  const pitchClass = normalizePitchClass(rounded);
  const octave = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

export function getScaleNotes(
  rootNote: number,
  scale: ScaleName,
  minMidi: number,
  maxMidi: number,
): number[] {
  const root = normalizePitchClass(rootNote);
  const intervals = SCALE_INTERVALS[scale] ?? SCALE_INTERVALS.chromatic;
  const intervalSet = new Set(intervals);
  const start = Math.ceil(Math.min(minMidi, maxMidi));
  const end = Math.floor(Math.max(minMidi, maxMidi));
  const notes: number[] = [];

  for (let midi = start; midi <= end; midi += 1) {
    const offset = normalizePitchClass(midi - root);
    if (intervalSet.has(offset)) {
      notes.push(midi);
    }
  }

  return notes;
}

export function isNoteInScale(midi: number, rootNote: number, scale: ScaleName): boolean {
  const root = normalizePitchClass(rootNote);
  const intervals = SCALE_INTERVALS[scale] ?? SCALE_INTERVALS.chromatic;
  const offset = normalizePitchClass(midi - root);
  return intervals.includes(offset);
}

export function snapNoteToScale(midi: number, rootNote: number, scale: ScaleName): number {
  const rounded = Math.round(Number.isFinite(midi) ? midi : 60);
  if (isNoteInScale(rounded, rootNote, scale)) {
    return rounded;
  }

  for (let distance = 1; distance <= 6; distance += 1) {
    if (isNoteInScale(rounded - distance, rootNote, scale)) {
      return rounded - distance;
    }
    if (isNoteInScale(rounded + distance, rootNote, scale)) {
      return rounded + distance;
    }
  }

  return rounded;
}

export function buildChord(
  rootMidi: number,
  rootNote: number,
  scale: ScaleName,
  size = 3,
): number[] {
  const chordSize = Math.max(1, Math.round(size));
  const baseMidi = snapNoteToScale(rootMidi, rootNote, scale);

  if (scale === 'chromatic') {
    const intervals = [0, 4, 7, 11, 14, 17, 21];
    const chord: number[] = [];
    for (let i = 0; i < chordSize; i += 1) {
      chord.push(baseMidi + (intervals[i] ?? i * 3));
    }
    return chord;
  }

  const root = normalizePitchClass(rootNote);
  const intervals = SCALE_INTERVALS[scale] ?? SCALE_INTERVALS.minor;
  const degreeCount = intervals.length;
  const rootOffset = normalizePitchClass(baseMidi - root);
  const startDegree = intervals.indexOf(rootOffset);
  const safeStartDegree = startDegree >= 0 ? startDegree : 0;

  const baseSemitone = intervals[safeStartDegree] ?? 0;
  const chord: number[] = [];

  for (let i = 0; i < chordSize; i += 1) {
    const degreeIndex = safeStartDegree + i * 2;
    const octaves = Math.floor(degreeIndex / degreeCount);
    const wrappedDegree = degreeIndex % degreeCount;
    const semitone = intervals[wrappedDegree] ?? 0;
    chord.push(baseMidi + octaves * 12 + (semitone - baseSemitone));
  }

  return chord;
}

export function generateEuclideanRhythm(
  pulses: number,
  steps: number,
  rotation = 0,
): boolean[] {
  const totalSteps = Math.max(0, Math.floor(steps));
  if (totalSteps === 0) {
    return [];
  }

  const activePulses = Math.floor(pulses);
  if (activePulses <= 0) {
    return new Array<boolean>(totalSteps).fill(false);
  }
  if (activePulses >= totalSteps) {
    return new Array<boolean>(totalSteps).fill(true);
  }

  // Bjorklund algorithm distributing pulses as evenly as possible across steps.
  const head: boolean[][] = [];
  for (let i = 0; i < activePulses; i += 1) {
    head.push([true]);
  }
  const tail: boolean[][] = [];
  for (let i = 0; i < totalSteps - activePulses; i += 1) {
    tail.push([false]);
  }

  while (tail.length > 1) {
    const pairCount = Math.min(head.length, tail.length);
    for (let i = 0; i < pairCount; i += 1) {
      const next = tail.shift();
      if (next) {
        head[i].push(...next);
      }
    }

    if (head.length > pairCount) {
      const leftover = head.splice(pairCount);
      tail.push(...leftover);
    }
  }

  const basePattern: boolean[] = [];
  for (const group of head) {
    basePattern.push(...group);
  }
  for (const group of tail) {
    basePattern.push(...group);
  }

  const normalizedRot = ((Math.round(rotation) % totalSteps) + totalSteps) % totalSteps;
  if (normalizedRot === 0) {
    return basePattern;
  }

  const rotated = new Array<boolean>(totalSteps);
  for (let i = 0; i < totalSteps; i += 1) {
    rotated[(i + normalizedRot) % totalSteps] = basePattern[i];
  }
  return rotated;
}
