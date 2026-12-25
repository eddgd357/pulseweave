import React, { useEffect, useRef } from 'react';
import type { AudioAnalysisData } from '@/core/types';

interface VisualizerBarProps {
  getAnalysisData: () => AudioAnalysisData;
  isPlaying: boolean;
  trackColor?: string;
}

const BAND_COUNT = 64;
const DB_MARKS = [
  { label: '0', norm: 1.0 },
  { label: '-3', norm: 0.71 },
  { label: '-6', norm: 0.5 },
  { label: '-12', norm: 0.25 },
  { label: '-24', norm: 0.06 },
];

function linearToDbString(peak: number): string {
  if (peak < 0.001) return '-∞';
  const db = 20 * Math.log10(peak);
  return `${db >= 0 ? '+' : ''}${Math.max(-60, db).toFixed(1)}`;
}

function linearToMeterNorm(peak: number): number {
  if (peak <= 0.0008) return 0;
  const db = 20 * Math.log10(peak);
  return Math.max(0, Math.min(1, (db + 48) / 48));
}

export const VisualizerBar: React.FC<VisualizerBarProps> = ({
  getAnalysisData,
  isPlaying,
  trackColor = '#38bdf8',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const getDataRef = useRef(getAnalysisData);
  const playingRef = useRef(isPlaying);
  const colorRef = useRef(trackColor);

  getDataRef.current = getAnalysisData;
  playingRef.current = isPlaying;
  colorRef.current = trackColor;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const peaks = new Float32Array(BAND_COUNT);
    const smoothedBands = new Float32Array(BAND_COUNT);
    let smoothL = 0;
    let smoothR = 0;
    let holdL = 0;
    let holdR = 0;
    let holdTimerL = 0;
    let holdTimerR = 0;
    let phase = 0;
    let rafId = 0;
    let width = container.clientWidth || 1200;
    let height = 88;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = 88;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const drawFrame = () => {
      phase += 0.032;
      const data = getDataRef.current();
      const wf = data.waveform;
      const sp = data.spectrum;
      const activeAccent = colorRef.current;

      // Clear recessed studio analyzer bed
      ctx.fillStyle = '#090c13';
      ctx.fillRect(0, 0, width, height);

      // Subtle background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, 'rgba(30, 41, 59, 0.22)');
      bgGrad.addColorStop(1, 'rgba(6, 8, 12, 0.35)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const padX = 12;
      const dividerGap = 14;
      const meterW = Math.max(150, Math.min(186, width * 0.15));
      const scopeW = Math.max(200, Math.floor((width - meterW - padX * 2 - dividerGap * 2) * 0.38));
      const specW = Math.max(220, width - meterW - scopeW - padX * 2 - dividerGap * 2);

      const scopeX = padX;
      const specX = scopeX + scopeW + dividerGap;
      const meterX = specX + specW + dividerGap;
      const innerY = 14;
      const innerH = height - 22;

      // Draw panel beds & micro borders
      const drawPanelFrame = (x: number, w: number, label: string) => {
        ctx.fillStyle = 'rgba(6, 8, 14, 0.72)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, 6, w, height - 12, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = '600 8.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(label, x + 8, 16.5);
      };

      drawPanelFrame(scopeX, scopeW, 'SCOPE');
      drawPanelFrame(specX, specW, 'SPECTRUM 64-BAND');
      drawPanelFrame(meterX, meterW, 'STEREO OUT');

      // ============================
      // 1. Oscilloscope Waveform
      // ============================
      const wfMidY = innerY + innerH * 0.54;
      const wfAmp = innerH * 0.38;
      const wfLeft = scopeX + 8;
      const wfW = scopeW - 16;

      // Subtle oscilloscope grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wfLeft, wfMidY);
      ctx.lineTo(wfLeft + wfW, wfMidY);
      ctx.moveTo(wfLeft, wfMidY - wfAmp * 0.55);
      ctx.lineTo(wfLeft + wfW, wfMidY - wfAmp * 0.55);
      ctx.moveTo(wfLeft, wfMidY + wfAmp * 0.55);
      ctx.lineTo(wfLeft + wfW, wfMidY + wfAmp * 0.55);
      for (let g = 1; g < 4; g++) {
        const gx = wfLeft + (wfW / 4) * g;
        ctx.moveTo(gx, innerY + 6);
        ctx.lineTo(gx, height - 11);
      }
      ctx.stroke();

      // Detect signal energy
      let maxAbsWf = 0;
      const wfLen = wf.length;
      for (let i = 0; i < wfLen; i += 4) {
        const a = Math.abs(wf[i] ?? 0);
        if (a > maxAbsWf) maxAbsWf = a;
      }

      const scopeGrad = ctx.createLinearGradient(wfLeft, 0, wfLeft + wfW, 0);
      scopeGrad.addColorStop(0, '#38bdf8');
      scopeGrad.addColorStop(0.55, activeAccent);
      scopeGrad.addColorStop(1, '#a78bfa');

      // Find rising zero-crossing trigger for stable wave display
      let triggerIdx = 0;
      if (maxAbsWf > 0.005 && wfLen > 128) {
        const searchLimit = Math.floor(wfLen * 0.4);
        for (let i = 1; i < searchLimit; i++) {
          if ((wf[i - 1] ?? 0) <= 0 && (wf[i] ?? 0) > 0) {
            triggerIdx = i;
            break;
          }
        }
      }

      const displaySamples = Math.min(wfLen - triggerIdx, 512);
      ctx.beginPath();
      if (maxAbsWf > 0.003 && displaySamples > 16) {
        for (let i = 0; i < displaySamples; i++) {
          const sample = Math.max(-1, Math.min(1, (wf[triggerIdx + i] ?? 0) * 1.15));
          const x = wfLeft + (i / (displaySamples - 1)) * wfW;
          const y = wfMidY - sample * wfAmp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      } else {
        // Gentle idle hardware carrier pulse
        const idleAmp = playingRef.current ? 1.8 : 0.85;
        for (let i = 0; i <= 96; i++) {
          const t = i / 96;
          const x = wfLeft + t * wfW;
          const env = Math.sin(t * Math.PI);
          const y = wfMidY + Math.sin(t * Math.PI * 6 + phase) * idleAmp * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }

      // Outer glow pass
      ctx.save();
      ctx.strokeStyle = scopeGrad;
      ctx.globalAlpha = maxAbsWf > 0.003 ? 0.35 : 0.18;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();

      // Crisp foreground trace
      ctx.strokeStyle = scopeGrad;
      ctx.lineWidth = 1.65;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Right-corner RMS/status chip inside Scope
      ctx.fillStyle = maxAbsWf > 0.01 ? 'rgba(52, 211, 153, 0.85)' : 'rgba(100, 116, 139, 0.65)';
      ctx.font = '500 8px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(maxAbsWf > 0.01 ? 'LIVE' : 'IDLE', scopeX + scopeW - 8, 16.5);

      // ============================
      // 2. 64-Band FFT Spectrum
      // ============================
      const spLeft = specX + 8;
      const spW = specW - 16;
      const spTop = 21;
      const spBottom = height - 18;
      const spH = spBottom - spTop;
      const barGap = 2;
      const barW = Math.max(1.5, (spW - barGap * (BAND_COUNT - 1)) / BAND_COUNT);

      // Horizontal dB reference lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(spLeft, spTop);
      ctx.lineTo(spLeft + spW, spTop);
      ctx.moveTo(spLeft, spTop + spH * 0.5);
      ctx.lineTo(spLeft + spW, spTop + spH * 0.5);
      ctx.moveTo(spLeft, spBottom);
      ctx.lineTo(spLeft + spW, spBottom);
      ctx.stroke();

      const spGrad = ctx.createLinearGradient(0, spBottom, 0, spTop);
      spGrad.addColorStop(0, '#0ea5e9');
      spGrad.addColorStop(0.45, '#38bdf8');
      spGrad.addColorStop(0.75, '#a78bfa');
      spGrad.addColorStop(0.95, '#fbbf24');
      spGrad.addColorStop(1, '#fb7185');

      const spLen = sp.length || 256;
      for (let b = 0; b < BAND_COUNT; b++) {
        // Log-ish frequency mapping for musically balanced bands
        const t0 = b / BAND_COUNT;
        const t1 = (b + 1) / BAND_COUNT;
        const startBin = Math.floor(Math.pow(t0, 1.85) * (spLen * 0.85));
        const endBin = Math.max(startBin + 1, Math.floor(Math.pow(t1, 1.85) * (spLen * 0.85)));

        let sum = 0;
        let count = 0;
        for (let k = startBin; k < Math.min(endBin, spLen); k++) {
          sum += (sp[k] ?? 0) / 255;
          count++;
        }
        const raw = count > 0 ? sum / count : 0;
        // Slight idle shimmer baseline
        const floorVal = playingRef.current ? 0.025 + Math.sin(phase * 1.4 + b * 0.25) * 0.01 : 0.012;
        const target = Math.max(floorVal, raw);

        // Smooth rise fast, decay graceful
        const cur = smoothedBands[b] ?? 0;
        const next = target > cur ? cur + (target - cur) * 0.58 : cur + (target - cur) * 0.16;
        smoothedBands[b] = next;

        if (next >= (peaks[b] ?? 0)) {
          peaks[b] = next;
        } else {
          peaks[b] = Math.max(0.015, (peaks[b] ?? 0) - 0.008);
        }

        const x = spLeft + b * (barW + barGap);
        const h = Math.max(1.5, Math.min(1, next) * spH);
        const y = spBottom - h;

        ctx.fillStyle = spGrad;
        ctx.fillRect(x, y, barW, h);

        // Peak-hold cap dot
        const py = spBottom - Math.min(1, peaks[b] ?? 0) * spH;
        if ((peaks[b] ?? 0) > 0.04) {
          ctx.fillStyle = (peaks[b] ?? 0) > 0.82 ? '#fb7185' : 'rgba(226, 232, 240, 0.78)';
          ctx.fillRect(x, Math.max(spTop - 1, py - 1.5), barW, 1.5);
        }
      }

      // Frequency labels
      const freqTicks = [
        { label: '60Hz', t: 0.06 },
        { label: '250', t: 0.27 },
        { label: '1k', t: 0.52 },
        { label: '4k', t: 0.76 },
        { label: '16k', t: 0.96 },
      ];
      ctx.fillStyle = 'rgba(100, 116, 139, 0.75)';
      ctx.font = '500 7.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      for (const tick of freqTicks) {
        ctx.fillText(tick.label, spLeft + tick.t * spW, height - 8.5);
      }

      // ============================
      // 3. Stereo L/R Peak Meters
      // ============================
      const rawL = data.leftPeak;
      const rawR = data.rightPeak;
      smoothL = rawL > smoothL ? rawL : smoothL * 0.84 + rawL * 0.16;
      smoothR = rawR > smoothR ? rawR : smoothR * 0.84 + rawR * 0.16;

      if (rawL >= holdL) {
        holdL = rawL;
        holdTimerL = 45;
      } else if (holdTimerL > 0) {
        holdTimerL--;
      } else {
        holdL *= 0.94;
      }

      if (rawR >= holdR) {
        holdR = rawR;
        holdTimerR = 45;
      } else if (holdTimerR > 0) {
        holdTimerR--;
      } else {
        holdR *= 0.94;
      }

      const normL = linearToMeterNorm(smoothL);
      const normR = linearToMeterNorm(smoothR);
      const hNormL = linearToMeterNorm(holdL);
      const hNormR = linearToMeterNorm(holdR);

      const mLeft = meterX + 20;
      const mW = meterW - 30;
      const segCount = 24;
      const segGap = 1.5;
      const segW = (mW - segGap * (segCount - 1)) / segCount;

      const drawMeterRow = (y: number, label: string, valNorm: number, holdNorm: number) => {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.font = '600 8.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(label, meterX + 8, y + 7.5);

        const activeSegs = Math.round(valNorm * segCount);
        const holdSeg = Math.floor(holdNorm * (segCount - 1));

        for (let s = 0; s < segCount; s++) {
          const sx = mLeft + s * (segW + segGap);
          const frac = s / (segCount - 1);
          const lit = s < activeSegs || (holdNorm > 0.02 && s === holdSeg);
          let col = '#34d399';
          if (frac > 0.88) col = '#fb7185';
          else if (frac > 0.72) col = '#fbbf24';
          else if (frac > 0.45) col = '#38bdf8';

          ctx.fillStyle = lit ? col : 'rgba(51, 65, 85, 0.36)';
          ctx.beginPath();
          ctx.roundRect(sx, y, segW, 9, 1);
          ctx.fill();
        }
      };

      drawMeterRow(28, 'L', normL, hNormL);
      drawMeterRow(43, 'R', normR, hNormR);

      // Numeric peak dB readout
      const maxPeak = Math.max(holdL, holdR);
      ctx.fillStyle = maxPeak > 0.96 ? '#fb7185' : '#94a3b8';
      ctx.font = '500 8.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${linearToDbString(maxPeak)} dB`, meterX + meterW - 8, 16.5);

      // dB scale ticks
      ctx.fillStyle = 'rgba(100, 116, 139, 0.72)';
      ctx.font = '500 7.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('-∞', mLeft + 2, 66);
      for (const mark of DB_MARKS) {
        const mx = mLeft + mark.norm * mW;
        // Scale to -48..0 visually
        const dbVal = mark.label === '0' ? 0 : Number(mark.label);
        const posNorm = Math.max(0, Math.min(1, (dbVal + 48) / 48));
        const px = mLeft + posNorm * mW;
        void mx;
        ctx.fillText(mark.label, px, 66);
      }

      // Subtle LED clip pill at bottom-right
      const clipping = maxPeak >= 0.99;
      ctx.fillStyle = clipping ? 'rgba(251, 113, 133, 0.95)' : 'rgba(51, 65, 85, 0.55)';
      ctx.beginPath();
      ctx.arc(meterX + meterW - 30, 74.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = clipping ? '#fda4af' : 'rgba(100, 116, 139, 0.7)';
      ctx.font = '600 7px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('CLIP', meterX + meterW - 8, 77);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative h-[88px] w-full shrink-0 border-b border-slate-800/80 bg-[#090c13] overflow-hidden"
    >
      <canvas ref={canvasRef} className="block h-[88px] w-full" />
    </div>
  );
};
