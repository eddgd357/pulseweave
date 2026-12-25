import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Grid2x2, Stamp, X } from 'lucide-react';
import { buildChord, midiToNoteName, SCALE_INTERVALS } from '@/core/theory';
import { NOTE_NAMES, SCALE_LABELS, type ScaleName } from '@/core/types';

export interface ChordPadItem {
  id: string;
  roman: string;
  symbol: string;
  pitches: number[];
  noteLabels: string;
  accent: string;
}

interface ChordPadPanelProps {
  rootNote: number;
  scale: ScaleName;
  octave: number;
  trackName: string;
  trackColor: string;
  variant?: 'dock' | 'stage';
  onChordDown: (pitches: number[]) => void;
  onChordUp: (pitches: number[]) => void;
  onStampChord: (pitches: number[]) => void;
  onClose?: () => void;
}

const UPPER_ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;
const PAD_ACCENTS = [
  '#38bdf8',
  '#818cf8',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#fb7185',
  '#22d3ee',
] as const;

function buildDiatonicPads(rootNote: number, scale: ScaleName, octave: number): ChordPadItem[] {
  const normRoot = ((Math.round(rootNote) % 12) + 12) % 12;
  const intervals = SCALE_INTERVALS[scale] ?? SCALE_INTERVALS.major;
  const safeOct = Math.max(2, Math.min(5, Math.round(octave)));
  const tonicBase = (safeOct + 1) * 12 + normRoot;
  // Keep voicings in a warm, full midrange register (roughly C3-E5)
  const tonicMidi = tonicBase > 64 ? tonicBase - 12 : tonicBase;

  const pads: ChordPadItem[] = [];

  for (let i = 0; i < 8; i += 1) {
    const isSeventh = i === 7;
    const degIdx = isSeventh ? 0 : i;
    const scaleIdx = degIdx % intervals.length;
    const octWrap = Math.floor(degIdx / intervals.length);
    let degreeRoot = tonicMidi + (intervals[scaleIdx] ?? 0) + octWrap * 12;
    if (degreeRoot > 69) {
      degreeRoot -= 12;
    }

    const pitches = buildChord(degreeRoot, normRoot, scale, isSeventh ? 4 : 3);
    const rootPitch = pitches[0] ?? degreeRoot;
    const pc = ((rootPitch % 12) + 12) % 12;
    const rootName = NOTE_NAMES[pc];

    const i3 = (pitches[1] ?? rootPitch + 4) - rootPitch;
    const i5 = (pitches[2] ?? rootPitch + 7) - rootPitch;
    const i7 = pitches.length >= 4 ? pitches[3] - rootPitch : 0;

    const baseRoman = UPPER_ROMANS[degIdx % UPPER_ROMANS.length];
    let roman: string = baseRoman;
    let symbol: string = rootName;

    if (i3 === 3 && i5 === 6) {
      roman = `${baseRoman.toLowerCase()}°`;
      symbol = `${rootName}°`;
    } else if (i3 === 3 && i5 === 7) {
      roman = baseRoman.toLowerCase();
      symbol = `${rootName}m`;
    } else if (i3 === 4 && i5 === 8) {
      roman = `${baseRoman}+`;
      symbol = `${rootName}+`;
    } else if (i3 === 4 && i5 === 7) {
      roman = baseRoman;
      symbol = rootName;
    } else if (i3 === 2 || i3 === 5) {
      roman = baseRoman;
      symbol = `${rootName}sus`;
    }

    if (isSeventh) {
      const isMinorThird = i3 === 3;
      roman = isMinorThird ? 'i7' : 'I7';
      if (isMinorThird) {
        symbol = i7 === 11 ? `${rootName}mM7` : `${rootName}m7`;
      } else {
        symbol = i7 === 11 ? `${rootName}maj7` : `${rootName}7`;
      }
    }

    pads.push({
      id: `pad-${i}`,
      roman,
      symbol,
      pitches,
      noteLabels: pitches.map((p) => midiToNoteName(p)).join(' '),
      accent: PAD_ACCENTS[i % PAD_ACCENTS.length],
    });
  }

  return pads;
}

export const ChordPadPanel: React.FC<ChordPadPanelProps> = ({
  rootNote,
  scale,
  octave,
  trackName,
  trackColor,
  variant = 'dock',
  onChordDown,
  onChordUp,
  onStampChord,
  onClose,
}) => {
  const [activePadId, setActivePadId] = useState<string | null>(null);
  const heldPitchesRef = useRef<number[] | null>(null);
  const onChordUpRef = useRef(onChordUp);
  onChordUpRef.current = onChordUp;

  const pads = useMemo(() => buildDiatonicPads(rootNote, scale, octave), [rootNote, scale, octave]);
  const keyLabel = `${NOTE_NAMES[((rootNote % 12) + 12) % 12]} ${SCALE_LABELS[scale]}`;

  const releaseActiveChord = useCallback(() => {
    if (heldPitchesRef.current) {
      onChordUpRef.current(heldPitchesRef.current);
      heldPitchesRef.current = null;
    }
    setActivePadId(null);
  }, []);

  const triggerPad = useCallback(
    (pad: ChordPadItem) => {
      if (heldPitchesRef.current) {
        onChordUpRef.current(heldPitchesRef.current);
      }
      heldPitchesRef.current = pad.pitches;
      setActivePadId(pad.id);
      onChordDown(pad.pitches);
    },
    [onChordDown],
  );

  // Ensure no stuck notes on blur or unmount
  useEffect(() => {
    const handleBlur = () => releaseActiveChord();
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('blur', handleBlur);
      if (heldPitchesRef.current) {
        onChordUpRef.current(heldPitchesRef.current);
        heldPitchesRef.current = null;
      }
    };
  }, [releaseActiveChord]);

  if (variant === 'stage') {
    return (
      <div
        className="flex flex-col gap-1.5 rounded-xl border border-slate-700/60 bg-[#080c14]/80 px-3 py-2 backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.55)] select-none"
        onPointerUp={releaseActiveChord}
        onPointerCancel={releaseActiveChord}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Grid2x2 className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-200">
              Live Chord Pads
            </span>
            <span className="rounded border border-slate-700/70 bg-slate-900/80 px-1.5 py-[1px] font-mono text-[9px] text-sky-300">
              {keyLabel}
            </span>
          </div>
          <span className="flex items-center gap-1.5 font-mono text-[9.5px] text-slate-400">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: trackColor, boxShadow: `0 0 8px ${trackColor}` }}
            />
            {trackName} · Hold to perform
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {pads.map((pad) => {
            const active = activePadId === pad.id;
            return (
              <div
                key={pad.id}
                role="button"
                tabIndex={0}
                aria-label={`Play ${pad.roman} chord (${pad.symbol})`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  triggerPad(pad);
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  releaseActiveChord();
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                    e.preventDefault();
                    triggerPad(pad);
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    releaseActiveChord();
                  }
                }}
                style={
                  active
                    ? {
                        borderColor: pad.accent,
                        backgroundColor: `${pad.accent}35`,
                        boxShadow: `0 0 18px ${pad.accent}66, inset 0 1px 0 rgba(255,255,255,0.35)`,
                      }
                    : undefined
                }
                className={`group relative flex h-12 flex-col items-center justify-center rounded-lg border px-1.5 transition-all cursor-pointer outline-none ${
                  active
                    ? 'scale-[0.98] text-white'
                    : 'border-slate-700/75 bg-[#0f1624]/85 text-slate-200 hover:border-slate-500/80 hover:bg-[#152033]/90'
                }`}
              >
                <span
                  className="font-mono text-xs font-bold leading-none"
                  style={{ color: active ? '#ffffff' : pad.accent }}
                >
                  {pad.roman}
                </span>
                <span className="mt-0.5 font-mono text-[9.5px] font-medium text-slate-300 leading-none">
                  {pad.symbol}
                </span>
                <button
                  type="button"
                  title={`Stamp ${pad.symbol} onto ${trackName}`}
                  aria-label={`Stamp ${pad.symbol} to sequencer`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStampChord(pad.pitches);
                  }}
                  className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded bg-slate-900/80 text-slate-400 opacity-70 transition-all hover:bg-sky-500/30 hover:text-sky-200 hover:opacity-100 cursor-pointer"
                >
                  <Stamp className="h-2.5 w-2.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Docked DAW hardware bay directly above PianoKeyboard
  return (
    <div
      className="flex h-[82px] shrink-0 items-stretch border-t border-slate-800/90 bg-[#090d15] select-none"
      onPointerUp={releaseActiveChord}
      onPointerCancel={releaseActiveChord}
    >
      {/* Left hardware bay header matching PianoKeyboard's 196px width */}
      <div className="flex w-[196px] shrink-0 flex-col justify-between border-r border-slate-800/80 bg-[#0d111a] px-3 py-2">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <Grid2x2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-100">
              Chord Pads
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Hide Chord Pad panel"
              aria-label="Hide Chord Pad panel"
              className="flex h-5 w-5 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="truncate font-mono text-[10px] font-semibold text-sky-300">
            {keyLabel}
          </span>
          <span className="truncate text-[9px] text-slate-500">
            Hold pad · <span className="text-slate-400">Stamp</span> → {trackName}
          </span>
        </div>
      </div>

      {/* 8 Diatonic Chord Pads */}
      <div className="grid flex-1 grid-cols-8 gap-1.5 bg-[#070a10] p-1.5">
        {pads.map((pad) => {
          const active = activePadId === pad.id;
          return (
            <div
              key={pad.id}
              role="button"
              tabIndex={0}
              title={`${pad.roman} (${pad.symbol}) — ${pad.noteLabels} · Hold to play`}
              aria-label={`Play ${pad.roman} chord (${pad.symbol})`}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                triggerPad(pad);
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                releaseActiveChord();
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                  e.preventDefault();
                  triggerPad(pad);
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  releaseActiveChord();
                }
              }}
              style={
                active
                  ? {
                      borderColor: pad.accent,
                      backgroundColor: `${pad.accent}2e`,
                      boxShadow: `0 0 18px ${pad.accent}50, inset 0 1px 0 rgba(255,255,255,0.28)`,
                    }
                  : {
                      borderColor: `${pad.accent}35`,
                    }
              }
              className={`group relative flex flex-col items-center justify-center rounded-lg border bg-gradient-to-b from-[#131a28] to-[#0c1019] px-1.5 py-1 transition-all cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                active ? 'scale-[0.98]' : 'hover:from-[#182133] hover:to-[#101624]'
              }`}
            >
              {/* Top micro accent rail */}
              <span
                className="pointer-events-none absolute top-0 left-2 right-2 h-[2px] rounded-b-full transition-opacity"
                style={{
                  backgroundColor: pad.accent,
                  opacity: active ? 1 : 0.45,
                }}
              />

              {/* Stamp to Piano Roll button */}
              <button
                type="button"
                title={`Stamp ${pad.symbol} chord onto ${trackName}`}
                aria-label={`Stamp ${pad.symbol} onto ${trackName}`}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onStampChord(pad.pitches);
                }}
                className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded border border-slate-700/70 bg-[#0a0e17]/90 text-slate-400 transition-colors hover:border-sky-400/70 hover:bg-sky-500/20 hover:text-sky-200 cursor-pointer"
              >
                <Stamp className="h-2.5 w-2.5" />
              </button>

              <span
                className="font-mono text-sm font-bold leading-tight"
                style={{ color: active ? '#ffffff' : pad.accent }}
              >
                {pad.roman}
              </span>
              <span className="font-mono text-[10.5px] font-semibold text-slate-200 leading-tight">
                {pad.symbol}
              </span>
              <span className="hidden xl:block mt-0.5 truncate max-w-full font-mono text-[8px] text-slate-500 leading-none">
                {pad.noteLabels}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
