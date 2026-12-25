import React from 'react';
import { SlidersHorizontal, Sparkles, Disc3, Flame, ShieldCheck, Radio } from 'lucide-react';
import type { DrumTrack, DrumVoiceId, FxRackConfig, SynthTrack } from '@/core/types';
import { RotaryKnob } from './RotaryKnob';

interface MixerConsoleProps {
  synthTracks: SynthTrack[];
  drumTracks: DrumTrack[];
  fx: FxRackConfig;
  selectedTrackId: string;
  onSelectTrack: (trackId: string) => void;
  onUpdateSynth: (trackId: string, patch: Partial<SynthTrack>) => void;
  onUpdateDrum: (drumId: DrumVoiceId, patch: Partial<DrumTrack>) => void;
  onUpdateFx: (patch: Partial<FxRackConfig>) => void;
}

function gainToDbText(gain: number): string {
  if (gain <= 0.005) return '-∞ dB';
  const db = 20 * Math.log10(gain);
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

function fmtPct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

interface VerticalFaderProps {
  value: number;
  min?: number;
  max?: number;
  color: string;
  label: string;
  onChange: (val: number) => void;
}

const VerticalFader: React.FC<VerticalFaderProps> = ({
  value,
  min = 0,
  max = 1.2,
  color,
  label,
  onChange,
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  return (
    <div className="relative flex flex-1 min-h-[140px] w-full flex-col items-center justify-center py-2 select-none">
      {/* Recessed track rail */}
      <div className="relative h-full w-3 rounded-full bg-[#06080d] border border-slate-800/90 shadow-inner">
        {/* Tick marks */}
        {[15, 35, 55, 75, 92].map((t) => (
          <span
            key={t}
            className="pointer-events-none absolute -left-2.5 h-px w-1.5 bg-slate-700/80"
            style={{ bottom: `${t}%` }}
          />
        ))}
        {[15, 35, 55, 75, 92].map((t) => (
          <span
            key={`r-${t}`}
            className="pointer-events-none absolute -right-2.5 h-px w-1.5 bg-slate-700/80"
            style={{ bottom: `${t}%` }}
          />
        ))}

        {/* Active LED level bar */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 rounded-full"
          style={{
            height: `${pct}%`,
            background: `linear-gradient(0deg, ${color}55 0%, ${color} 100%)`,
            boxShadow: `0 0 10px ${color}55`,
          }}
        />

        {/* Hardware fader thumb cap */}
        <div
          className="pointer-events-none absolute left-1/2 h-4 w-7 -translate-x-1/2 translate-y-1/2 rounded-[3px] border border-slate-500/80 bg-gradient-to-b from-[#334155] via-[#1e293b] to-[#0f172a] shadow-[0_3px_8px_rgba(0,0,0,0.8)] flex items-center justify-center"
          style={{ bottom: `${pct}%` }}
        >
          <span className="h-[2px] w-4 rounded-full" style={{ backgroundColor: color }} />
        </div>

        {/* Invisible accessible vertical range input overlay */}
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={0.01}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: '156px',
            height: '32px',
            transform: 'translate(-50%, -50%) rotate(-90deg)',
            opacity: 0,
            cursor: 'ns-resize',
          }}
        />
      </div>
    </div>
  );
};

export const MixerConsole: React.FC<MixerConsoleProps> = ({
  synthTracks,
  drumTracks,
  fx,
  selectedTrackId,
  onSelectTrack,
  onUpdateSynth,
  onUpdateDrum,
  onUpdateFx,
}) => {
  const hasAnySynthSolo = synthTracks.some((t) => t.solo);
  const avgDrumVol =
    drumTracks.length > 0
      ? drumTracks.reduce((acc, d) => acc + d.volume, 0) / drumTracks.length
      : 0.85;
  const allDrumsMuted = drumTracks.length > 0 && drumTracks.every((d) => d.mute);

  const setDrumBusVolume = (nextAvg: number) => {
    const ratio = avgDrumVol > 0.05 ? nextAvg / avgDrumVol : 1;
    for (const d of drumTracks) {
      const scaled = avgDrumVol > 0.05 ? d.volume * ratio : nextAvg;
      onUpdateDrum(d.id, { volume: Math.max(0, Math.min(1.2, Number(scaled.toFixed(2)))) });
    }
  };

  return (
    <div className="flex h-full flex-col lg:flex-row gap-2.5 overflow-y-auto p-3">
      {/* LEFT: 5-Channel Mixer Strips + Master Output */}
      <div className="flex flex-[1.15] min-w-0 flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3.5 py-2 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
              Channel Console
            </h3>
          </div>
          <span className="font-mono text-[9.5px] text-slate-500">4 SYNTH + DRUM BUS + MASTER</span>
        </div>

        <div className="grid flex-1 min-h-0 grid-cols-6 gap-2 p-2.5 overflow-x-auto">
          {/* 4 Synth Channels */}
          {synthTracks.map((track) => {
            const isSelected = track.id === selectedTrackId;
            const audible = hasAnySynthSolo ? track.solo : !track.mute;
            return (
              <div
                key={track.id}
                onClick={() => onSelectTrack(track.id)}
                className={`flex min-w-[92px] flex-col items-center justify-between rounded-lg border px-2 py-2.5 transition-colors ${
                  isSelected
                    ? 'border-slate-600/90 bg-[#121826]'
                    : 'border-slate-800/80 bg-[#090c13] hover:border-slate-700/80'
                }`}
              >
                <div className="flex w-full flex-col items-center gap-1">
                  <span
                    className="h-1 w-full rounded-full"
                    style={{
                      backgroundColor: track.color,
                      opacity: audible ? 1 : 0.3,
                      boxShadow: audible ? `0 0 8px ${track.color}77` : 'none',
                    }}
                  />
                  <span className="truncate max-w-full text-[10.5px] font-semibold text-slate-200">
                    {track.name}
                  </span>
                </div>

                {/* Pan & FX Sends */}
                <div className="flex flex-col items-center gap-1.5 py-1.5">
                  <RotaryKnob
                    label="Pan"
                    size={32}
                    value={track.pan}
                    min={-1}
                    max={1}
                    step={0.05}
                    defaultValue={0}
                    bipolar
                    color={track.color}
                    format={(v) => (Math.abs(v) < 0.04 ? 'C' : `${v < 0 ? 'L' : 'R'}${Math.round(Math.abs(v) * 100)}`)}
                    onChange={(v) => onUpdateSynth(track.id, { pan: v })}
                  />
                  <div className="flex items-center gap-1">
                    <RotaryKnob
                      label="Dly"
                      size={28}
                      value={track.delaySend}
                      min={0}
                      max={1}
                      step={0.02}
                      defaultValue={0}
                      color="#38bdf8"
                      format={fmtPct}
                      onChange={(v) => onUpdateSynth(track.id, { delaySend: v })}
                    />
                    <RotaryKnob
                      label="Rev"
                      size={28}
                      value={track.reverbSend}
                      min={0}
                      max={1}
                      step={0.02}
                      defaultValue={0}
                      color="#a78bfa"
                      format={fmtPct}
                      onChange={(v) => onUpdateSynth(track.id, { reverbSend: v })}
                    />
                  </div>
                </div>

                <VerticalFader
                  value={track.volume}
                  color={track.color}
                  label={`${track.name} volume`}
                  onChange={(v) => onUpdateSynth(track.id, { volume: v })}
                />

                <div className="flex w-full flex-col items-center gap-1.5 pt-1">
                  <span className="font-mono text-[9.5px] text-slate-300 tabular-nums">
                    {gainToDbText(track.volume)}
                  </span>
                  <div className="flex w-full gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateSynth(track.id, { mute: !track.mute });
                      }}
                      className={`flex-1 rounded py-1 text-[9.5px] font-bold transition-colors cursor-pointer ${
                        track.mute
                          ? 'bg-rose-500/25 border border-rose-400/60 text-rose-300'
                          : 'bg-[#151b28] border border-slate-700/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateSynth(track.id, { solo: !track.solo });
                      }}
                      className={`flex-1 rounded py-1 text-[9.5px] font-bold transition-colors cursor-pointer ${
                        track.solo
                          ? 'bg-amber-500/25 border border-amber-400/60 text-amber-300'
                          : 'bg-[#151b28] border border-slate-700/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      S
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Channel 5: Drum Group Bus + 4 mini mute pills */}
          <div className="flex min-w-[92px] flex-col items-center justify-between rounded-lg border border-amber-500/25 bg-[#090c13] px-2 py-2.5">
            <div className="flex w-full flex-col items-center gap-1">
              <span className="h-1 w-full rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
              <span className="text-[10.5px] font-semibold text-amber-200">Drum Bus</span>
            </div>

            <div className="grid grid-cols-2 gap-1 w-full py-2">
              {drumTracks.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  title={`Toggle ${d.name} mute`}
                  onClick={() => onUpdateDrum(d.id, { mute: !d.mute })}
                  style={
                    !d.mute
                      ? { borderColor: `${d.color}66`, backgroundColor: `${d.color}20`, color: d.color }
                      : undefined
                  }
                  className={`rounded border py-1 text-[8.5px] font-mono font-bold uppercase transition-colors cursor-pointer ${
                    d.mute
                      ? 'border-slate-800 bg-[#121724] text-slate-600 line-through'
                      : ''
                  }`}
                >
                  {d.name.slice(0, 3)}
                </button>
              ))}
            </div>

            <VerticalFader
              value={avgDrumVol}
              color="#fbbf24"
              label="Drum bus volume"
              onChange={setDrumBusVolume}
            />

            <div className="flex w-full flex-col items-center gap-1.5 pt-1">
              <span className="font-mono text-[9.5px] text-amber-200/90 tabular-nums">
                {gainToDbText(avgDrumVol)}
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextMute = !allDrumsMuted;
                  for (const d of drumTracks) {
                    onUpdateDrum(d.id, { mute: nextMute });
                  }
                }}
                className={`w-full rounded py-1 text-[9.5px] font-bold transition-colors cursor-pointer ${
                  allDrumsMuted
                    ? 'bg-rose-500/25 border border-rose-400/60 text-rose-300'
                    : 'bg-[#151b28] border border-slate-700/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {allDrumsMuted ? 'MUTED' : 'BUS M'}
              </button>
            </div>
          </div>

          {/* Master Output Strip */}
          <div className="flex min-w-[92px] flex-col items-center justify-between rounded-lg border border-sky-500/35 bg-gradient-to-b from-[#101828] to-[#0a0f18] px-2 py-2.5">
            <div className="flex w-full flex-col items-center gap-1">
              <span className="h-1 w-full rounded-full bg-gradient-to-r from-sky-400 via-violet-400 to-emerald-400" />
              <span className="text-[10.5px] font-bold tracking-wider text-slate-100 uppercase">Master</span>
            </div>

            <div className="flex flex-col items-center gap-2 py-2">
              <button
                type="button"
                onClick={() => onUpdateFx({ limiterEnabled: !fx.limiterEnabled })}
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[9px] font-mono font-semibold transition-colors cursor-pointer ${
                  fx.limiterEnabled
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-800 bg-[#121724] text-slate-500'
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                LIMIT
              </button>
              <span className="text-[8.5px] font-mono text-slate-500 uppercase">Brickwall</span>
            </div>

            <VerticalFader
              value={fx.masterVolume}
              max={1.25}
              color="#38bdf8"
              label="Master volume"
              onChange={(v) => onUpdateFx({ masterVolume: v })}
            />

            <div className="flex w-full flex-col items-center gap-1.5 pt-1">
              <span className="font-mono text-[10px] font-bold text-sky-300 tabular-nums">
                {gainToDbText(fx.masterVolume)}
              </span>
              <span className="w-full rounded border border-sky-500/30 bg-sky-500/10 py-1 text-center font-mono text-[9px] font-semibold text-sky-300">
                OUT 1/2
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT: Master FX Rack */}
      <div className="flex flex-1 min-w-0 flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3.5 py-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
              Master FX Rack
            </h3>
          </div>
          <span className="font-mono text-[9.5px] text-slate-500">SEND &amp; INSERT BUS</span>
        </div>

        <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5">
          {/* Ping-Pong Delay */}
          <div
            className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${
              fx.delayEnabled
                ? 'border-sky-500/35 bg-[#090d16]'
                : 'border-slate-800/80 bg-[#080a10] opacity-75'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-sky-400" />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-200">
                  Ping-Pong Delay
                </span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateFx({ delayEnabled: !fx.delayEnabled })}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold transition-colors cursor-pointer ${
                  fx.delayEnabled
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-300'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
              >
                {fx.delayEnabled ? 'ON' : 'BYP'}
              </button>
            </div>
            <div className="flex items-center justify-around pt-2">
              <RotaryKnob
                label="Time"
                size={42}
                value={fx.delayTimeSteps}
                min={1}
                max={8}
                step={1}
                defaultValue={3}
                color="#38bdf8"
                disabled={!fx.delayEnabled}
                format={(v) => `${Math.round(v)}/16`}
                onChange={(v) => onUpdateFx({ delayTimeSteps: v })}
              />
              <RotaryKnob
                label="Fdbk"
                size={42}
                value={fx.delayFeedback}
                min={0}
                max={0.85}
                step={0.01}
                defaultValue={0.38}
                color="#38bdf8"
                disabled={!fx.delayEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ delayFeedback: v })}
              />
              <RotaryKnob
                label="Mix"
                size={42}
                value={fx.delayMix}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.28}
                color="#38bdf8"
                disabled={!fx.delayEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ delayMix: v })}
              />
            </div>
          </div>

          {/* Algorithmic Reverb */}
          <div
            className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${
              fx.reverbEnabled
                ? 'border-violet-500/35 bg-[#090d16]'
                : 'border-slate-800/80 bg-[#080a10] opacity-75'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Disc3 className="h-3.5 w-3.5 text-violet-400" />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-200">
                  Algorithmic Reverb
                </span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateFx({ reverbEnabled: !fx.reverbEnabled })}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold transition-colors cursor-pointer ${
                  fx.reverbEnabled
                    ? 'border-violet-400/70 bg-violet-500/20 text-violet-300'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
              >
                {fx.reverbEnabled ? 'ON' : 'BYP'}
              </button>
            </div>
            <div className="flex items-center justify-around pt-2">
              <RotaryKnob
                label="Size"
                size={42}
                value={fx.reverbSize}
                min={0.2}
                max={1}
                step={0.01}
                defaultValue={0.68}
                color="#a78bfa"
                disabled={!fx.reverbEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ reverbSize: v })}
              />
              <RotaryKnob
                label="Damp"
                size={42}
                value={fx.reverbDamping}
                min={0}
                max={0.95}
                step={0.01}
                defaultValue={0.42}
                color="#a78bfa"
                disabled={!fx.reverbEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ reverbDamping: v })}
              />
              <RotaryKnob
                label="Mix"
                size={42}
                value={fx.reverbMix}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.32}
                color="#a78bfa"
                disabled={!fx.reverbEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ reverbMix: v })}
              />
            </div>
          </div>

          {/* Stereo Chorus */}
          <div
            className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${
              fx.chorusEnabled
                ? 'border-emerald-500/35 bg-[#090d16]'
                : 'border-slate-800/80 bg-[#080a10] opacity-75'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-200">
                  Stereo Chorus
                </span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateFx({ chorusEnabled: !fx.chorusEnabled })}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold transition-colors cursor-pointer ${
                  fx.chorusEnabled
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
              >
                {fx.chorusEnabled ? 'ON' : 'BYP'}
              </button>
            </div>
            <div className="flex items-center justify-around pt-2">
              <RotaryKnob
                label="Rate"
                size={42}
                value={fx.chorusRate}
                min={0.1}
                max={5}
                step={0.05}
                defaultValue={0.85}
                color="#34d399"
                disabled={!fx.chorusEnabled}
                format={(v) => `${v.toFixed(2)}Hz`}
                onChange={(v) => onUpdateFx({ chorusRate: v })}
              />
              <RotaryKnob
                label="Depth"
                size={42}
                value={fx.chorusDepth}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.45}
                color="#34d399"
                disabled={!fx.chorusEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ chorusDepth: v })}
              />
              <RotaryKnob
                label="Mix"
                size={42}
                value={fx.chorusMix}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.25}
                color="#34d399"
                disabled={!fx.chorusEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ chorusMix: v })}
              />
            </div>
          </div>

          {/* Tape Drive & Limiter */}
          <div
            className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${
              fx.driveEnabled
                ? 'border-rose-500/35 bg-[#090d16]'
                : 'border-slate-800/80 bg-[#080a10] opacity-75'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-rose-400" />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-200">
                  Tape Drive &amp; Safety
                </span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateFx({ driveEnabled: !fx.driveEnabled })}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold transition-colors cursor-pointer ${
                  fx.driveEnabled
                    ? 'border-rose-400/70 bg-rose-500/20 text-rose-300'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
              >
                {fx.driveEnabled ? 'ON' : 'BYP'}
              </button>
            </div>
            <div className="flex items-center justify-around pt-2">
              <RotaryKnob
                label="Drive"
                size={46}
                value={fx.driveAmount}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.2}
                color="#fb7185"
                disabled={!fx.driveEnabled}
                format={fmtPct}
                onChange={(v) => onUpdateFx({ driveAmount: v })}
              />
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateFx({ limiterEnabled: !fx.limiterEnabled })}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] font-semibold transition-colors cursor-pointer ${
                    fx.limiterEnabled
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {fx.limiterEnabled ? 'Limiter Active' : 'Limiter Off'}
                </button>
                <span className="font-mono text-[9px] text-slate-500">
                  -0.3 dBFS True-Peak Ceiling
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
