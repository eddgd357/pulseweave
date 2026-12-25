import { expandTrackNotes } from '../arpeggiator';
import type { DrumVoiceId, SongProject, SongSection } from '../types';

const PPQ = 480;
const TICKS_PER_STEP = PPQ / 4; // 120 ticks per 1/16 note

const GM_DRUM_NOTES: Record<DrumVoiceId, number> = {
  kick: 36,
  snare: 38,
  hihat: 42,
  clap: 39,
};

const MELODIC_CHANNELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15] as const;

interface MidiEvent {
  tick: number;
  order: number;
  bytes: number[];
}

interface MidiSectionSpan {
  section: SongSection;
  startStep: number;
  endStep: number;
  repeats: number;
  activeSynthSet: ReadonlySet<string>;
  activeDrumSet: ReadonlySet<DrumVoiceId>;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function writeVlq(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function writeUint16BE(value: number): number[] {
  const v = value & 0xffff;
  return [(v >> 8) & 0xff, v & 0xff];
}

function writeUint32BE(value: number): number[] {
  const v = value >>> 0;
  return [(v >> 24) & 0xff, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
}

function asciiBytes(text: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    out.push(text.charCodeAt(i) & 0x7f);
  }
  return out;
}

function metaEvent(type: number, data: number[]): number[] {
  return [0xff, type & 0xff, ...writeVlq(data.length), ...data];
}

function stepToTick(step: number, swing: number): number {
  const safeSwing = clamp(swing, 0, 0.5);
  const whole = Math.floor(step);
  const frac = step - whole;
  const isOdd = ((whole % 2) + 2) % 2 === 1;
  const swungStep = whole + frac + (isOdd ? safeSwing * 0.66 : 0);
  return Math.max(0, Math.round(swungStep * TICKS_PER_STEP));
}

function encodeTrackChunk(events: MidiEvent[]): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const data: number[] = [];
  let prevTick = 0;

  for (const event of sorted) {
    const tick = Math.max(prevTick, Math.round(event.tick));
    const delta = tick - prevTick;
    prevTick = tick;
    data.push(...writeVlq(delta), ...event.bytes);
  }

  // End-of-track meta event.
  data.push(0x00, 0xff, 0x2f, 0x00);

  return [...asciiBytes('MTrk'), ...writeUint32BE(data.length), ...data];
}

/**
 * Exports a SongProject as a Standard MIDI File (SMF Type-1, 480 PPQ).
 * Track 0 contains tempo, time-signature, and (in arrangement mode) section marker meta events;
 * each synth track gets its own melodic channel (skipping channel 10) with arpeggiator expansion,
 * and all drums share GM channel 10.
 */
export function exportProjectToMidi(
  project: SongProject,
  options?: { useArrangement?: boolean },
): Uint8Array {
  const bpm = clamp(project.bpm, 40, 240);
  const swing = clamp(project.swing, 0, 0.5);
  const patternLength = Math.max(16, Math.round(project.totalSteps / 16) * 16);
  const microsecondsPerQuarter = Math.round(60_000_000 / bpm);
  const tracks: number[][] = [];

  const useArrangement = Boolean(
    options?.useArrangement &&
      Array.isArray(project.arrangement) &&
      project.arrangement.length > 0,
  );

  const sectionSpans: MidiSectionSpan[] = [];
  if (useArrangement && project.arrangement) {
    let cursorStep = 0;
    for (const section of project.arrangement) {
      const repeats = Math.round(clamp(section.repeats, 1, 4));
      const startStep = cursorStep;
      const endStep = startStep + repeats * patternLength;
      sectionSpans.push({
        section,
        startStep,
        endStep,
        repeats,
        activeSynthSet: new Set(section.activeSynthTrackIds),
        activeDrumSet: new Set(section.activeDrumTrackIds),
      });
      cursorStep = endStep;
    }
  }

  // Track 0: tempo, metadata, and optional section markers
  const metaEvents: MidiEvent[] = [
    { tick: 0, order: 0, bytes: metaEvent(0x03, asciiBytes(project.name || 'PulseWeave')) },
    { tick: 0, order: 1, bytes: metaEvent(0x58, [0x04, 0x02, 0x18, 0x08]) }, // 4/4
    {
      tick: 0,
      order: 2,
      bytes: metaEvent(0x51, [
        (microsecondsPerQuarter >> 16) & 0xff,
        (microsecondsPerQuarter >> 8) & 0xff,
        microsecondsPerQuarter & 0xff,
      ]),
    },
  ];
  if (useArrangement) {
    for (const span of sectionSpans) {
      metaEvents.push({
        tick: stepToTick(span.startStep, swing),
        order: 5,
        bytes: metaEvent(0x06, asciiBytes(span.section.name || span.section.id)),
      });
    }
  }
  tracks.push(encodeTrackChunk(metaEvents));

  // Melodic synth tracks
  for (let i = 0; i < project.synthTracks.length; i += 1) {
    const track = project.synthTracks[i];
    const channel = MELODIC_CHANNELS[i % MELODIC_CHANNELS.length];
    const expandedNotes = expandTrackNotes(track, patternLength);
    const events: MidiEvent[] = [
      { tick: 0, order: 0, bytes: metaEvent(0x03, asciiBytes(track.name || `Synth ${i + 1}`)) },
      {
        tick: 0,
        order: 1,
        bytes: [0xb0 | channel, 7, Math.round((clamp(track.volume, 0, 1.2) / 1.2) * 127)],
      },
      {
        tick: 0,
        order: 2,
        bytes: [0xb0 | channel, 10, Math.round((clamp(track.pan, -1, 1) + 1) * 63.5)],
      },
    ];

    if (useArrangement) {
      for (const span of sectionSpans) {
        if (!span.activeSynthSet.has(track.id)) {
          continue;
        }
        for (let loop = 0; loop < span.repeats; loop += 1) {
          const stepOffset = span.startStep + loop * patternLength;
          for (const note of expandedNotes) {
            if (note.durationSteps <= 0 || note.startStep < 0 || note.startStep >= patternLength) {
              continue;
            }
            const absStart = stepOffset + note.startStep;
            const absEnd = Math.min(span.endStep, absStart + note.durationSteps);
            const startTick = stepToTick(absStart, swing);
            const endTick = Math.max(startTick + 1, stepToTick(absEnd, swing));
            const pitch = Math.round(clamp(note.pitch, 0, 127));
            const velocity = Math.round(clamp(note.velocity, 0.05, 1) * 127);

            events.push({ tick: startTick, order: 20, bytes: [0x90 | channel, pitch, velocity] });
            events.push({ tick: endTick, order: 10, bytes: [0x80 | channel, pitch, 0] });
          }
        }
      }
    } else {
      for (const note of expandedNotes) {
        if (note.durationSteps <= 0 || note.startStep < 0) {
          continue;
        }
        const startTick = stepToTick(note.startStep, swing);
        const endTick = Math.max(startTick + 1, stepToTick(note.startStep + note.durationSteps, swing));
        const pitch = Math.round(clamp(note.pitch, 0, 127));
        const velocity = Math.round(clamp(note.velocity, 0.05, 1) * 127);

        events.push({ tick: startTick, order: 20, bytes: [0x90 | channel, pitch, velocity] });
        events.push({ tick: endTick, order: 10, bytes: [0x80 | channel, pitch, 0] });
      }
    }

    tracks.push(encodeTrackChunk(events));
  }

  // GM Channel 10 (index 9) drum track
  const drumChannel = 9;
  const drumEvents: MidiEvent[] = [
    { tick: 0, order: 0, bytes: metaEvent(0x03, asciiBytes('Drums')) },
  ];

  if (useArrangement) {
    for (const span of sectionSpans) {
      for (let loop = 0; loop < span.repeats; loop += 1) {
        const stepOffset = span.startStep + loop * patternLength;
        for (const drumTrack of project.drumTracks) {
          if (!span.activeDrumSet.has(drumTrack.id)) {
            continue;
          }
          const gmNote = GM_DRUM_NOTES[drumTrack.id];
          if (gmNote === undefined) {
            continue;
          }
          const count = Math.min(patternLength, drumTrack.steps.length);
          for (let step = 0; step < count; step += 1) {
            const s = drumTrack.steps[step];
            if (!s || !s.active) {
              continue;
            }
            const startTick = stepToTick(stepOffset + step, swing);
            const endTick = startTick + Math.round(TICKS_PER_STEP * 0.5);
            const velocity = Math.round(
              clamp(s.velocity * clamp(drumTrack.volume, 0, 1.2), 0.05, 1) * 127,
            );
            drumEvents.push({
              tick: startTick,
              order: 20,
              bytes: [0x90 | drumChannel, gmNote, velocity],
            });
            drumEvents.push({
              tick: endTick,
              order: 10,
              bytes: [0x80 | drumChannel, gmNote, 0],
            });
          }
        }
      }
    }
  } else {
    for (const drumTrack of project.drumTracks) {
      const gmNote = GM_DRUM_NOTES[drumTrack.id];
      if (gmNote === undefined) {
        continue;
      }
      const count = Math.min(project.totalSteps, drumTrack.steps.length);
      for (let step = 0; step < count; step += 1) {
        const s = drumTrack.steps[step];
        if (!s || !s.active) {
          continue;
        }
        const startTick = stepToTick(step, swing);
        const endTick = startTick + Math.round(TICKS_PER_STEP * 0.5);
        const velocity = Math.round(
          clamp(s.velocity * clamp(drumTrack.volume, 0, 1.2), 0.05, 1) * 127,
        );
        drumEvents.push({ tick: startTick, order: 20, bytes: [0x90 | drumChannel, gmNote, velocity] });
        drumEvents.push({ tick: endTick, order: 10, bytes: [0x80 | drumChannel, gmNote, 0] });
      }
    }
  }
  tracks.push(encodeTrackChunk(drumEvents));

  // SMF Header chunk ("MThd", length 6, format 1, numTracks, PPQ)
  const header = [
    ...asciiBytes('MThd'),
    ...writeUint32BE(6),
    ...writeUint16BE(1),
    ...writeUint16BE(tracks.length),
    ...writeUint16BE(PPQ),
  ];

  const totalBytes = header.length + tracks.reduce((sum, t) => sum + t.length, 0);
  const output = new Uint8Array(totalBytes);
  output.set(header, 0);
  let cursor = header.length;
  for (const trackBytes of tracks) {
    output.set(trackBytes, cursor);
    cursor += trackBytes.length;
  }

  return output;
}
