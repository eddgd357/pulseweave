import React from 'react';
import {
  Copy,
  Layers,
  Minus,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import type { DrumTrack, SongSection, SynthTrack } from '@/core/types';

interface ArrangementTimelineProps {
  sections: SongSection[];
  synthTracks: SynthTrack[];
  drumTracks: DrumTrack[];
  bpm: number;
  totalSteps: number;
  arrangementMode: boolean;
  activeSectionIndex: number;
  currentStep: number;
  isPlaying: boolean;
  onSetArrangementMode: (enabled: boolean) => void;
  onSelectSection: (index: number) => void;
  onAddSection: () => void;
  onDuplicateSection: (id: string) => void;
  onDeleteSection: (id: string) => void;
  onUpdateSection: (id: string, patch: Partial<SongSection>) => void;
  onToggleSectionTrack: (sectionId: string, trackId: string, isDrum: boolean) => void;
}

function formatDuration(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const ArrangementTimeline: React.FC<ArrangementTimelineProps> = ({
  sections,
  synthTracks,
  drumTracks,
  bpm,
  totalSteps,
  arrangementMode,
  activeSectionIndex,
  currentStep,
  isPlaying,
  onSetArrangementMode,
  onSelectSection,
  onAddSection,
  onDuplicateSection,
  onDeleteSection,
  onUpdateSection,
  onToggleSectionTrack,
}) => {
  const safeSteps = Math.max(16, totalSteps);
  const barsPerLoop = safeSteps / 16;
  const totalLoops = sections.reduce((sum, s) => sum + Math.max(1, s.repeats), 0);
  const totalBars = totalLoops * barsPerLoop;
  const totalSeconds = (totalLoops * safeSteps * 60) / (Math.max(40, bpm) * 4);
  const stepProgress = ((currentStep % safeSteps) + safeSteps) % safeSteps / safeSteps;

  const setAllStemsForSection = (section: SongSection, enableAll: boolean) => {
    onUpdateSection(section.id, {
      activeSynthTrackIds: enableAll ? synthTracks.map((t) => t.id) : [],
      activeDrumTrackIds: enableAll ? drumTracks.map((d) => d.id) : [],
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden p-2.5">
      {/* Top Arrangement Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/85 bg-[#0e121b] px-3 py-2 shrink-0 shadow-[0_6px_20px_rgba(0,0,0,0.35)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/15 text-sky-300">
            <Layers className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-100">
                Song Arrangement Timeline
              </h2>
              <span className="rounded border border-slate-700/80 bg-[#151b28] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300 tabular-nums">
                {sections.length} sections · {totalBars} bars · {formatDuration(totalSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Playback Scope Toggle: Pattern Loop vs Full Song Arrangement */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080b12] p-0.5">
          <button
            type="button"
            onClick={() => onSetArrangementMode(false)}
            className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-all cursor-pointer ${
              !arrangementMode
                ? 'bg-sky-500/20 border border-sky-400/60 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.18)]'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Repeat className="h-3 w-3" />
            <span>Pattern Loop</span>
          </button>
          <button
            type="button"
            onClick={() => onSetArrangementMode(true)}
            className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-all cursor-pointer ${
              arrangementMode
                ? 'bg-emerald-500/20 border border-emerald-400/65 text-emerald-100 shadow-[0_0_14px_rgba(52,211,153,0.22)]'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Full Song Arrangement</span>
          </button>
        </div>

        {/* Add Section CTA */}
        <button
          type="button"
          onClick={onAddSection}
          className="flex h-7 items-center gap-1.5 rounded-md border border-sky-400/55 bg-sky-500/15 px-2.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Section</span>
        </button>
      </div>

      {/* Horizontal Proportional Section Blocks Strip */}
      <section className="flex shrink-0 flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3 py-1.5">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                arrangementMode && isPlaying
                  ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                  : arrangementMode
                    ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
                    : 'bg-slate-600'
              }`}
            />
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-200">
              Proportional Timeline Blocks
            </span>
          </div>
          <span className="font-mono text-[9.5px] text-slate-400">
            {arrangementMode
              ? `ACTIVE: ${sections[activeSectionIndex]?.name ?? 'Section 1'} (${activeSectionIndex + 1}/${sections.length})`
              : 'Enable "Full Song Arrangement" to play sections sequentially'}
          </span>
        </div>

        <div className="overflow-x-auto p-2.5">
          <div className="flex min-w-full items-stretch gap-2">
            {sections.map((section, idx) => {
              const isSelected = idx === activeSectionIndex;
              const isLivePlaying = isPlaying && arrangementMode && isSelected;
              const sectionBars = section.repeats * barsPerLoop;
              const brightness = section.filterScale ?? 1.0;
              const brightnessPct = Math.round(brightness * 100);
              const activeStemCount =
                section.activeSynthTrackIds.length + section.activeDrumTrackIds.length;
              const totalStemCount = synthTracks.length + drumTracks.length;

              return (
                <div
                  key={section.id}
                  onClick={() => onSelectSection(idx)}
                  style={{
                    flexGrow: section.repeats,
                    flexBasis: 0,
                    minWidth: '176px',
                    borderColor: isLivePlaying
                      ? section.color
                      : isSelected
                        ? `${section.color}88`
                        : 'rgba(30, 41, 59, 0.9)',
                    boxShadow: isLivePlaying
                      ? `0 0 22px ${section.color}40, inset 0 0 18px ${section.color}18`
                      : isSelected
                        ? `0 0 12px ${section.color}1c`
                        : 'none',
                  }}
                  className="relative flex flex-col justify-between gap-2 rounded-lg border bg-[#090c13] p-2.5 transition-all cursor-pointer overflow-hidden"
                >
                  {/* Color accent bar */}
                  <div
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      backgroundColor: section.color,
                      opacity: isLivePlaying ? 1 : isSelected ? 0.85 : 0.55,
                    }}
                  />

                  {/* Animated live playhead sweep */}
                  {isLivePlaying && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75"
                      style={{
                        width: `${Math.min(100, Math.max(4, stepProgress * 100))}%`,
                        background: `linear-gradient(90deg, ${section.color}12 0%, ${section.color}34 100%)`,
                        borderRight: `2px solid ${section.color}`,
                      }}
                    />
                  )}

                  {/* Header: Index + Editable Name + Duplicate/Delete */}
                  <div className="relative z-10 flex items-center justify-between gap-1.5 pt-0.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className="flex h-4 w-5 shrink-0 items-center justify-center rounded font-mono text-[9px] font-bold"
                        style={{
                          backgroundColor: `${section.color}24`,
                          color: section.color,
                        }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        aria-label={`Section ${idx + 1} name`}
                        value={section.name}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateSection(section.id, { name: e.target.value })}
                        className="w-full min-w-0 truncate rounded bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-100 focus:bg-slate-800/70"
                      />
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        title="Duplicate section"
                        aria-label={`Duplicate ${section.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateSection(section.id);
                        }}
                        className="flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-sky-300 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Delete section"
                        aria-label={`Delete ${section.name}`}
                        disabled={sections.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSection(section.id);
                        }}
                        className="flex h-5 w-5 items-center justify-center rounded text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Bar Count & Repeats Stepper */}
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded border border-slate-800 bg-[#0d121d] p-0.5">
                      <button
                        type="button"
                        title="Decrease bars"
                        aria-label={`Decrease bars for ${section.name}`}
                        disabled={section.repeats <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateSection(section.id, { repeats: section.repeats - 1 });
                        }}
                        className="flex h-4 w-4 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <Minus className="h-2.5 w-2.5" aria-hidden="true" />
                      </button>
                      <span className="px-1 font-mono text-[10px] font-semibold text-slate-200 tabular-nums">
                        {sectionBars} {sectionBars === 1 ? 'bar' : 'bars'}
                      </span>
                      <button
                        type="button"
                        title="Increase bars"
                        aria-label={`Increase bars for ${section.name}`}
                        disabled={section.repeats >= 4}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateSection(section.id, { repeats: section.repeats + 1 });
                        }}
                        className="flex h-4 w-4 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                      </button>
                    </div>

                    <span className="font-mono text-[9.5px] text-slate-400 tabular-nums">
                      {activeStemCount}/{totalStemCount} stems
                    </span>
                  </div>

                  {/* Filter Brightness Slider */}
                  <div
                    className="relative z-10 flex items-center gap-1.5 rounded border border-slate-800/80 bg-[#0d111a]/90 px-2 py-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Sun className="h-3 w-3 shrink-0 text-amber-400/90" />
                    <span className="text-[9px] font-medium uppercase tracking-[0.06em] text-slate-400 shrink-0">
                      Bright
                    </span>
                    <input
                      type="range"
                      aria-label={`${section.name} Filter Brightness`}
                      min={0.4}
                      max={1.3}
                      step={0.02}
                      value={brightness}
                      onChange={(e) =>
                        onUpdateSection(section.id, { filterScale: Number(e.target.value) })
                      }
                      className="pw-slider flex-1 min-w-[44px]"
                    />
                    <span className="w-8 text-right font-mono text-[9.5px] font-semibold text-amber-300 tabular-nums">
                      {brightnessPct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section Stem Activation Matrix */}
      <section className="flex flex-1 min-h-0 flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3 py-1.5 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-violet-400" />
            <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-200">
              Section Stem Activation Matrix
            </h3>
          </div>
          <span className="text-[10px] text-slate-400">
            Click pads to toggle Synth &amp; Drum stems per song section
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-2.5">
          <div className="min-w-[680px] flex flex-col gap-1">
            {/* Column Headers */}
            <div
              className="grid items-center gap-1.5 pb-1 border-b border-slate-800/80"
              style={{
                gridTemplateColumns: `178px repeat(${sections.length}, minmax(108px, 1fr))`,
              }}
            >
              <div className="px-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                Stem / Channel
              </div>
              {sections.map((section, idx) => {
                const isLive = isPlaying && arrangementMode && idx === activeSectionIndex;
                const allActive =
                  section.activeSynthTrackIds.length === synthTracks.length &&
                  section.activeDrumTrackIds.length === drumTracks.length;
                return (
                  <div
                    key={section.id}
                    onClick={() => onSelectSection(idx)}
                    className={`flex items-center justify-between gap-1 rounded-md border px-2 py-1 transition-colors cursor-pointer ${
                      isLive
                        ? 'border-emerald-400/70 bg-emerald-500/15'
                        : idx === activeSectionIndex
                          ? 'border-slate-700 bg-[#131926]'
                          : 'border-slate-800/70 bg-[#0a0d14]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: section.color,
                          boxShadow: isLive ? `0 0 8px ${section.color}` : 'none',
                        }}
                      />
                      <span className="truncate text-[10.5px] font-semibold text-slate-200">
                        {section.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      title={allActive ? 'Mute all stems in section' : 'Enable all stems in section'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setAllStemsForSection(section, !allActive);
                      }}
                      className="shrink-0 rounded border border-slate-700/80 bg-[#0e131e] px-1 py-[1px] font-mono text-[8px] font-semibold text-slate-400 hover:border-sky-400/50 hover:text-sky-200 cursor-pointer"
                    >
                      {allActive ? 'CLR' : 'ALL'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Group: Synth Stems */}
            <div className="px-2 pt-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-sky-400/80">
              Synth Stems
            </div>
            {synthTracks.map((track) => (
              <div
                key={track.id}
                className="grid items-center gap-1.5"
                style={{
                  gridTemplateColumns: `178px repeat(${sections.length}, minmax(108px, 1fr))`,
                }}
              >
                <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800/75 bg-[#0a0d14] px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: track.color, boxShadow: `0 0 8px ${track.color}88` }}
                    />
                    <span className="truncate text-[11px] font-semibold text-slate-200">
                      {track.name}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] text-slate-500">
                    {track.arp && track.arp.mode !== 'off' ? 'ARP' : 'SYN'}
                  </span>
                </div>

                {sections.map((section, idx) => {
                  const enabled = section.activeSynthTrackIds.includes(track.id);
                  const isLive = isPlaying && arrangementMode && idx === activeSectionIndex;
                  return (
                    <button
                      key={`${section.id}-${track.id}`}
                      type="button"
                      onClick={() => onToggleSectionTrack(section.id, track.id, false)}
                      aria-pressed={enabled}
                      style={
                        enabled
                          ? {
                              borderColor: `${track.color}88`,
                              backgroundColor: isLive ? `${track.color}38` : `${track.color}20`,
                              boxShadow: isLive
                                ? `0 0 14px ${track.color}55, inset 0 1px 0 rgba(255,255,255,0.22)`
                                : `inset 0 1px 0 rgba(255,255,255,0.12)`,
                            }
                          : undefined
                      }
                      className={`flex h-8 items-center justify-center gap-1.5 rounded-md border font-mono text-[9.5px] font-semibold transition-all cursor-pointer ${
                        enabled
                          ? 'text-slate-100'
                          : 'border-slate-800/70 bg-[#080b11] text-slate-600 hover:border-slate-700 hover:text-slate-400'
                      }`}
                    >
                      <span
                        className="h-1.5 w-4 rounded-full transition-opacity"
                        style={{
                          backgroundColor: enabled ? track.color : '#1e293b',
                          boxShadow: enabled ? `0 0 8px ${track.color}` : 'none',
                        }}
                      />
                      <span>{enabled ? 'ON' : 'OFF'}</span>
                    </button>
                  );
                })}
              </div>
            ))}

            {/* Group: Drum Stems */}
            <div className="px-2 pt-2 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-amber-400/80">
              Drum Stems
            </div>
            {drumTracks.map((drum) => (
              <div
                key={drum.id}
                className="grid items-center gap-1.5"
                style={{
                  gridTemplateColumns: `178px repeat(${sections.length}, minmax(108px, 1fr))`,
                }}
              >
                <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800/75 bg-[#0a0d14] px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: drum.color, boxShadow: `0 0 8px ${drum.color}88` }}
                    />
                    <span className="truncate text-[11px] font-semibold text-slate-200">
                      {drum.name}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] text-slate-500">DRM</span>
                </div>

                {sections.map((section, idx) => {
                  const enabled = section.activeDrumTrackIds.includes(drum.id);
                  const isLive = isPlaying && arrangementMode && idx === activeSectionIndex;
                  return (
                    <button
                      key={`${section.id}-${drum.id}`}
                      type="button"
                      onClick={() => onToggleSectionTrack(section.id, drum.id, true)}
                      aria-pressed={enabled}
                      style={
                        enabled
                          ? {
                              borderColor: `${drum.color}88`,
                              backgroundColor: isLive ? `${drum.color}38` : `${drum.color}20`,
                              boxShadow: isLive
                                ? `0 0 14px ${drum.color}55, inset 0 1px 0 rgba(255,255,255,0.22)`
                                : `inset 0 1px 0 rgba(255,255,255,0.12)`,
                            }
                          : undefined
                      }
                      className={`flex h-8 items-center justify-center gap-1.5 rounded-md border font-mono text-[9.5px] font-semibold transition-all cursor-pointer ${
                        enabled
                          ? 'text-slate-100'
                          : 'border-slate-800/70 bg-[#080b11] text-slate-600 hover:border-slate-700 hover:text-slate-400'
                      }`}
                    >
                      <span
                        className="h-1.5 w-4 rounded-full transition-opacity"
                        style={{
                          backgroundColor: enabled ? drum.color : '#1e293b',
                          boxShadow: enabled ? `0 0 8px ${drum.color}` : 'none',
                        }}
                      />
                      <span>{enabled ? 'ON' : 'OFF'}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
