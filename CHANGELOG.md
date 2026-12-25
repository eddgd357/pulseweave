# Changelog

All notable changes to PulseWeave are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-25

### Added

- **Pure TypeScript DSP Engine (`src/core/dsp/`)**
  - Dual-oscillator synthesizer with PolyBLEP anti-aliased `saw`, `square` (variable pulse width), `supersaw`, `triangle`, and `sine` waveforms, plus FM modulation, sub-oscillator, and noise layer.
  - Audio EQ Cookbook Biquad filter (`lowpass`, `highpass`, `bandpass`, `notch`) with stability clamping and dedicated filter ADSR envelope.
  - Sample-accurate amplitude and filter ADSR envelopes, multi-waveform LFO modulation (`cutoff`, `pitch`, `amp`), and portamento glide.
  - Mathematical analog drum synthesizer for `kick`, `snare`, `hihat`, and `clap` voices with per-track tuning and decay controls.
  - Master FX rack featuring tempo-synced ping-pong delay, Schroeder algorithmic reverb, stereo chorus, soft-clip saturation drive, and brickwall output limiter.
  - Deterministic offline stereo renderer producing PCM buffers with peak and RMS dB metering.
- **Browser DAW Studio**
  - Real-time Web Audio playback with lookahead scheduling, live parameter tweaking, and swing groove.
  - Interactive piano roll, 4-channel drum step sequencer, modular synth editor, mixer console, FX rack, oscilloscope/spectrum visualizer, and 6 built-in studio songs.
  - Local-first project persistence, JSON import/export, schema validation, and undo/redo history.
- **Export Pipelines**
  - Pure TypeScript RIFF/WAVE encoder supporting 16-bit and 24-bit PCM with TPDF dithering at 44.1 kHz or 48 kHz.
  - Standard MIDI File (SMF) Type-1 exporter with variable-length quantity (VLQ) delta-time encoding, tempo meta events, and multi-track note/drum mapping.
- **Standalone Zero-Dependency Node CLI (`cli/index.ts`)**
  - `help`, `presets`, `validate`, `inspect`, `render-wav`, and `export-midi` commands with human-readable and `--json` output modes.
  - Built cleanly to CommonJS via `tsconfig.cli.json` using only Node built-in modules.
- **Repository & CI/CD**
  - Automated GitHub Actions CI matrix across Node.js 22 and 24 with `typecheck`, `build:cli`, `test` (93 Vitest tests across 6 suites), and `build`.
  - GitHub Pages deployment workflow for static browser studio hosting.
  - Architecture guide, contributing guide, code of conduct, security policy, and issue/PR templates.
