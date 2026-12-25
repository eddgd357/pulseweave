import React, { useCallback, useRef, useState } from 'react';

export interface RotaryKnobProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  label: string;
  unit?: string;
  color?: string;
  size?: number;
  bipolar?: boolean;
  disabled?: boolean;
  format?: (val: number) => string;
  onChange: (val: number) => void;
}

const START_ANGLE = -135;
const END_ANGLE = 135;
const TOTAL_SWEEP = END_ANGLE - START_ANGLE;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function quantize(v: number, step: number): number {
  if (step <= 0) return v;
  const decimals = Math.max(0, (step.toString().split('.')[1] ?? '').length);
  const rounded = Math.round(v / step) * step;
  return Number(rounded.toFixed(Math.min(decimals + 1, 6)));
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const a1 = Math.min(startAngle, endAngle);
  const a2 = Math.max(startAngle, endAngle);
  if (Math.abs(a2 - a1) < 0.01) return '';
  const start = polarToCartesian(cx, cy, r, a1);
  const end = polarToCartesian(cx, cy, r, a2);
  const largeArc = a2 - a1 > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  value,
  min,
  max,
  step = 0.01,
  defaultValue,
  label,
  unit = '',
  color = '#38bdf8',
  size = 44,
  bipolar = false,
  disabled = false,
  format,
  onChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const dragStartYRef = useRef(0);
  const dragStartValRef = useRef(value);
  const lastClickRef = useRef(0);

  const safeVal = clamp(Number.isFinite(value) ? value : min, min, max);
  const norm = max > min ? (safeVal - min) / (max - min) : 0;
  const angle = START_ANGLE + norm * TOTAL_SWEEP;

  const zeroNorm = bipolar ? clamp((0 - min) / (max - min), 0, 1) : 0;
  const zeroAngle = START_ANGLE + zeroNorm * TOTAL_SWEEP;

  const center = size / 2;
  const trackRadius = size * 0.41;
  const capRadius = size * 0.305;
  const strokeWidth = Math.max(2.5, size * 0.068);

  const bgArc = describeArc(center, center, trackRadius, START_ANGLE, END_ANGLE);
  const activeArc = bipolar
    ? describeArc(center, center, trackRadius, zeroAngle, angle)
    : describeArc(center, center, trackRadius, START_ANGLE, angle);

  const pointerInner = polarToCartesian(center, center, capRadius * 0.25, angle);
  const pointerOuter = polarToCartesian(center, center, capRadius * 0.84, angle);

  const emitValue = useCallback(
    (raw: number) => {
      const clamped = clamp(quantize(raw, step), min, max);
      if (clamped !== safeVal) {
        onChange(clamped);
      }
    },
    [min, max, step, safeVal, onChange],
  );

  const handleReset = useCallback(() => {
    if (disabled) return;
    const resetTo = defaultValue !== undefined ? defaultValue : bipolar ? 0 : (min + max) / 2;
    onChange(clamp(quantize(resetTo, step), min, max));
  }, [disabled, defaultValue, bipolar, min, max, step, onChange]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || e.button !== 0) return;
      const now = performance.now();
      if (now - lastClickRef.current < 280) {
        lastClickRef.current = 0;
        handleReset();
        return;
      }
      lastClickRef.current = now;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
      dragStartYRef.current = e.clientY;
      dragStartValRef.current = safeVal;
    },
    [disabled, safeVal, handleReset],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging || disabled) return;
      const deltaY = dragStartYRef.current - e.clientY;
      const sensitivity = e.shiftKey ? 0.0014 : 0.0055;
      const range = max - min;
      const next = dragStartValRef.current + deltaY * range * sensitivity;
      emitValue(next);
    },
    [dragging, disabled, max, min, emitValue],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const factor = e.shiftKey ? 1 : 4;
      const delta = Math.max(step, (max - min) / 100) * factor * dir;
      emitValue(safeVal + delta);
    },
    [disabled, step, max, min, safeVal, emitValue],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const mult = e.shiftKey ? 1 : 5;
      const inc = Math.max(step, (max - min) / 100) * mult;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        emitValue(safeVal + inc);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        emitValue(safeVal - inc);
      } else if (e.key === 'Home') {
        e.preventDefault();
        emitValue(min);
      } else if (e.key === 'End') {
        e.preventDefault();
        emitValue(max);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleReset();
      }
    },
    [disabled, step, max, min, safeVal, emitValue, handleReset],
  );

  const displayText = format
    ? format(safeVal)
    : `${Math.abs(step) >= 1 ? Math.round(safeVal) : safeVal.toFixed(step < 0.05 ? 2 : 1)}${unit}`;

  const gradId = `knob-cap-${size}-${color.replace('#', '')}`;

  return (
    <div
      className={`group flex flex-col items-center gap-0.5 select-none ${
        disabled ? 'opacity-40 pointer-events-none' : ''
      }`}
      style={{ minWidth: Math.max(size + 8, 48) }}
    >
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={safeVal}
        aria-valuetext={displayText}
        title={`${label}: ${displayText} (Drag vertically, Shift fine-tune, Double-click reset)`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className={`relative rounded-full outline-none transition-transform focus-visible:ring-1 focus-visible:ring-sky-400/70 ${
          dragging ? 'cursor-ns-resize scale-[1.03]' : 'cursor-ns-resize hover:scale-[1.02]'
        }`}
        style={{ width: size, height: size, touchAction: 'none' }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
          <defs>
            <radialGradient id={gradId} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#2a3449" />
              <stop offset="55%" stopColor="#171d2a" />
              <stop offset="100%" stopColor="#0b0f17" />
            </radialGradient>
          </defs>

          {/* Outer recessed halo */}
          <circle
            cx={center}
            cy={center}
            r={trackRadius + strokeWidth * 0.55}
            fill="rgba(5, 7, 12, 0.72)"
            stroke="rgba(148, 163, 184, 0.1)"
            strokeWidth={0.75}
          />

          {/* Track background arc */}
          <path
            d={bgArc}
            fill="none"
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Active glowing arc */}
          {activeArc && (
            <>
              <path
                d={activeArc}
                fill="none"
                stroke={color}
                strokeOpacity={dragging ? 0.5 : 0.25}
                strokeWidth={strokeWidth + 3.2}
                strokeLinecap="round"
              />
              <path
                d={activeArc}
                fill="none"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
            </>
          )}

          {/* Tactile anodized inner knob cap */}
          <circle
            cx={center}
            cy={center}
            r={capRadius}
            fill={`url(#${gradId})`}
            stroke={dragging ? color : 'rgba(148, 163, 184, 0.22)'}
            strokeOpacity={dragging ? 0.75 : 1}
            strokeWidth={1}
          />

          {/* Machined top bevel highlight */}
          <circle
            cx={center}
            cy={center}
            r={capRadius - 1.5}
            fill="none"
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth={0.75}
          />

          {/* Indicator notch */}
          <line
            x1={pointerInner.x}
            y1={pointerInner.y}
            x2={pointerOuter.x}
            y2={pointerOuter.y}
            stroke={color}
            strokeWidth={Math.max(1.8, size * 0.045)}
            strokeLinecap="round"
          />
          <circle cx={pointerOuter.x} cy={pointerOuter.y} r={Math.max(1.1, size * 0.026)} fill="#f8fafc" />
        </svg>
      </div>

      <span className="text-[9.5px] font-medium uppercase tracking-[0.06em] text-slate-400 leading-tight truncate max-w-[68px]">
        {label}
      </span>
      <span
        className={`font-mono text-[10px] leading-tight tabular-nums transition-colors ${
          dragging ? 'text-slate-100' : 'text-slate-300/85'
        }`}
      >
        {displayText}
      </span>
    </div>
  );
};
