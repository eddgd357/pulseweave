import React, { useEffect, useMemo, useRef } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import {
  NOTE_NAMES,
  SCALE_LABELS,
  type MidiNote,
  type ScaleName,
  type SynthTrack,
} from '@/core/types';
import { isNoteInScale, midiToNoteName } from '@/core/theory';

interface PianoRollProps {
  tracks: SynthTrack[];
  selectedTrackId: string;
  rootNote: number;
  scale: ScaleName;
  totalSteps: number;
  currentStep: number;
  isPlaying: boolean;
  onSelectTrack: (trackId: string) => void;
  onRootNoteChange: (root: number) => void;
  onScaleChange: (scale: ScaleName) => void;
  onToggleNote: (trackId: string, pitch: number, startStep: number, durationSteps?: number) => void;
  onUpdateNote: (trackId: string, noteId: string, patch: Partial<MidiNote>) => void;
  onDeleteNote: (trackId: string, noteId: string) => void;
  onChordFill: (trackId: string) => void;
  onClearTrack: (trackId: string) => void;
  onPreviewNote: (trackId: string, pitch: number) => void;
}

const MIN_MIDI = 36; // C2
const MAX_MIDI = 84; // C6
const ROW_H = 18;
const KEY_W = 58;
const STEP_W = 30;
const BLACK_SET = new Set([1, 3, 6, 8, 10]);

export const PianoRoll: React.FC<PianoRollProps> = ({
  tracks,
  selectedTrackId,
  rootNote,
  scale,
  totalSteps,
  currentStep,
  isPlaying,
  onSelectTrack,
  onRootNoteChange,
  onScaleChange,
  onToggleNote,
  onUpdateNote,
  onDeleteNote,
  onChordFill,
  onClearTrack,
  onPreviewNote,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const velScrollRef = useRef<HTMLDivElement>(null);
  const resizeStateRef = useRef<{
    noteId: string;
    startX: number;
    origDur: number;
    startStep: number;
  } | null>(null);

  const track = tracks.find((t) => t.id === selectedTrackId) ?? tracks[0];
  const stepsCount = Math.max(16, totalSteps);
  const gridW = stepsCount * STEP_W;
  const playStep = isPlaying ? currentStep % stepsCount : -1;

  // High-to-low pitch rows
  const pitches = useMemo(() => {
    const arr: number[] = [];
    for (let m = MAX_MIDI; m >= MIN_MIDI; m--) {
      arr.push(m);
    }
    return arr;
  }, []);

  // Scroll neatly to center around track notes on track change
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !track) return;
    const avgMidi =
      track.notes.length > 0
        ? track.notes.reduce((sum, n) => sum + n.pitch, 0) / track.notes.length
        : 60;
    const targetRow = MAX_MIDI - avgMidi;
    const targetY = targetRow * ROW_H - el.clientHeight * 0.45;
    el.scrollTop = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, targetY));
  }, [track?.id]);

  // Global pointer handlers for smooth note duration dragging
  useEffect(() => {
    if (!track) return;
    const handleMove = (e: PointerEvent) => {
      const rs = resizeStateRef.current;
      if (!rs) return;
      const dx = e.clientX - rs.startX;
      const deltaSteps = Math.round(dx / STEP_W);
      const maxDur = Math.max(1, stepsCount - rs.startStep);
      const nextDur = Math.max(1, Math.min(maxDur, rs.origDur + deltaSteps));
      onUpdateNote(track.id, rs.noteId, { durationSteps: nextDur });
    };
    const handleUp = () => {
      resizeStateRef.current = null;
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [track, stepsCount, onUpdateNote]);

  if (!track) return null;

  const syncVelocityScroll = () => {
    if (scrollRef.current && velScrollRef.current) {
      velScrollRef.current.scrollLeft = scrollRef.current.scrollLeft;
    }
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_10px_28px_rgba(0,0,0,0.4)] overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#111622] px-2.5 py-1.5 shrink-0">
        {/* Track tabs */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {tracks.map((t) => {
            const active = t.id === track.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTrack(t.id)}
                style={
                  active
                    ? {
                        borderColor: `${t.color}88`,
                        backgroundColor: `${t.color}1c`,
                        color: '#f8fafc',
                      }
                    : undefined
                }
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? ''
                    : 'border-slate-800 bg-[#0b0f18] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: t.color,
                    boxShadow: active ? `0 0 8px ${t.color}` : 'none',
                  }}
                />
                <span>{t.name}</span>
                {t.mute && (
                  <span
                    title="Track muted"
                    className="h-1.5 w-1.5 rounded-full bg-rose-400/90"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Scale badges + Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#080b12] px-1.5 py-0.5">
            <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Key
            </span>
            <select
              aria-label="Scale root note"
              value={rootNote}
              onChange={(e) => onRootNoteChange(Number(e.target.value))}
              className="bg-transparent font-mono text-[10.5px] font-semibold text-sky-300 outline-none cursor-pointer"
            >
              {NOTE_NAMES.map((n, idx) => (
                <option key={n} value={idx} className="bg-[#0e121b] text-slate-100">
                  {n}
                </option>
              ))}
            </select>
            <select
              aria-label="Musical scale"
              value={scale}
              onChange={(e) => onScaleChange(e.target.value as ScaleName)}
              className="bg-transparent font-mono text-[10.5px] font-medium text-slate-300 outline-none cursor-pointer"
            >
              {(Object.keys(SCALE_LABELS) as ScaleName[]).map((sc) => (
                <option key={sc} value={sc} className="bg-[#0e121b] text-slate-100">
                  {SCALE_LABELS[sc]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => onChordFill(track.id)}
            title="Populate a scale-locked 4-chord progression on this track"
            className="flex h-7 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2.5 text-[10.5px] font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            <span>Chord Fill</span>
          </button>

          <button
            type="button"
            onClick={() => onClearTrack(track.id)}
            title={`Clear all notes on ${track.name}`}
            className="flex h-7 items-center gap-1 rounded-md border border-slate-700/80 bg-[#151b28] px-2 text-[10.5px] font-medium text-slate-300 transition-colors hover:border-rose-400/60 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Main Scrollable Piano Roll Grid */}
      <div
        ref={scrollRef}
        onScroll={syncVelocityScroll}
        className="relative flex-1 min-h-[160px] overflow-auto bg-[#080a0f] select-none"
      >
        <div className="relative" style={{ width: KEY_W + gridW }}>
          {/* Sticky Step Ruler Header */}
          <div className="sticky top-0 z-20 flex h-5 border-b border-slate-800/90 bg-[#0d111a]">
            <div
              className="sticky left-0 z-30 flex items-center justify-center border-r border-slate-800/90 bg-[#0d111a] font-mono text-[8.5px] text-slate-500"
              style={{ width: KEY_W }}
            >
              PITCH
            </div>
            <div className="relative flex" style={{ width: gridW }}>
              {Array.from({ length: stepsCount }).map((_, step) => {
                const isBar = step % 16 === 0;
                const isBeat = step % 4 === 0;
                const isPlay = step === playStep;
                return (
                  <div
                    key={step}
                    className={`flex shrink-0 items-center pl-1 font-mono text-[8.5px] border-l ${
                      isPlay
                        ? 'bg-emerald-500/20 text-emerald-300 font-bold border-emerald-400/60'
                        : isBar
                          ? 'border-slate-600/80 text-slate-200 font-semibold'
                          : isBeat
                            ? 'border-slate-800/90 text-slate-400'
                            : 'border-slate-900 text-transparent'
                    }`}
                    style={{ width: STEP_W }}
                  >
                    {isBar ? `B${step / 16 + 1}` : isBeat ? `${Math.floor((step % 16) / 4) + 1}` : ''}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rows + Notes Layer */}
          <div className="relative flex">
            {/* Sticky Piano Key Labels */}
            <div
              className="sticky left-0 z-10 flex flex-col border-r border-slate-800/90 bg-[#0c1018] shrink-0"
              style={{ width: KEY_W }}
            >
              {pitches.map((midi) => {
                const pc = midi % 12;
                const isBlack = BLACK_SET.has(pc);
                const isC = pc === 0;
                const isRoot = pc === rootNote;
                const inScale = isNoteInScale(midi, rootNote, scale);
                return (
                  <button
                    key={midi}
                    type="button"
                    onClick={() => onPreviewNote(track.id, midi)}
                    style={{ height: ROW_H }}
                    className={`flex w-full items-center justify-between px-1.5 border-b border-slate-800/60 text-left transition-colors cursor-pointer ${
                      isBlack
                        ? 'bg-[#090c12] text-slate-400 hover:bg-[#161e2e]'
                        : 'bg-[#1a2232] text-slate-200 hover:bg-[#243046]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isRoot
                          ? 'bg-sky-400 shadow-[0_0_5px_#38bdf8]'
                          : inScale
                            ? 'bg-emerald-400/50'
                            : 'bg-transparent'
                      }`}
                    />
                    <span
                      className={`font-mono text-[8.5px] leading-none ${
                        isC ? 'font-bold text-slate-100' : isRoot ? 'font-semibold text-sky-300' : ''
                      }`}
                    >
                      {midiToNoteName(midi)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Step Matrix & Interactive Note Blocks */}
            <div
              className="relative shrink-0"
              style={{ width: gridW, height: pitches.length * ROW_H }}
            >
              {/* Background pitch rows */}
              {pitches.map((midi, rowIdx) => {
                const pc = midi % 12;
                const inScale = isNoteInScale(midi, rootNote, scale);
                const isRoot = pc === rootNote;
                const isC = pc === 0;
                return (
                  <div
                    key={midi}
                    style={{ top: rowIdx * ROW_H, height: ROW_H, width: gridW }}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickX = e.clientX - rect.left;
                      const stepIdx = Math.max(0, Math.min(stepsCount - 1, Math.floor(clickX / STEP_W)));
                      onToggleNote(track.id, midi, stepIdx, 2);
                      onPreviewNote(track.id, midi);
                    }}
                    className={`absolute left-0 border-b cursor-crosshair ${
                      isC ? 'border-slate-700/80' : 'border-slate-800/45'
                    } ${
                      isRoot
                        ? 'bg-sky-500/[0.08]'
                        : inScale
                          ? 'bg-[#111725]'
                          : 'bg-[#080a10]'
                    }`}
                  />
                );
              })}

              {/* Vertical step gridlines */}
              {Array.from({ length: stepsCount }).map((_, step) => {
                const isBar = step % 16 === 0;
                const isBeat = step % 4 === 0;
                return (
                  <div
                    key={step}
                    className={`pointer-events-none absolute top-0 bottom-0 border-l ${
                      isBar
                        ? 'border-slate-600/55'
                        : isBeat
                          ? 'border-slate-700/35'
                          : 'border-slate-800/25'
                    }`}
                    style={{ left: step * STEP_W }}
                  />
                );
              })}

              {/* Glowing LED playhead column */}
              {playStep >= 0 && (
                <div
                  className="pointer-events-none absolute top-0 bottom-0 z-10 bg-emerald-400/12 border-l-2 border-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                  style={{ left: playStep * STEP_W, width: STEP_W }}
                />
              )}

              {/* Active Notes */}
              {track.notes.map((note) => {
                if (note.pitch < MIN_MIDI || note.pitch > MAX_MIDI) return null;
                const rowIdx = MAX_MIDI - note.pitch;
                const left = note.startStep * STEP_W + 1;
                const width = Math.max(STEP_W - 2, note.durationSteps * STEP_W - 2);
                const top = rowIdx * ROW_H + 2;
                const height = ROW_H - 4;
                const alphaHex = Math.round(Math.max(0.45, note.velocity) * 235)
                  .toString(16)
                  .padStart(2, '0');
                return (
                  <div
                    key={note.id}
                    title={`${midiToNoteName(note.pitch)} · Step ${note.startStep + 1} · Len ${note.durationSteps} · Vel ${Math.round(note.velocity * 100)}% (Click to remove, drag right edge to resize)`}
                    style={{
                      left,
                      top,
                      width,
                      height,
                      backgroundColor: `${track.color}${alphaHex}`,
                      boxShadow: `0 0 8px ${track.color}55, inset 0 1px 0 rgba(255,255,255,0.45)`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNote(track.id, note.id);
                    }}
                    className="group absolute z-10 flex items-center justify-between rounded-[3px] border border-white/35 pl-1.5 pr-0.5 text-[#06080c] cursor-pointer hover:brightness-110"
                  >
                    <span className="truncate font-mono text-[8.5px] font-bold leading-none select-none">
                      {width > 28 ? midiToNoteName(note.pitch) : ''}
                    </span>
                    {/* Right-edge duration resize handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        resizeStateRef.current = {
                          noteId: note.id,
                          startX: e.clientX,
                          origDur: note.durationSteps,
                          startStep: note.startStep,
                        };
                      }}
                      onClick={(e) => e.stopPropagation()}
                      title="Drag to resize note duration"
                      className="h-full w-2 shrink-0 cursor-ew-resize rounded-r-[2px] bg-black/20 hover:bg-white/60 transition-colors"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Velocity Lane Underneath */}
      <div className="flex h-[54px] shrink-0 border-t border-slate-800/90 bg-[#0a0d14] select-none">
        <div
          className="flex shrink-0 flex-col items-center justify-center border-r border-slate-800/90 bg-[#0d111a] font-mono text-[8.5px] uppercase tracking-[0.08em] text-slate-500"
          style={{ width: KEY_W }}
        >
          <span>VEL</span>
          <span className="text-[7.5px] text-slate-600">{track.notes.length}n</span>
        </div>
        <div ref={velScrollRef} className="relative flex-1 overflow-x-hidden overflow-y-hidden">
          <div className="relative h-full" style={{ width: gridW }}>
            {/* Beat lines */}
            {Array.from({ length: stepsCount }).map((_, step) =>
              step % 4 === 0 ? (
                <div
                  key={step}
                  className="pointer-events-none absolute top-0 bottom-0 border-l border-slate-800/70"
                  style={{ left: step * STEP_W }}
                />
              ) : null,
            )}

            {/* Velocity stems */}
            {track.notes.map((note) => {
              const barH = Math.max(12, Math.round(note.velocity * 40));
              return (
                <button
                  key={note.id}
                  type="button"
                  title={`${midiToNoteName(note.pitch)} Velocity ${Math.round(note.velocity * 100)}% (Click vertically to adjust)`}
                  onClick={(e) => {
                    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
                    if (!rect) return;
                    const relY = 1 - (e.clientY - rect.top) / rect.height;
                    const nextVel = Math.max(0.1, Math.min(1.0, Number(relY.toFixed(2))));
                    onUpdateNote(track.id, note.id, { velocity: nextVel });
                  }}
                  style={{
                    left: note.startStep * STEP_W + 4,
                    width: Math.max(8, Math.min(STEP_W - 8, 14)),
                    height: '100%',
                  }}
                  className="absolute bottom-0 flex items-end justify-center pb-1 cursor-ns-resize hover:bg-white/[0.04]"
                >
                  <span
                    className="block w-1.5 rounded-t-sm transition-all"
                    style={{
                      height: barH,
                      backgroundColor: track.color,
                      boxShadow: `0 0 6px ${track.color}66`,
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
