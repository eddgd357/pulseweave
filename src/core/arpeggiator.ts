import { createRng } from './dsp/oscillators';
import type { DrumVoiceId, MidiNote, SongProject, SongSection, SynthTrack } from './types';

const EPS = 1e-6;
const MIN_ARP_PITCH = 24;
const MAX_ARP_PITCH = 108;

interface ClampedNote {
  pitch: number;
  start: number;
  end: number;
  velocity: number;
}

interface PitchEntry {
  pitch: number;
  velocity: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function roundStep(step: number): number {
  return Math.round(step * 1_000_000) / 1_000_000;
}

function fnv1aHash(seed: number, value: number): number {
  let h = seed >>> 0;
  h ^= value & 0xff;
  h = Math.imul(h, 0x01000193) >>> 0;
  h ^= (value >>> 8) & 0xff;
  h = Math.imul(h, 0x01000193) >>> 0;
  h ^= (value >>> 16) & 0xff;
  h = Math.imul(h, 0x01000193) >>> 0;
  h ^= (value >>> 24) & 0xff;
  h = Math.imul(h, 0x01000193) >>> 0;
  return h;
}

function computeArpSeed(track: SynthTrack, notes: ClampedNote[]): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < track.id.length; i += 1) {
    hash = fnv1aHash(hash, track.id.charCodeAt(i));
  }
  if (track.arp) {
    for (let i = 0; i < track.arp.mode.length; i += 1) {
      hash = fnv1aHash(hash, track.arp.mode.charCodeAt(i));
    }
    hash = fnv1aHash(hash, Math.round(track.arp.rateSteps * 100));
    hash = fnv1aHash(hash, Math.round(track.arp.octaves));
  }
  for (let i = 0; i < notes.length; i += 1) {
    hash = fnv1aHash(hash, Math.round(notes[i].pitch));
    hash = fnv1aHash(hash, Math.round(notes[i].start * 100));
  }
  return hash >>> 0;
}

function buildExpandedPool(activeNotes: ClampedNote[], octaves: number): PitchEntry[] {
  const baseVelocityByPitch = new Map<number, number>();
  for (const note of activeNotes) {
    const pitch = Math.round(clamp(note.pitch, MIN_ARP_PITCH, MAX_ARP_PITCH));
    const prev = baseVelocityByPitch.get(pitch);
    if (prev === undefined || note.velocity > prev) {
      baseVelocityByPitch.set(pitch, note.velocity);
    }
  }

  const basePitches = Array.from(baseVelocityByPitch.keys()).sort((a, b) => a - b);
  const expandedMap = new Map<number, number>();

  for (let oct = 0; oct < octaves; oct += 1) {
    for (const basePitch of basePitches) {
      const shifted = basePitch + oct * 12;
      if (shifted > MAX_ARP_PITCH) {
        continue;
      }
      const vel = baseVelocityByPitch.get(basePitch) ?? 0.8;
      const existing = expandedMap.get(shifted);
      if (existing === undefined || vel > existing) {
        expandedMap.set(shifted, vel);
      }
    }
  }

  return Array.from(expandedMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pitch, velocity]) => ({ pitch, velocity }));
}

function buildOrderedSequence(
  pool: PitchEntry[],
  mode: 'up' | 'down' | 'upDown',
): PitchEntry[] {
  if (pool.length <= 1) {
    return pool;
  }
  if (mode === 'up') {
    return pool;
  }
  if (mode === 'down') {
    return [...pool].reverse();
  }
  // 'upDown': ascend then descend without duplicating the outer turning points.
  if (pool.length === 2) {
    return [pool[0], pool[1]];
  }
  const descendingInner = pool.slice(1, -1).reverse();
  return [...pool, ...descendingInner];
}

/**
 * Expands a SynthTrack's held chords/notes through its algorithmic arpeggiator.
 * Returns `track.notes` unchanged when `track.arp` is absent or set to `'off'`.
 */
export function expandTrackNotes(track: SynthTrack, totalSteps: number): MidiNote[] {
  if (!track.arp || track.arp.mode === 'off') {
    return track.notes;
  }

  const safeTotalSteps = Number.isFinite(totalSteps) && totalSteps > 0 ? totalSteps : 32;
  if (track.notes.length === 0) {
    return [];
  }

  const mode = track.arp.mode;
  const rateSteps = clamp(
    Number.isFinite(track.arp.rateSteps) ? Math.round(track.arp.rateSteps) : 1,
    1,
    8,
  );
  const octaves = Math.round(clamp(track.arp.octaves, 1, 3));
  const gate = clamp(track.arp.gate, 0.2, 1.0);

  const clampedNotes: ClampedNote[] = [];
  for (const note of track.notes) {
    if (
      !Number.isFinite(note.startStep) ||
      !Number.isFinite(note.durationSteps) ||
      note.durationSteps <= 0
    ) {
      continue;
    }
    const start = Math.max(0, note.startStep);
    const end = Math.min(safeTotalSteps, note.startStep + note.durationSteps);
    if (end <= start + EPS) {
      continue;
    }
    clampedNotes.push({
      pitch: note.pitch,
      start,
      end,
      velocity: clamp(note.velocity, 0.05, 1.0),
    });
  }

  if (clampedNotes.length === 0) {
    return [];
  }

  clampedNotes.sort((a, b) => a.start - b.start || a.pitch - b.pitch || a.end - b.end);

  const rng = mode === 'random' ? createRng(computeArpSeed(track, clampedNotes)) : null;
  const output: MidiNote[] = [];

  let t = clampedNotes[0].start;
  let prevChordKey = '';
  let stepIndex = 0;
  let lastRandomIndex = -1;
  let emittedCount = 0;

  while (t < safeTotalSteps - EPS) {
    const activeNotes: ClampedNote[] = [];
    let maxEnd = 0;

    for (const note of clampedNotes) {
      if (note.start <= t + EPS && note.end > t + EPS) {
        activeNotes.push(note);
        if (note.end > maxEnd) {
          maxEnd = note.end;
        }
      }
    }

    if (activeNotes.length === 0) {
      let nextStart = Number.POSITIVE_INFINITY;
      for (const note of clampedNotes) {
        if (note.start > t + EPS && note.start < nextStart) {
          nextStart = note.start;
        }
      }
      if (!Number.isFinite(nextStart) || nextStart >= safeTotalSteps - EPS) {
        break;
      }
      t = nextStart;
      prevChordKey = '';
      stepIndex = 0;
      lastRandomIndex = -1;
      continue;
    }

    const pool = buildExpandedPool(activeNotes, octaves);
    if (pool.length === 0) {
      t += rateSteps;
      continue;
    }

    const chordKey = pool.map((entry) => entry.pitch).join(',');
    if (chordKey !== prevChordKey) {
      prevChordKey = chordKey;
      stepIndex = 0;
      lastRandomIndex = -1;
    }

    let chosen: PitchEntry;
    if (mode === 'random' && rng) {
      if (pool.length === 1) {
        chosen = pool[0];
        lastRandomIndex = 0;
      } else {
        let idx = Math.floor(rng() * pool.length);
        if (idx === lastRandomIndex) {
          idx = (idx + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;
        }
        lastRandomIndex = idx;
        chosen = pool[idx];
      }
    } else {
      const sequence = buildOrderedSequence(pool, mode === 'random' ? 'up' : mode);
      chosen = sequence[stepIndex % sequence.length];
    }

    stepIndex += 1;

    const remaining = Math.min(safeTotalSteps, maxEnd) - t;
    const duration = Math.min(rateSteps * gate, remaining);
    if (duration > 1e-4) {
      output.push({
        id: `${track.id}-arp-${emittedCount}`,
        pitch: chosen.pitch,
        startStep: roundStep(t),
        durationSteps: roundStep(duration),
        velocity: chosen.velocity,
      });
      emittedCount += 1;
    }

    const nextGridT = t + rateSteps;
    if (maxEnd < nextGridT - EPS) {
      // Current chord span ended before the next grid tick; snap to the next chord onset if earlier.
      let earlyOnset = Number.POSITIVE_INFINITY;
      for (const note of clampedNotes) {
        if (note.start >= maxEnd - EPS && note.start > t + EPS && note.start < nextGridT - EPS) {
          if (note.start < earlyOnset) {
            earlyOnset = note.start;
          }
        }
      }
      t = Number.isFinite(earlyOnset) ? earlyOnset : nextGridT;
    } else {
      t = nextGridT;
    }
  }

  return output;
}

function findTrackByRole(
  tracks: SynthTrack[],
  pattern: RegExp,
  fallbackIndex: number,
): string | undefined {
  const matched = tracks.find((t) => pattern.test(`${t.id} ${t.name}`));
  if (matched) {
    return matched.id;
  }
  return tracks[fallbackIndex]?.id;
}

/**
 * Generates a musical 5-section arrangement (Intro, Verse, Chorus / Drop, Bridge, Outro)
 * tailored to a project's synth and drum tracks.
 */
export function getDefaultArrangement(project: SongProject): SongSection[] {
  const synthTracks = Array.isArray(project.synthTracks) ? project.synthTracks : [];
  const drumTracks = Array.isArray(project.drumTracks) ? project.drumTracks : [];

  const allSynthIds = synthTracks.map((t) => t.id);
  const allDrumIds = drumTracks.map((d) => d.id);
  const drumSet = new Set<DrumVoiceId>(allDrumIds);

  const leadId = findTrackByRole(synthTracks, /lead|melody|horn|bell|clav|stab/i, 0);
  const padId = findTrackByRole(synthTracks, /pad|chord|string|keys|brass/i, 1);
  const bassId = findTrackByRole(synthTracks, /bass|sub|reese|303/i, 2);
  const arpId = findTrackByRole(synthTracks, /arp|pluck|ostinato|sparkle|chime/i, 3);

  const pickSynths = (...candidates: Array<string | undefined>): string[] => {
    const picked: string[] = [];
    for (const id of candidates) {
      if (id && allSynthIds.includes(id) && !picked.includes(id)) {
        picked.push(id);
      }
    }
    if (picked.length === 0 && allSynthIds.length > 0) {
      return [allSynthIds[0]];
    }
    return picked;
  };

  const pickDrums = (...candidates: DrumVoiceId[]): DrumVoiceId[] =>
    candidates.filter((id) => drumSet.has(id));

  return [
    {
      id: 'sec-intro',
      name: 'Intro',
      color: '#38bdf8',
      repeats: 1,
      activeSynthTrackIds: pickSynths(padId, arpId),
      activeDrumTrackIds: pickDrums('hihat'),
      filterScale: 0.72,
    },
    {
      id: 'sec-verse',
      name: 'Verse',
      color: '#a855f7',
      repeats: 2,
      activeSynthTrackIds: pickSynths(padId, bassId, arpId),
      activeDrumTrackIds: pickDrums('kick', 'snare', 'hihat'),
      filterScale: 0.92,
    },
    {
      id: 'sec-chorus',
      name: 'Chorus / Drop',
      color: '#f43f5e',
      repeats: 2,
      activeSynthTrackIds: [...allSynthIds],
      activeDrumTrackIds: [...allDrumIds],
      filterScale: 1.15,
    },
    {
      id: 'sec-bridge',
      name: 'Bridge',
      color: '#f59e0b',
      repeats: 1,
      activeSynthTrackIds: pickSynths(leadId, padId, arpId),
      activeDrumTrackIds: pickDrums('hihat', 'clap'),
      filterScale: 0.85,
    },
    {
      id: 'sec-outro',
      name: 'Outro',
      color: '#10b981',
      repeats: 1,
      activeSynthTrackIds: pickSynths(padId, bassId),
      activeDrumTrackIds: pickDrums('kick', 'hihat'),
      filterScale: 0.65,
    },
  ];
}
