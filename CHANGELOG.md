# Changelog

All notable changes to PulseWeave are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-25

### Added

- **Multi-Section Song Arrangement Timeline**
  - Full song structure editor (`Intro`, `Verse`, `Chorus / Drop`, `Bridge`, `Outro`, plus custom sections) supporting `1..4` pattern loop repeats per section, per-section synth/drum stem gating, and dynamic `filterScale` (`0.4..1.3`) brightness shaping.
  - Real-time **Song Arrangement Mode** playback with automatic section progression alongside classic pattern loop playback.
  - Full-arrangement offline stereo WAV (`renderProjectToStereoPcm(project, { useArrangement: true })`) and SMF Type-1 MIDI (`exportProjectToMidi(project, { useArrangement: true })`) exports in both the browser Export Studio and headless CLI, preserving continuous reverb/delay tails across section boundaries.
- **Real-Time 3D WebGL2 Audio-Reactive Concert Stage**
  - Dedicated **3D Stage** performance workspace powered by pure WebGL2 shaders reacting in real time to live `AnalyserNode` bass, mid, treble, waveform, and stereo peak metrics.
  - Three selectable visual themes: **Cyber Grid** (`cyberGrid`), **Aurora Tunnel** (`auroraTunnel`), and **Prism Pulse** (`prismPulse`).
- **Interactive 8-Pad Diatonic Chord Pad & Algorithmic Arpeggiator**
  - Scale-locked 8-pad diatonic chord controller (`ChordPadPanel`) with live polyphonic auditioning and one-click chord stamping onto the Piano Roll.
  - Per-track algorithmic arpeggiator (`ArpConfig`) featuring `Up`, `Down`, `UpDown`, and `Random` patterns, `1/16`, `1/8`, and `1/4` rates, `1..3` octave spans, and adjustable gate lengths synchronized across real-time playback and offline WAV/MIDI rendering.
- **12 Built-In Studio Songs (6 New v2.0 Flagship Presets)**
  - Doubled the built-in song library from 6 to **12** complete multi-track studio productions by adding `neon-vaporwave`, `deep-house-groove`, `cinematic-orchestral`, `liquid-dnb`, `retro-funk-boogie`, and `winter-music-box`, complete with curated arrangements.
- **Headless CLI v2.0.0 (`cli/index.ts`)**
  - Bumped CLI version banner to `2.0.0` and added `--version` / `-v`.
  - Added `--arrange` flag to both `render-wav` and `export-midi` to bounce full multi-section song arrangements headlessly.
  - Extended `inspect` and `presets` (text and `--json`) to report arrangement section counts, total arranged bars, per-section timelines, and active track arpeggiators.

### Changed

- Extended `SongProject` schema to `version: 1 | 2` with full backward compatibility for existing v1.0 `.pulseweave.json` projects and `#pw=` share links, plus validation for `arrangement` and `arp` fields.
- Expanded Studio navigation and documentation (`README.md`, `docs/ARCHITECTURE.md`) for **PulseWeave v2.0.0 Flagship Edition**, including Arrange and 3D Stage workspace previews.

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
