import React, { useRef } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import type { DrumTrack, DrumVoiceId } from '@/core/types';

interface DrumSequencerProps {
  drumTracks: DrumTrack[];
  currentStep: number;
  isPlaying: boolean;
  totalSteps: number;
  onToggleStep: (drumId: DrumVoiceId, stepIndex: number, accent?: boolean) => void;
  onClearTrack: (drumId: DrumVoiceId) => void;
  onApplyEuclidean: (drumId: DrumVoiceId, pulses: number, rotation?: number) => void;
  onUpdateTrack: (drumId: DrumVoiceId, patch: Partial<DrumTrack>) => void;
}

const EUCLIDEAN_CYCLE = [3, 5, 7, 9, 11, 13];
const DISPLAY_STEPS = 32;

export const DrumSequencer: React.FC<DrumSequencerProps> = ({
  drumTracks,
  currentStep,
  isPlaying,
  totalSteps,
  onToggleStep,
  onClearTrack,
  onApplyEuclidean,
  onUpdateTrack,
}) => {
  const pulseIdxRef = useRef<Record<string, number>>({});
  const playStep = isPlaying ? currentStep % Math.min(DISPLAY_STEPS, Math.max(16, totalSteps)) : -1;
  const hasAnySolo = drumTracks.some((d) => d.solo);

  const cycleEuclidean = (drumId: DrumVoiceId) => {
    const idx = pulseIdxRef.current[drumId] ?? 0;
    const pulses = EUCLIDEAN_CYCLE[idx % EUCLIDEAN_CYCLE.length] ?? 5;
    pulseIdxRef.current[drumId] = (idx + 1) % EUCLIDEAN_CYCLE.length;
    onApplyEuclidean(drumId, pulses, drumId === 'snare' ? 2 : drumId === 'clap' ? 4 : 0);
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_10px_28px_rgba(0,0,0,0.4)] overflow-hidden shrink-0">
      {/* Header strip */}
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3 py-1.5">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
            TR-32 Analog Drum Matrix
          </h2>
          <span className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-400">
            32 STEPS
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-500">
          <span className="hidden sm:inline">
            <span className="text-slate-400 font-medium">Shift+Click</span> = Accent (100%)
          </span>
          <span className="hidden md:inline">
            <span className="text-slate-400 font-medium">Euc</span> = Cycles 3·5·7·9·11·13 pulses
          </span>
        </div>
      </div>

      {/* Step index ruler + rows */}
      <div className="px-2.5 py-2 overflow-x-auto">
        <div className="min-w-[820px] flex flex-col gap-1.5">
          {/* Ruler row */}
          <div className="flex items-center gap-2">
            <div className="w-[186px] shrink-0 flex items-center justify-between px-1 text-[9px] font-mono uppercase tracking-[0.08em] text-slate-500">
              <span>Voice</span>
              <span>M · S · Tools</span>
            </div>
            <div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: 'repeat(32, minmax(0, 1fr))' }}>
              {Array.from({ length: DISPLAY_STEPS }).map((_, i) => {
                const isBarStart = i === 0 || i === 16;
                const isBeat = i % 4 === 0;
                const isPlayhead = i === playStep;
                return (
                  <div
                    key={i}
                    className={`flex flex-col items-center gap-0.5 ${i === 16 ? 'pl-[3px]' : ''}`}
                  >
                    <span
                      className={`h-1 w-full rounded-full transition-colors ${
                        isPlayhead
                          ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                          : isBarStart
                            ? 'bg-slate-600/80'
                            : isBeat
                              ? 'bg-slate-700/70'
                              : 'bg-slate-800/40'
                      }`}
                    />
                    <span
                      className={`font-mono text-[8.5px] leading-none tabular-nums ${
                        isPlayhead
                          ? 'text-emerald-300 font-bold'
                          : isBeat
                            ? 'text-slate-300/90 font-semibold'
                            : 'text-slate-600'
                      }`}
                    >
                      {i + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 Drum Voice Rows */}
          {drumTracks.map((track) => {
            const isAudible = hasAnySolo ? track.solo : !track.mute;
            return (
              <div
                key={track.id}
                className={`flex items-center gap-2 transition-opacity ${isAudible ? 'opacity-100' : 'opacity-45'}`}
              >
                {/* Voice controls */}
                <div className="flex w-[186px] shrink-0 items-center justify-between gap-1.5 rounded-md border border-slate-800/75 bg-[#0a0d14] px-2 py-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-2.5 w-1 shrink-0 rounded-full"
                      style={{
                        backgroundColor: track.color,
                        boxShadow: isAudible ? `0 0 8px ${track.color}88` : 'none',
                      }}
                    />
                    <span className="truncate text-[11px] font-semibold tracking-wide text-slate-200">
                      {track.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={`Mute ${track.name}`}
                      onClick={() => onUpdateTrack(track.id, { mute: !track.mute })}
                      className={`h-5 w-5 rounded text-[9.5px] font-bold transition-colors cursor-pointer ${
                        track.mute
                          ? 'bg-rose-500/25 border border-rose-400/60 text-rose-300'
                          : 'bg-[#151b28] border border-slate-700/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      title={`Solo ${track.name}`}
                      onClick={() => onUpdateTrack(track.id, { solo: !track.solo })}
                      className={`h-5 w-5 rounded text-[9.5px] font-bold transition-colors cursor-pointer ${
                        track.solo
                          ? 'bg-amber-500/25 border border-amber-400/60 text-amber-300'
                          : 'bg-[#151b28] border border-slate-700/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      title={`Generate Euclidean rhythm for ${track.name} (cycles 3, 5, 7, 9, 11, 13 pulses)`}
                      onClick={() => cycleEuclidean(track.id)}
                      className="flex h-5 items-center gap-0.5 rounded border border-slate-700/70 bg-[#151b28] px-1.5 text-[9px] font-semibold text-sky-300 transition-colors hover:border-sky-400/50 hover:bg-sky-500/15 cursor-pointer"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      Euc
                    </button>
                    <button
                      type="button"
                      title={`Clear ${track.name}`}
                      onClick={() => onClearTrack(track.id)}
                      className="flex h-5 w-5 items-center justify-center rounded border border-slate-700/70 bg-[#151b28] text-slate-500 transition-colors hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>

                {/* 32 tactile drum pads */}
                <div className="grid flex-1 gap-[3px] select-none" style={{ gridTemplateColumns: 'repeat(32, minmax(0, 1fr))' }}>
                  {Array.from({ length: DISPLAY_STEPS }).map((_, stepIdx) => {
                    const stepData = track.steps[stepIdx];
                    const active = stepData?.active ?? false;
                    const velocity = stepData?.velocity ?? 0.8;
                    const isAccent = active && velocity >= 0.92;
                    const isPlayhead = stepIdx === playStep;
                    const beatAlt = Math.floor(stepIdx / 4) % 2 === 1;

                    return (
                      <div key={stepIdx} className={stepIdx === 16 ? 'pl-[3px]' : ''}>
                        <button
                          type="button"
                          aria-label={`${track.name} step ${stepIdx + 1}${active ? ' active' : ''}`}
                          onClick={(e) => onToggleStep(track.id, stepIdx, e.shiftKey)}
                          style={
                            active
                              ? {
                                  backgroundColor: isAccent ? track.color : `${track.color}${Math.round(Math.max(0.45, velocity) * 215).toString(16).padStart(2, '0')}`,
                                  boxShadow: isPlayhead
                                    ? `0 0 14px ${track.color}, inset 0 0 0 1px rgba(255,255,255,0.65)`
                                    : isAccent
                                      ? `0 0 10px ${track.color}88, inset 0 1px 0 rgba(255,255,255,0.5)`
                                      : `0 0 5px ${track.color}40, inset 0 1px 0 rgba(255,255,255,0.22)`,
                                }
                              : undefined
                          }
                          className={`relative flex h-7 w-full flex-col items-center justify-end rounded-[4px] border transition-all cursor-pointer ${
                            active
                              ? 'border-white/30'
                              : isPlayhead
                                ? 'border-emerald-400/70 bg-emerald-500/15'
                                : beatAlt
                                  ? 'border-slate-800/80 bg-[#182032] hover:border-slate-600/80 hover:bg-[#1f2940]'
                                  : 'border-slate-800/90 bg-[#121724] hover:border-slate-600/80 hover:bg-[#1a2235]'
                          }`}
                        >
                          {/* Subtle hardware LED slit at bottom of inactive/active pad */}
                          <span
                            className={`mb-1 h-[2.5px] w-[55%] rounded-full ${
                              active
                                ? isAccent
                                  ? 'bg-white shadow-[0_0_4px_white]'
                                  : 'bg-white/70'
                                : isPlayhead
                                  ? 'bg-emerald-300'
                                  : 'bg-slate-700/60'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
