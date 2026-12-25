# PulseWeave Architecture Guide

This document describes the DSP mathematics, scheduling architecture, binary export formats, and engineering boundaries behind PulseWeave.

## 1. Layered System Topology

PulseWeave enforces a strict dependency boundary so the exact same synthesis engine runs inside modern web browsers, automated Vitest suites, and the standalone zero-dependency Node.js CLI:

```
┌────────────────────────────────────────────────────────────────┐
│                  Presentation & Interaction                    │
│   src/components/ (React 19 + Canvas + Lucide)   src/store/    │
└───────────────────────────────┬────────────────────────────────┘
                                │ state & actions
┌───────────────────────────────▼────────────────────────────────┐
│                     Real-Time Audio Bridge                     │
│  src/audio/ (Web Audio AudioContext, lookahead scheduler, FFT) │
└───────────────────────────────┬────────────────────────────────┘
                                │ imports pure TS
┌───────────────────────────────▼────────────────────────────────┐
│              Pure TypeScript Core (Zero Runtime Deps)          │
│  src/core/types.ts          src/core/validator.ts              │
│  src/core/presets.ts        src/core/serialization.ts          │
│  src/core/dsp/*             src/core/export/*                  │
└───────────────────────────────▲────────────────────────────────┘
                                │ relative CJS imports
┌───────────────────────────────┴────────────────────────────────┐
│                Standalone Headless CLI (Node.js)               │
│  cli/index.ts  (only node:fs, node:path, node:process)         │
└────────────────────────────────────────────────────────────────┘
```

### Design Invariants

- **`src/core/` has zero DOM, React, or Web Audio dependencies.** Every DSP processor operates strictly on primitive numbers and typed arrays (`Float32Array`, `Uint8Array`).
- **Single source of truth for schema types.** `src/core/types.ts` defines `SongProject`, `SynthPatch`, `DrumTrack`, `FxRackConfig`, `RenderResult`, and `ValidationDiagnostic`.
- **Deterministic offline rendering.** Given identical project data, bar count, and sample rate, the offline renderer generates reproducible stereo PCM buffers across machines and Node versions.
- **Zero-dependency CLI compilation.** `tsconfig.cli.json` compiles `cli/` and `src/core/` to CommonJS in `dist-cli/` using only Node.js built-ins.

---

## 2. PolyBLEP Anti-Aliased Oscillators

Naive geometric waveforms (`saw`, `square`) contain infinite harmonic series. When rendered directly at discrete sample rate $f_s$, harmonics above the Nyquist frequency $f_s / 2$ fold back into the audible band as metallic aliasing artifacts.

PulseWeave mitigates aliasing using **Polynomial Band-Limited Step (PolyBLEP)** correction. Instead of precomputing large wavetables or oversampling every oscillator, PolyBLEP subtracts a localized quadratic residual around each phase discontinuity.

Given normalized phase $t \in [0, 1)$ and normalized phase increment $dt = f / f_s$:

```math
\text{polyBLEP}(t, dt) =
\begin{cases}
u + u - u^2 - 1, & t < dt \quad \text{where } u = \dfrac{t}{dt} \\
v^2 + v + v + 1, & t > 1 - dt \quad \text{where } v = \dfrac{t - 1}{dt} \\
0, & \text{otherwise}
\end{cases}
```

### Waveform Synthesis

| Waveform | Formulation | Notes |
| --- | --- | --- |
| `sine` | $\sin(2\pi p)$ | Naturally band-limited; also used for the `-1` octave sub-oscillator |
| `saw` | $(2p - 1) - \text{polyBLEP}(p, dt)$ | Single discontinuity at wrap point $p = 0$ |
| `square` | $\text{sgn}(pw - p) + \text{polyBLEP}(p, dt) - \text{polyBLEP}(p - pw, dt)$ | Pulse width clamped to $[0.05, 0.95]$ with correction on both edges |
| `triangle` | $4p - 1$ for $p < 0.5$, else $3 - 4p$ | Smooth piece-wise linear odd-harmonic roll-off ($1/n^2$) |
| `supersaw` | Weighted sum of 5 detuned PolyBLEP saw voices | Ratios `[0.986, 0.993, 1.0, 1.007, 1.014]`, phase offsets `[0.0, 0.19, 0.43, 0.67, 0.89]`, gains `[0.16, 0.21, 0.26, 0.21, 0.16]` |

Noise layers and drum synthesis use a deterministic **Mulberry32 PRNG** (`createRng(seed)`), ensuring bit-for-bit reproducible offline renders across runs and platforms.

Each synthesizer voice combines:

1. **Oscillator 1** (primary pitch + optional FM phase modulation from Oscillator 2 scaled by `fmIndex`).
2. **Oscillator 2** (coarse offset `osc2Semitones` in `[-24, 24]`, fine detune `osc2DetuneCents` in `[-100, 100]`).
3. **Sub-oscillator** (sine wave one octave below Oscillator 1, mixed by `subLevel`).
4. **White noise layer** (deterministic PRNG or uniform bipolar noise mixed by `noiseLevel` for breath, grit, and transients).
5. **Crossfade mix** between Oscillator 1 and Oscillator 2 controlled by `oscMix`.

---

## 3. Audio EQ Cookbook Biquad Filter & Numerical Stability

Each synth voice routes its oscillator sum through a second-order IIR biquad filter derived from Robert Bristow-Johnson's *Audio EQ Cookbook*.

### Transfer Function & Difference Equation

In **Direct Form II Transposed** (normalized by $a_0$):

```math
y[n] = b_0 x[n] + z_1[n-1]
```
```math
z_1[n] = b_1 x[n] - a_1 y[n] + z_2[n-1], \qquad z_2[n] = b_2 x[n] - a_2 y[n]
```

With angular frequency $\omega_0 = \frac{2\pi f_c}{f_s}$ and bandwidth helper $\alpha = \frac{\sin(\omega_0)}{2Q}$:

- **Low-pass:** $b_0 = \frac{1 - \cos\omega_0}{2}$, $b_1 = 1 - \cos\omega_0$, $b_2 = b_0$
- **High-pass:** $b_0 = \frac{1 + \cos\omega_0}{2}$, $b_1 = -(1 + \cos\omega_0)$, $b_2 = b_0$
- **Band-pass (constant 0 dB peak gain):** $b_0 = \alpha$, $b_1 = 0$, $b_2 = -\alpha$
- **Notch:** $b_0 = 1$, $b_1 = -2\cos\omega_0$, $b_2 = 1$
- **Shared denominator:** $a_0 = 1 + \alpha$, $a_1 = -2\cos\omega_0$, $a_2 = 1 - \alpha$

### Stability Safeguards

Recursive filters can diverge if coefficients approach Nyquist or DC, or if `NaN` values enter the delay state:

1. **Frequency clamping:** Cutoff $f_c$ is clamped strictly inside $[20\text{ Hz}, 0.45 f_s]$ before computing $\omega_0$, keeping poles comfortably inside the unit circle.
2. **Resonance clamping:** $Q$ is bounded to $[0.5, 18]$ (with patch defaults in `[0.5, 14]`) so $\alpha$ remains strictly positive and self-oscillation cannot blow up floating-point amplitude.
3. **Coefficient normalization & denormal flushing:** Denominator $a_0$ is guarded against zero; non-finite outputs reset delay states `z1`/`z2` to `0`, and magnitudes below `1e-18` flush to `0` to keep long reverb/filter tails fast.
4. **Modulation headroom:** Filter envelope offset (`filterEnvAmount` in `[-4000, 8000]` Hz) and LFO cutoff modulation are summed and re-clamped on every update interval before coefficient recalculation.

---

## 4. Sample-Accurate ADSR Envelopes, LFO & Portamento

Every synth voice runs two independent four-stage ADSR state machines (`ampEnv` and `filterEnv`) evaluated per sample at the exact render sample rate:

```
Level
 1.0 |      /\
     |     /  \
     |    /    \___________  Sustain (S)
     |   /                 \
 0.0 +--+---+----+--------+--+--> time
        A   D    Gate Hold   R
```

- **Attack (`0.001..2.0` s):** Linearly ramps monotonically from the current `startLevel` (preventing clicks on rapid retriggering) up to `1.0`.
- **Decay (`0.01..2.0` s):** Transitions from `1.0` toward `sustain` (`0..1`) via a normalized exponential curve (`DECAY_CURVE_RATE = 5.5`).
- **Sustain (`0..1`):** Holds steady while the note gate remains active.
- **Release (`0.01..3.0` s):** Exponentially falls from the current `startLevel` back to `0.0` using the same normalized curve once gate-off occurs.

### Modulation Matrix & Glide

- **LFO (`0.1..20` Hz):** Supports `sine`, `triangle`, `saw`, and `square` waveforms routed to `none`, `cutoff` (filter sweep), `pitch` (vibrato), or `amp` (tremolo) scaled by `lfoDepth`.
- **Portamento (`glide` in `0..0.3` s):** Smoothly slews oscillator frequency between consecutive pitches using a one-pole exponential glide coefficient computed from `sampleRate` and `glide`.
- **Velocity Scaling:** Note velocity (`0.05..1.0`) scales voice output linearly (or musically curved) so accented steps breathe naturally alongside ghost notes.

---

## 5. Mathematical Analog Drum Synthesis

Rather than shipping heavy binary sample packs, PulseWeave synthesizes every percussion voice mathematically with per-track `tuning` (`0.5..2.0`) and `decay` (`0.3..2.5`) multipliers:

| Voice | Core Synthesis Model |
| --- | --- |
| `kick` | Two-stage exponential pitch sweep (`185 Hz -> 46 Hz` scaled by `tuning`) + sub-sine layer + bandpass-filtered noise beater click (`2800 Hz`, seed `0x1a2b3c4d`), soft-clipped with `tanh`. |
| `snare` | Dual resonant body sine oscillators (`178 Hz` & `324 Hz` with pitch drop) blended with bandpass (`1850 Hz`) and high-pass (`4200 Hz`) wire noise (seed `0x5e6f7a8b`), shaped by fast decay envelopes and `tanh` drive. |
| `hihat` | Six metallic inharmonic square oscillators (`[205.3, 304.4, 369.6, 522.7, 540.0, 800.0]` Hz) mixed with white noise (seed `0x9c0d1e2f`), filtered through series bandpass (`9600 Hz`) and high-pass (`6600 Hz`) stages. |
| `clap` | Bandpass (`1200 Hz`) and high-pass (`2400 Hz`) noise (seed `0x33445566`) shaped by four staggered exponential micro-bursts at `[0, 11, 21, 32]` ms followed by a diffuse tail. |

Every drum hit applies a `2.5 ms` end fade to prevent truncation clicks. Because all PRNG seeds are fixed, offline percussion renders are bit-for-bit reproducible.

---

## 6. Master FX Rack

All synth and drum channels sum through equal-power stereo panning ($\text{pan} \in [-1, +1]$) onto the stereo mix bus and auxiliary effect sends:

```
Synth Tracks ──┬── (dry, gain + pan) ──► Stereo Chorus ──────┐
               ├── (delaySend)  ───────► Ping-Pong Delay ────┼──► Soft-Clip Drive ──► Master Gain ──► Fade ──► Brickwall Limiter ──► Output
               └── (reverbSend) ───────► Schroeder Reverb ───┤
Drum Tracks  ──┬── (dry, gain + pan) ────────────────────────┤
               └── (reverbSend) ─────────────────────────────┘ (into Schroeder Reverb)
```

### Ping-Pong Delay

- Tempo-synced delay time computed from project BPM and `delayTimeSteps` (1 to 8 sixteenth notes):
  ```math
  T_{\text{delay}} = \text{delayTimeSteps} \times \frac{60}{\text{BPM} \times 4}
  ```
- Left and right delay lines cross-feed each other through one-pole low-pass damping filters (default `3600 Hz`) scaled by `delayFeedback` (clamped to `[0, 0.85]`) to prevent runaway oscillation and keep repeats warm. Buffer capacity supports up to `2.5 s`.

### Schroeder Algorithmic Reverb

- Built in Freeverb-style stereo topology: **4 parallel damped comb filters** (base tunings `[1116, 1277, 1422, 1617]` samples at `44.1 kHz`, scaled proportionally for other sample rates, with a `23`-sample stereo offset on the right channel) feeding **2 series all-pass diffusers** (`[556, 441]` samples, feedback `0.5`).
- `reverbSize` (`0.2..1.0`) maps feedback into `[0.66, 0.90]`; `reverbDamping` (`0..0.95`) drives a one-pole low-pass filter inside each comb loop (with `< 1e-18` denormal flushing).

### Stereo Chorus

- Modulates stereo delay lines around a `17 ms` base delay with `±5.5 ms * chorusDepth` linear-interpolated excursion using quadrature (`sin` / `cos`) LFOs at `chorusRate` (`0.1..5.0` Hz).

### Soft-Clip Saturation Drive

- Applies normalized hyperbolic tangent waveshaping: `tanh(x * drive) / tanh(drive)` where `drive = 1 + 5.2 * driveAmount` (`driveAmount` in `[0, 1]`), introducing warm odd-order harmonics while preserving unit peak headroom.

### Brickwall Limiter & Master Output

- Linked stereo peak envelope follower (`0.8 ms` attack, `75 ms` release) attenuates stereo pairs whenever the peak exceeds `threshold = 0.93`, followed by hard ceiling clamping inside `[-0.99, 0.99]` and finite-sample sanitization.
- **Offline routing order:** `StereoChorus` inserts on the summed stereo **synth bus** before dry drums are added; tempo-synced `StereoPingPongDelay` and `SchroederReverb` receive auxiliary send buses (`delaySend`, `reverbSend` from synths, plus calibrated reverb sends on drums: kick `0.02`, snare `0.16`, hihat `0.07`, clap `0.22`); optional `softClipDrive`, `masterVolume` scaling, a `120 ms` tail fade-out, and linked `StereoLimiter` finish the master stage.
- **Voice allocation & control rate:** Up to `16` concurrent polyphonic voices per synth track (`MAX_VOICES_PER_TRACK = 16`), stealing released or oldest voices first. Filter coefficients refresh every `8` samples (`CONTROL_INTERVAL = 8`) to balance smooth sweeps with CPU efficiency.

---

## 7. Real-Time Web Audio Lookahead Scheduler

Browser main-thread timers (`setTimeout` / `setInterval`) experience jitter under UI layout and garbage collection pauses. PulseWeave avoids audible timing drift using the standard **lookahead scheduling pattern**:

1. A lightweight JS timer wakes every `25 ms` (`SCHEDULER_INTERVAL_MS`) solely to inspect `audioContext.currentTime`.
2. Any 16th-note step whose scheduled audio timestamp falls within `[currentTime, currentTime + 100 ms]` (`SCHEDULE_AHEAD_SEC = 0.1`) is immediately queued onto Web Audio's sample-accurate hardware audio clock (with `MAX_ACTIVE_VOICES = 48`).
3. **Swing calculation:** Odd 16th-note steps (steps `1, 3, 5, ...` zero-indexed) are delayed proportionally by `swing` (`0..0.5`) using a musical triplet factor (`0.66`):
   ```math
   \Delta t_{\text{swing}} = \text{stepDuration} \times (\text{swing} \times 0.66)
   ```
4. **Live visualization:** An `AnalyserNode` (`fftSize = 256`) supplies `256`-sample time-domain waveform floats and `64`-bin spectrum data for the oscilloscope and spectrum analyzer without blocking the synthesis thread. Optional **Web MIDI** input hooks allow hardware MIDI controllers to audition live voices.

---

## 8. Offline Stereo Renderer & Metering

The headless renderer (`src/core/dsp/offlineRenderer.ts`) drives the exact same song data outside Web Audio to produce `RenderResult`:

- Allocates `left` and `right` `Float32Array` buffers covering the requested bar count plus an FX tail (`0.9 s` when reverb or delay is enabled, otherwise `0.25 s`, with a `120 ms` fade-out so decays finish cleanly).
- Runs note events, drum triggers, voice synthesis, send buses, and master FX synchronously at `44100` Hz or `48000` Hz.
- Computes post-render diagnostics directly over the stereo buffer:
  - **Peak linear & dBFS:** $\text{peakDb} = 20 \log_{10}(\max(\text{peakLinear}, \epsilon))$
  - **RMS dBFS:** $\text{rmsDb} = 20 \log_{10}\left(\sqrt{\frac{1}{2N}\sum_{n=0}^{N-1}(L[n]^2 + R[n]^2)}\right)$

---

## 9. RIFF/WAVE Encoding & TPDF Dithering

`src/core/export/wavEncoder.ts` serializes stereo `Float32Array` buffers into standard little-endian uncompressed PCM RIFF/WAVE files (`Uint8Array`).

### Chunk Layout

| Offset | Size | Field | Value |
| --- | --- | --- | --- |
| `0` | 4 | ChunkID | `"RIFF"` |
| `4` | 4 | ChunkSize | `36 + dataBytes` |
| `8` | 4 | Format | `"WAVE"` |
| `12` | 4 | Subchunk1ID | `"fmt "` |
| `16` | 4 | Subchunk1Size | `16` (PCM) |
| `20` | 2 | AudioFormat | `1` (uncompressed integer PCM) |
| `22` | 2 | NumChannels | `2` (stereo interleaved L/R) |
| `24` | 4 | SampleRate | `44100` or `48000` |
| `28` | 4 | ByteRate | `sampleRate * 2 * (bitDepth / 8)` |
| `32` | 2 | BlockAlign | `2 * (bitDepth / 8)` |
| `34` | 2 | BitsPerSample | `16` or `24` |
| `36` | 4 | Subchunk2ID | `"data"` |
| `40` | 4 | Subchunk2Size | `frames * BlockAlign` |
| `44` | `N` | PCM Data | Little-endian interleaved signed 16-bit or 24-bit samples |

### TPDF Dithering

Truncating continuous 32-bit floating-point audio directly to 16-bit or 24-bit integers introduces signal-correlated quantization distortion on quiet reverb tails. PulseWeave adds **Triangular Probability Density Function (TPDF)** dither before rounding:

- Uses the deterministic Mulberry32 PRNG (`seed = 0x50574156`, ASCII `"PWAV"`) to generate two uniform values `r1, r2` per sample.
- Adds `(r1 - r2) / scale` (`1 LSB`) to each normalized sample prior to clamping and rounding to signed integer range (`[-32768, 32767]` for 16-bit, `[-8388607, 8388607]` for 24-bit).
- Converts correlated harmonic distortion into a benign, spectrally flat low-level noise floor.

---

## 10. SMF Type-1 MIDI Export & VLQ Serialization

`src/core/export/midiExporter.ts` exports a multi-track **Standard MIDI File (SMF) Type-1** byte stream importable by Ableton Live, Logic Pro, FL Studio, Reaper, and Bitwig.

### File Structure

- **`MThd` header chunk** (14 bytes total): format `1` (simultaneous multi-track), track count `N`, and resolution `480 PPQ` (`120` ticks per 1/16 step).
- **Conductor track (Track 0):** Contains the project name meta event (`FF 03`), 4/4 time signature (`FF 58 04 04 02 18 08`), and tempo meta event (`FF 51 03 tt tt tt`) encoding microseconds per quarter note:
  ```math
  \mu\text{s/beat} = \text{round}\left(\frac{60{,}000{,}000}{\text{BPM}}\right)
  ```
- **Synth tracks:** One dedicated `MTrk` chunk per synthesizer track on melodic MIDI channels (`0–8`, `10–15`, skipping channel 10), including initial CC 7 (volume) and CC 10 (pan) events plus swung note start/end ticks and velocities scaled into `[1, 127]`.
- **Drum track:** Mapped to General MIDI percussion channel 10 (index `9`, status `0x99` / `0x89`) with key numbers `kick = 36`, `snare = 38`, `hihat = 42`, and `clap = 39`.
- **End-of-track marker:** Every `MTrk` terminates cleanly with meta event `FF 2F 00`.

### Variable-Length Quantity (VLQ) Encoding

MIDI delta times encode arbitrary non-negative tick offsets using 7 bits per byte, with the most significant bit (`0x80`) set on every continuation byte and cleared on the final byte:

- Values `0x00..0x7F` take 1 byte.
- Values `0x80..0x3FFF` take 2 bytes.
- Up to 4 bytes cover delta intervals up to `0x0FFFFFFF`.

Events within each track are sorted chronologically by tick position (with note-off events ordered consistently before simultaneous note-on retriggers on the same pitch) prior to computing delta offsets.

---

## 11. Validation, Serialization & Security Boundaries

- **Strict schema validation (`src/core/validator.ts`):** Checks project version (`1`), numeric bounds (BPM, swing, `totalSteps`, root note, ADSR timings, filter cutoff/Q, mixer gains, FX parameters), track structures, drum voice IDs, and note ranges, returning structured `{ severity: 'error' | 'warning', message, path? }` diagnostics.
- **Safe JSON serialization (`src/core/serialization.ts`):** Reads and writes `.pulseweave.json` cleanly without executing dynamic code, rejecting malformed JSON or invalid project structures with clear errors.
- **Headless CLI isolation (`cli/index.ts`):** Restricts imports strictly to Node built-ins (`node:fs`, `node:path`, `node:process`) and `../src/core/*`, returns deterministic exit codes (`0` ok, `1` validation/runtime error, `2` invalid CLI arguments), and supports machine-readable `--json` output across all operational commands.
