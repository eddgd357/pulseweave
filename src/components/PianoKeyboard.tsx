import React, { useCallback, useRef } from 'react';
import { Minus, Plus, Music2 } from 'lucide-react';
import { NOTE_NAMES } from '@/core/types';

interface PianoKeyboardProps {
  octave: number;
  activeNotes: number[];
  trackName: string;
  trackColor: string;
  onOctaveChange: (octave: number) => void;
  onNoteOn: (pitch: number) => void;
  onNoteOff: (pitch: number) => void;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_DEFS: Array<{ offset: number; afterWhiteIdx: number; label?: string }> = [
  { offset: 1, afterWhiteIdx: 0, label: 'W' },
  { offset: 3, afterWhiteIdx: 1, label: 'E' },
  { offset: 6, afterWhiteIdx: 3, label: 'T' },
  { offset: 8, afterWhiteIdx: 4, label: 'Y' },
  { offset: 10, afterWhiteIdx: 5, label: 'U' },
];

const WHITE_KEY_LABELS: Record<number, string> = {
  0: 'A',
  2: 'S',
  4: 'D',
  5: 'F',
  7: 'G',
  9: 'H',
  11: 'J',
  12: 'K',
};

function formatMidi(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${name}${oct}`;
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  octave,
  activeNotes,
  trackName,
  trackColor,
  onOctaveChange,
  onNoteOn,
  onNoteOff,
}) => {
  const heldPointerNoteRef = useRef<number | null>(null);
  const pointerDownRef = useRef(false);
  const activeSet = new Set(activeNotes);

  // Build 2 full octaves + top C (15 white keys total)
  const whiteKeys: Array<{ pitch: number; relOffset: number; label?: string; isC: boolean }> = [];
  for (let oct = 0; oct < 2; oct++) {
    for (const off of WHITE_OFFSETS) {
      const rel = oct * 12 + off;
      whiteKeys.push({
        pitch: (octave + 1) * 12 + rel,
        relOffset: rel,
        label: WHITE_KEY_LABELS[rel],
        isC: off === 0,
      });
    }
  }
  whiteKeys.push({
    pitch: (octave + 1) * 12 + 24,
    relOffset: 24,
    isC: true,
  });

  const totalWhite = whiteKeys.length;
  const whitePct = 100 / totalWhite;

  const blackKeys: Array<{ pitch: number; leftPct: number; label?: string }> = [];
  for (let oct = 0; oct < 2; oct++) {
    for (const bd of BLACK_DEFS) {
      const rel = oct * 12 + bd.offset;
      const whiteIdx = oct * 7 + bd.afterWhiteIdx;
      blackKeys.push({
        pitch: (octave + 1) * 12 + rel,
        leftPct: (whiteIdx + 1) * whitePct,
        label: oct === 0 ? bd.label : undefined,
      });
    }
  }

  const startNote = useCallback(
    (pitch: number) => {
      if (heldPointerNoteRef.current === pitch) return;
      if (heldPointerNoteRef.current !== null) {
        onNoteOff(heldPointerNoteRef.current);
      }
      heldPointerNoteRef.current = pitch;
      onNoteOn(pitch);
    },
    [onNoteOn, onNoteOff],
  );

  const stopNote = useCallback(() => {
    if (heldPointerNoteRef.current !== null) {
      onNoteOff(heldPointerNoteRef.current);
      heldPointerNoteRef.current = null;
    }
    pointerDownRef.current = false;
  }, [onNoteOff]);

  const activeLabel =
    activeNotes.length > 0
      ? activeNotes
          .slice()
          .sort((a, b) => a - b)
          .slice(0, 4)
          .map(formatMidi)
          .join(' ')
      : null;

  return (
    <div
      className="flex h-[74px] shrink-0 items-stretch border-t border-slate-800/90 bg-[#080b11] select-none"
      onPointerUp={stopNote}
      onPointerLeave={stopNote}
      onPointerCancel={stopNote}
    >
      {/* Left hardware controller bay */}
      <div className="flex w-[196px] shrink-0 flex-col justify-between border-r border-slate-800/80 bg-[#0d111a] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="h-2 w-2 shrink-0 rounded-full shadow-[0_0_8px_currentColor]"
              style={{ backgroundColor: trackColor, color: trackColor }}
            />
            <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-200">
              {trackName}
            </span>
          </div>
          {activeLabel ? (
            <span
              className="rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold"
              style={{ backgroundColor: `${trackColor}24`, color: trackColor }}
            >
              {activeLabel}
            </span>
          ) : (
            <Music2 className="h-3 w-3 text-slate-600" />
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-slate-500 font-medium">
            Octave
          </span>
          <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#080b12] p-0.5">
            <button
              type="button"
              onClick={() => onOctaveChange(Math.max(1, octave - 1))}
              disabled={octave <= 1}
              aria-label="Octave down"
              className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-8 text-center font-mono text-[10.5px] font-semibold text-slate-200">
              C{octave}
            </span>
            <button
              type="button"
              onClick={() => onOctaveChange(Math.min(6, octave + 1))}
              disabled={octave >= 6}
              aria-label="Octave up"
              className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive 2-octave keybed */}
      <div className="relative flex-1 overflow-hidden bg-[#06080c] px-1.5 py-1.5">
        <div className="relative h-full w-full flex gap-[2px]">
          {whiteKeys.map((wk) => {
            const isActive = activeSet.has(wk.pitch);
            return (
              <button
                key={wk.pitch}
                type="button"
                aria-label={`Play ${formatMidi(wk.pitch)}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  pointerDownRef.current = true;
                  startNote(wk.pitch);
                }}
                onPointerEnter={() => {
                  if (pointerDownRef.current) startNote(wk.pitch);
                }}
                style={
                  isActive
                    ? {
                        background: `linear-gradient(180deg, ${trackColor}cc 0%, ${trackColor} 100%)`,
                        boxShadow: `0 0 14px ${trackColor}80, inset 0 1px 0 rgba(255,255,255,0.45)`,
                      }
                    : undefined
                }
                className={`relative flex h-full flex-1 flex-col items-center justify-end rounded-b-[4px] rounded-t-[2px] border transition-colors pb-1 cursor-pointer ${
                  isActive
                    ? 'border-white/40 text-[#06080c]'
                    : 'border-slate-700/40 bg-gradient-to-b from-[#cfd7e6] via-[#e2e8f0] to-[#bcc6d8] text-slate-600 hover:from-[#e2e8f0] hover:to-[#d3dbe9]'
                }`}
              >
                {wk.label && (
                  <span
                    className={`font-mono text-[8.5px] font-bold leading-none ${
                      isActive ? 'text-[#06080c]' : 'text-slate-600'
                    }`}
                  >
                    {wk.label}
                  </span>
                )}
                {wk.isC && !wk.label && (
                  <span className="font-mono text-[7.5px] font-semibold leading-none text-slate-500">
                    {formatMidi(wk.pitch)}
                  </span>
                )}
              </button>
            );
          })}

          {/* Black keys overlaid cleanly */}
          {blackKeys.map((bk) => {
            const isActive = activeSet.has(bk.pitch);
            return (
              <button
                key={bk.pitch}
                type="button"
                aria-label={`Play ${formatMidi(bk.pitch)}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  pointerDownRef.current = true;
                  startNote(bk.pitch);
                }}
                onPointerEnter={(e) => {
                  e.stopPropagation();
                  if (pointerDownRef.current) startNote(bk.pitch);
                }}
                style={{
                  left: `${bk.leftPct}%`,
                  width: `${whitePct * 0.62}%`,
                  transform: 'translateX(-50%)',
                  ...(isActive
                    ? {
                        background: `linear-gradient(180deg, ${trackColor} 0%, ${trackColor}bb 100%)`,
                        boxShadow: `0 0 12px ${trackColor}aa`,
                      }
                    : undefined),
                }}
                className={`absolute top-0 z-10 flex h-[60%] flex-col items-center justify-end rounded-b-[3px] border pb-1 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-white/50 text-[#06080c]'
                    : 'border-slate-950 bg-gradient-to-b from-[#1e2636] via-[#0f141e] to-[#080b11] text-slate-400 shadow-[0_3px_6px_rgba(0,0,0,0.7),inset_0_-2px_0_rgba(255,255,255,0.06)] hover:from-[#293449]'
                }`}
              >
                {bk.label && (
                  <span
                    className={`font-mono text-[8px] font-bold leading-none ${
                      isActive ? 'text-[#06080c]' : 'text-slate-400'
                    }`}
                  >
                    {bk.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
