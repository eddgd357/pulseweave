import { describe, expect, it } from 'vitest';
import { exportProjectToMidi } from '@/core/export/midiExporter';
import { encodeWav } from '@/core/export/wavEncoder';
import { getPresetById, PRESETS } from '@/core/presets';
import type { SongProject } from '@/core/types';

function cloneProject(project: SongProject): SongProject {
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

function readInt24LE(view: DataView, offset: number): number {
  const b0 = view.getUint8(offset);
  const b1 = view.getUint8(offset + 1);
  const b2 = view.getUint8(offset + 2);
  const raw = b0 | (b1 << 8) | (b2 << 16);
  return raw & 0x800000 ? raw | ~0xffffff : raw;
}

function readVlq(bytes: Uint8Array, start: number, end: number): { value: number; next: number } {
  let value = 0;
  let pos = start;
  while (pos < end) {
    const byte = bytes[pos];
    pos += 1;
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      return { value, next: pos };
    }
  }
  throw new Error('Unterminated VLQ in MIDI track.');
}

interface ParsedTrack {
  bytes: Uint8Array;
  tempoMicros: number[];
  markers: Array<{ tick: number; text: string }>;
  totalTicks: number;
  endsWithEot: boolean;
  noteOns: Array<{ tick: number; channel: number; pitch: number; velocity: number }>;
  noteOffs: Array<{ tick: number; channel: number; pitch: number; velocity: number }>;
}

function parseMidiTrack(bytes: Uint8Array, start: number, length: number): ParsedTrack {
  const end = start + length;
  let pos = start;
  let tick = 0;
  const tempoMicros: number[] = [];
  const markers: Array<{ tick: number; text: string }> = [];
  const noteOns: Array<{ tick: number; channel: number; pitch: number; velocity: number }> = [];
  const noteOffs: Array<{ tick: number; channel: number; pitch: number; velocity: number }> = [];
  let endsWithEot = false;

  while (pos < end) {
    const delta = readVlq(bytes, pos, end);
    tick += delta.value;
    pos = delta.next;
    expect(pos).toBeLessThan(end);
    const status = bytes[pos];
    pos += 1;

    if (status === 0xff) {
      const metaType = bytes[pos];
      pos += 1;
      const metaLen = readVlq(bytes, pos, end);
      pos = metaLen.next;
      const dataStart = pos;
      const dataEnd = pos + metaLen.value;
      expect(dataEnd).toBeLessThanOrEqual(end);

      if (metaType === 0x51 && metaLen.value === 3) {
        tempoMicros.push(
          (bytes[dataStart] << 16) | (bytes[dataStart + 1] << 8) | bytes[dataStart + 2],
        );
      } else if (metaType === 0x06) {
        markers.push({ tick, text: readAscii(bytes, dataStart, metaLen.value) });
      } else if (metaType === 0x2f && metaLen.value === 0) {
        endsWithEot = dataEnd === end;
      }
      pos = dataEnd;
    } else {
      const type = status & 0xf0;
      const channel = status & 0x0f;
      if (type === 0x90) {
        const pitch = bytes[pos];
        const velocity = bytes[pos + 1];
        pos += 2;
        noteOns.push({ tick, channel, pitch, velocity });
      } else if (type === 0x80) {
        const pitch = bytes[pos];
        const velocity = bytes[pos + 1];
        pos += 2;
        noteOffs.push({ tick, channel, pitch, velocity });
      } else if (type === 0xb0 || type === 0xa0 || type === 0xe0) {
        pos += 2;
      } else if (type === 0xc0 || type === 0xd0) {
        pos += 1;
      } else {
        throw new Error(`Unexpected MIDI status byte: 0x${status.toString(16)}`);
      }
    }
  }

  expect(pos).toBe(end);
  return {
    bytes: bytes.slice(start, end),
    tempoMicros,
    markers,
    totalTicks: tick,
    endsWithEot,
    noteOns,
    noteOffs,
  };
}

function parseSmf(midi: Uint8Array): {
  format: number;
  numTracks: number;
  ppq: number;
  tracks: ParsedTrack[];
} {
  const view = new DataView(midi.buffer, midi.byteOffset, midi.byteLength);
  expect(readAscii(midi, 0, 4)).toBe('MThd');
  expect(view.getUint32(4, false)).toBe(6);
  const format = view.getUint16(8, false);
  const numTracks = view.getUint16(10, false);
  const ppq = view.getUint16(12, false);

  const tracks: ParsedTrack[] = [];
  let cursor = 14;
  for (let t = 0; t < numTracks; t += 1) {
    expect(readAscii(midi, cursor, 4)).toBe('MTrk');
    const chunkLen = view.getUint32(cursor + 4, false);
    cursor += 8;
    expect(cursor + chunkLen).toBeLessThanOrEqual(midi.byteLength);

    const parsed = parseMidiTrack(midi, cursor, chunkLen);
    expect(parsed.endsWithEot).toBe(true);
    expect(Array.from(parsed.bytes.slice(-4))).toEqual([0x00, 0xff, 0x2f, 0x00]);
    tracks.push(parsed);
    cursor += chunkLen;
  }

  expect(cursor).toBe(midi.byteLength);
  return { format, numTracks, ppq, tracks };
}

describe('audio & MIDI codecs', () => {
  describe('encodeWav', () => {
    it.each([
      { bitDepth: 16 as const, sampleRate: 44100, bytesPerSample: 2 },
      { bitDepth: 24 as const, sampleRate: 48000, bytesPerSample: 3 },
    ])(
      'writes exact RIFF/WAVE PCM header and accurate samples for $bitDepth-bit @ $sampleRate Hz',
      ({ bitDepth, sampleRate, bytesPerSample }) => {
        const numFrames = 256;
        const left = new Float32Array(numFrames);
        const right = new Float32Array(numFrames);
        for (let i = 0; i < numFrames; i += 1) {
          left[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.6;
          right[i] = Math.cos((2 * Math.PI * 440 * i) / sampleRate) * 0.4;
        }

        const wav = encodeWav(left, right, sampleRate, bitDepth);
        const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

        const blockAlign = 2 * bytesPerSample;
        const byteRate = sampleRate * blockAlign;
        const dataSize = numFrames * blockAlign;

        expect(wav.byteLength).toBe(44 + dataSize);
        expect(readAscii(wav, 0, 4)).toBe('RIFF');
        expect(view.getUint32(4, true)).toBe(36 + dataSize);
        expect(readAscii(wav, 8, 4)).toBe('WAVE');
        expect(readAscii(wav, 12, 4)).toBe('fmt ');
        expect(view.getUint32(16, true)).toBe(16); // PCM fmt chunk length
        expect(view.getUint16(20, true)).toBe(1); // audioFormat = 1 (PCM)
        expect(view.getUint16(22, true)).toBe(2); // stereo channels
        expect(view.getUint32(24, true)).toBe(sampleRate);
        expect(view.getUint32(28, true)).toBe(byteRate);
        expect(view.getUint16(32, true)).toBe(blockAlign);
        expect(view.getUint16(34, true)).toBe(bitDepth);
        expect(readAscii(wav, 36, 4)).toBe('data');
        expect(view.getUint32(40, true)).toBe(dataSize);

        // Verify round-tripped sample accuracy within quantization + TPDF dither bounds.
        const maxScale = bitDepth === 16 ? 32767 : 8388607;
        const tol = bitDepth === 16 ? 0.0002 : 0.000002;
        for (let i = 0; i < numFrames; i += 1) {
          const offset = 44 + i * blockAlign;
          const decodedL =
            bitDepth === 16
              ? view.getInt16(offset, true) / maxScale
              : readInt24LE(view, offset) / maxScale;
          const decodedR =
            bitDepth === 16
              ? view.getInt16(offset + 2, true) / maxScale
              : readInt24LE(view, offset + 3) / maxScale;

          expect(Math.abs(decodedL - left[i])).toBeLessThan(tol);
          expect(Math.abs(decodedR - right[i])).toBeLessThan(tol);
        }
      },
    );

    it('uses deterministic TPDF dithering and clamps overshoot / NaN values without wrapping', () => {
      const left = new Float32Array([0, 2.5, -3.2, Number.NaN, Number.POSITIVE_INFINITY, -1.5]);
      const right = new Float32Array([0, -2.5, 4.0, Number.NEGATIVE_INFINITY, 0.5, 1.0]);

      const wav16A = encodeWav(left, right, 44100, 16);
      const wav16B = encodeWav(left, right, 44100, 16);
      expect(Buffer.from(wav16A).equals(Buffer.from(wav16B))).toBe(true);

      const view16 = new DataView(wav16A.buffer, wav16A.byteOffset, wav16A.byteLength);
      expect(view16.getInt16(44 + 1 * 4, true)).toBe(32767); // clamped +2.5
      expect(view16.getInt16(44 + 1 * 4 + 2, true)).toBe(-32767); // clamped -2.5
      expect(view16.getInt16(44 + 2 * 4, true)).toBe(-32767); // clamped -3.2
      expect(view16.getInt16(44 + 2 * 4 + 2, true)).toBe(32767); // clamped +4.0
      expect(Math.abs(view16.getInt16(44 + 3 * 4, true))).toBeLessThanOrEqual(1); // NaN -> 0 +/- dither
      expect(Math.abs(view16.getInt16(44 + 4 * 4, true))).toBeLessThanOrEqual(1); // Inf -> 0 +/- dither

      const wav24A = encodeWav(left, right, 44100, 24);
      const wav24B = encodeWav(left, right, 44100, 24);
      expect(Buffer.from(wav24A).equals(Buffer.from(wav24B))).toBe(true);

      const view24 = new DataView(wav24A.buffer, wav24A.byteOffset, wav24A.byteLength);
      expect(readInt24LE(view24, 44 + 1 * 6)).toBe(8388607);
      expect(readInt24LE(view24, 44 + 1 * 6 + 3)).toBe(-8388607);
      expect(readInt24LE(view24, 44 + 2 * 6)).toBe(-8388607);
      expect(readInt24LE(view24, 44 + 2 * 6 + 3)).toBe(8388607);
    });

    it('truncates to the shorter channel when left and right lengths differ', () => {
      const wav = encodeWav(new Float32Array(12), new Float32Array(8), 44100, 16);
      expect(wav.byteLength).toBe(44 + 8 * 4);
    });
  });

  describe('exportProjectToMidi', () => {
    it('encodes valid SMF Type-1 file with 480 PPQ, 6 MTrk chunks, tempo meta, EOT, and GM ch-10 drums', () => {
      const project = PRESETS[0].project;
      const smf = parseSmf(exportProjectToMidi(project));

      expect(smf.format).toBe(1); // SMF Type-1
      expect(smf.numTracks).toBe(6); // 1 meta + 4 synth + 1 drum
      expect(smf.ppq).toBe(480); // PPQ

      // Track 0: tempo meta event FF 51 03
      const expectedMicros = Math.round(60_000_000 / project.bpm);
      expect(smf.tracks[0].tempoMicros).toEqual([expectedMicros]);
      expect(smf.tracks[0].markers).toEqual([]);

      // Tracks 1..4: melodic channels (never channel index 9 / GM channel 10)
      for (let t = 1; t <= 4; t += 1) {
        const track = smf.tracks[t];
        expect(track.noteOns.length).toBe(track.noteOffs.length);
        for (const on of track.noteOns) {
          expect(on.channel).not.toBe(9);
        }
      }

      // Track 5: GM channel 10 (index 9) drum hits
      const drumTrack = smf.tracks[5];
      const expectedDrumHits = project.drumTracks.reduce(
        (sum, dt) => sum + dt.steps.slice(0, project.totalSteps).filter((s) => s.active).length,
        0,
      );
      expect(drumTrack.noteOns.length).toBe(expectedDrumHits);
      expect(drumTrack.noteOffs.length).toBe(expectedDrumHits);
      expect(drumTrack.noteOns.length).toBeGreaterThan(0);

      const allowedGmNotes = new Set([36, 38, 39, 42]);
      for (const on of drumTrack.noteOns) {
        expect(on.channel).toBe(9);
        expect(allowedGmNotes.has(on.pitch)).toBe(true);
        expect(on.velocity).toBeGreaterThan(0);
        expect(on.velocity).toBeLessThanOrEqual(127);
      }
      for (const off of drumTrack.noteOffs) {
        expect(off.channel).toBe(9);
        expect(allowedGmNotes.has(off.pitch)).toBe(true);
      }
    });

    it('emits valid SMF Type-1 MIDI with FF 06 section markers and longer tick length when useArrangement is true', () => {
      const project = getPresetById('neon-vaporwave')!.project;
      expect(project.arrangement).toBeDefined();
      expect(project.arrangement!.length).toBe(5);

      const singleBytes = exportProjectToMidi(project);
      const arrangedBytes = exportProjectToMidi(project, { useArrangement: true });

      const single = parseSmf(singleBytes);
      const arranged = parseSmf(arrangedBytes);

      expect(arranged.format).toBe(1);
      expect(arranged.numTracks).toBe(6);
      expect(arranged.ppq).toBe(480);

      // Track 0 carries tempo meta and exact FF 06 section markers at each section start tick
      const expectedMicros = Math.round(60_000_000 / project.bpm);
      expect(arranged.tracks[0].tempoMicros).toEqual([expectedMicros]);

      const ticksPerPattern = project.totalSteps * (480 / 4);
      const expectedMarkers: Array<{ tick: number; text: string }> = [];
      let cursorTicks = 0;
      for (const section of project.arrangement!) {
        expectedMarkers.push({ tick: cursorTicks, text: section.name });
        cursorTicks += section.repeats * ticksPerPattern;
      }
      expect(arranged.tracks[0].markers).toEqual(expectedMarkers);
      expect(single.tracks[0].markers).toEqual([]);

      // Total arranged tick length is substantially longer than single-loop export
      const singleMaxTick = Math.max(...single.tracks.map((t) => t.totalTicks));
      const arrangedMaxTick = Math.max(...arranged.tracks.map((t) => t.totalTicks));
      expect(arrangedMaxTick).toBeGreaterThan(singleMaxTick * 4);
      expect(arrangedBytes.byteLength).toBeGreaterThan(singleBytes.byteLength);

      // Every track has matched note-on/note-off pairs and drum events stay on GM channel 10
      let totalArrangedMelodicNotes = 0;
      let totalSingleMelodicNotes = 0;
      for (let t = 1; t <= 4; t += 1) {
        expect(arranged.tracks[t].noteOns.length).toBe(arranged.tracks[t].noteOffs.length);
        totalArrangedMelodicNotes += arranged.tracks[t].noteOns.length;
        totalSingleMelodicNotes += single.tracks[t].noteOns.length;
      }
      expect(totalArrangedMelodicNotes).toBeGreaterThan(totalSingleMelodicNotes);

      const arrangedDrums = arranged.tracks[5];
      expect(arrangedDrums.noteOns.length).toBe(arrangedDrums.noteOffs.length);
      expect(arrangedDrums.noteOns.length).toBeGreaterThan(single.tracks[5].noteOns.length);
      expect(arrangedDrums.noteOns.every((on) => on.channel === 9)).toBe(true);
    });

    it('filters per-section active tracks in arrangement mode and expands arpeggiated notes', () => {
      const project = cloneProject(getPresetById('neon-vaporwave')!.project);
      project.swing = 0;
      const patternTicks = project.totalSteps * 120;
      project.arrangement = [
        {
          id: 's1',
          name: 'Breakdown',
          color: '#38bdf8',
          repeats: 1,
          activeSynthTrackIds: ['track-pad'],
          activeDrumTrackIds: ['hihat'],
        },
        {
          id: 's2',
          name: 'Full Drop',
          color: '#f43f5e',
          repeats: 1,
          activeSynthTrackIds: ['track-lead', 'track-pad', 'track-arp'],
          activeDrumTrackIds: ['kick', 'hihat'],
        },
      ];

      const arranged = parseSmf(exportProjectToMidi(project, { useArrangement: true }));
      expect(arranged.tracks[0].markers).toEqual([
        { tick: 0, text: 'Breakdown' },
        { tick: patternTicks, text: 'Full Drop' },
      ]);

      // Track 1 is track-lead: must have no notes in [0, patternTicks) and notes in [patternTicks, 2*patternTicks)
      const leadTrack = arranged.tracks[1];
      expect(leadTrack.noteOns.length).toBeGreaterThan(0);
      expect(leadTrack.noteOns.every((on) => on.tick >= patternTicks)).toBe(true);

      // Drum track: kick (GM 36) should only appear starting at patternTicks
      const kickHits = arranged.tracks[5].noteOns.filter((on) => on.pitch === 36);
      expect(kickHits.length).toBeGreaterThan(0);
      expect(kickHits.every((on) => on.tick >= patternTicks)).toBe(true);

      // Arpeggiator expansion check on single-loop export (track-arp is index 3 -> MIDI track 4)
      const arpOn = parseSmf(exportProjectToMidi(project)).tracks[4].noteOns;
      const offProject = cloneProject(project);
      offProject.synthTracks[3].arp = { mode: 'off', rateSteps: 2, octaves: 2, gate: 0.72 };
      const arpOff = parseSmf(exportProjectToMidi(offProject)).tracks[4].noteOns;

      // Arpeggiating held 3-note chords at 1/8 over 32 steps emits 16 single-note hits vs 12 chord notes
      expect(arpOn.length).toBe(16);
      expect(arpOff.length).toBe(12);
    });
  });
});
