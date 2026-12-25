<div align="center">

<img src="docs/assets/hero-banner.png" alt="PulseWeave — Modular Synthesizer, Step-Sequencer Piano Roll DAW & Headless DSP Studio" width="100%" />

# PulseWeave

**A local-first modular synthesizer, step-sequencer piano roll DAW, and headless WAV/MIDI DSP studio written in pure TypeScript.**  
Compose in the browser with a zero-jitter Web Audio engine, then validate, inspect, and render bit-for-bit reproducible audio or multi-track MIDI from a zero-dependency Node.js CLI.

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/<owner>/pulseweave/ci.yml?branch=main&label=CI)](https://github.com/<owner>/pulseweave/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Zero-Dep DSP & CLI](https://img.shields.io/badge/DSP%20%26%20CLI-0%20runtime%20deps-0ea5e9.svg)](#headless-cli)

</div>

---

## Live Studio Previews

<table>
  <tr>
    <td colspan="2">
      <img src="docs/assets/studio-sequencer.png" alt="PulseWeave Piano Roll and Drum Step Sequencer" width="100%" />
      <p align="center"><sub><strong>Sequencer Workspace</strong> — Multi-track piano roll, scale snapping, swing groove, and 4-channel analog drum sequencer with live velocity accents.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/studio-synth.png" alt="PulseWeave Modular Synth Rack" width="100%" />
      <p align="center"><sub><strong>Modular Synth Rack</strong> — Dual PolyBLEP oscillators, FM modulation, sub/noise layers, biquad filter, ADSR envelopes, LFO matrix, and playable keyboard.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/assets/studio-mixer.png" alt="PulseWeave Mixer Console and Master FX Rack" width="100%" />
      <p align="center"><sub><strong>Mixer &amp; FX Rack</strong> — Per-track gain, stereo pan, mute/solo, delay/reverb sends, quadrature chorus, soft-clip drive, and linked brickwall limiter.</sub></p>
    </td>
  </tr>
</table>

---

## Key Features

- **Pure TypeScript DSP Engine (`src/core/`)** — Zero DOM, React, or Web Audio dependencies. Runs identically in browsers, Vitest suites, and Node.js.
- **Anti-Aliased Dual-Oscillator Synth** — PolyBLEP `saw`, variable pulse-width `square`, 5-voice `supersaw`, `triangle`, and `sine` waveforms, plus oscillator FM phase modulation, `-1` octave sub-oscillator, and deterministic white noise.
- **Stable Analog-Style Filtering & Modulation** — Direct Form II Transposed Audio EQ Cookbook biquad (`lowpass`, `highpass`, `bandpass`, `notch`) with Nyquist/Q stability clamping, sample-accurate amp & filter ADSR envelopes, multi-shape LFO (`cutoff`, `pitch`, `amp`), and portamento glide.
- **Mathematical Analog Drum Synthesis** — Purely synthesized `kick`, `snare`, `hihat`, and `clap` voices with fixed Mulberry32 PRNG seeds for bit-for-bit reproducible offline renders—no binary sample packs to download.
- **Studio Master FX Rack** — Synth-bus quadrature `StereoChorus`, tempo-synced `StereoPingPongDelay`, Freeverb-style `SchroederReverb`, normalized `tanh` `softClipDrive`, and a linked `StereoLimiter`.
- **Real-Time Browser DAW** — Lookahead Web Audio scheduler (`25 ms` interval, `100 ms` lookahead), oscilloscope/FFT spectrum visualizer, optional Web MIDI controller input, undo/redo history, URL-hash sharing, and local-first `.pulseweave.json` save/load.
- **Lossless Export Pipelines** — Uncompressed stereo RIFF/WAVE PCM (`16`-bit or `24`-bit at `44.1 kHz` / `48 kHz`) with deterministic TPDF dithering, plus Standard MIDI File (`SMF Type-1`, `480 PPQ`) export with GM Channel 10 drum mapping.
- **Standalone Zero-Dependency CLI (`cli/index.ts`)** — Uses only `node:fs`, `node:path`, and `node:process` for scriptable preset export, validation, inspection, WAV rendering, and MIDI generation with `--json` output and predictable exit codes.

---

## DSP Architecture

```mermaid
flowchart LR
  subgraph Input["Project Data (.pulseweave.json)"]
    P["SongProject (notes, steps, patches, FX)"]
  end

  subgraph Synth["Polyphonic Synth Tracks (up to 16 voices/track)"]
    OSC["Dual PolyBLEP Osc + FM + Sub + Noise"]
    FLT["Biquad Filter (DF2T, 8-sample ctrl)"]
    ENV["Amp / Filter ADSR + LFO + Glide"]
    OSC --> FLT --> ENV
  end

  subgraph Drums["Analog Drum Synth"]
    DRM["Kick / Snare / Hi-Hat / Clap"]
  end

  subgraph FX["Master FX & Output"]
    CHO["Stereo Chorus (synth bus)"]
    DLY["Ping-Pong Delay (tempo-synced)"]
    REV["Schroeder Reverb (4 comb + 2 allpass)"]
    DRV["Soft-Clip Drive + Master Gain"]
    LIM["Linked Stereo Limiter (-0.99 ceiling)"]
  end

  subgraph Out["Targets"]
    WA["Web Audio API (Live Playback)"]
    WAV["RIFF/WAVE Encoder (16/24-bit TPDF)"]
    MID["SMF Type-1 MIDI (480 PPQ, VLQ)"]
  end

  P --> Synth
  P --> Drums
  P --> MID
  ENV -->|"dry pan"| CHO
  ENV -->|"delaySend"| DLY
  ENV -->|"reverbSend"| REV
  DRM -->|"reverbSend"| REV
  CHO --> DRV
  DRM -->|"dry pan"| DRV
  DLY --> DRV
  REV --> DRV
  DRV --> LIM
  LIM --> WA
  LIM --> WAV
```

Read the full mathematical breakdown in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick Start

### Prerequisites

- **Node.js** `22` or newer (CI tests Node `22` and `24`)
- **pnpm** `11` (or enable via Corepack)

### Install & Launch Studio

```bash
git clone https://github.com/<owner>/pulseweave.git
cd pulseweave
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5174` in any modern Chromium, Firefox, or Safari browser and press `Space` to start playback.

### Build & Verify Everything

```bash
pnpm typecheck   # Strict TypeScript check across src, cli, and tests
pnpm build:cli   # Compile standalone CommonJS CLI to dist-cli/
pnpm test        # Run all 93 Vitest tests across 6 suites (requires build:cli first)
pnpm build       # Build static production web studio to dist/
```

---

## Headless CLI

PulseWeave ships a standalone Node.js CLI compiled to `dist-cli/cli/index.js` with **zero third-party runtime dependencies**. You can invoke it via `node dist-cli/cli/index.js`, `pnpm cli -- ...`, or the `pulseweave` bin entry after building.

```bash
# Build the CLI once
pnpm build:cli

# 1. List all 6 built-in studio songs
node dist-cli/cli/index.js presets

# 2. Export a preset as a standalone .pulseweave.json project
node dist-cli/cli/index.js presets --export midnight-synthwave --out ./midnight.pulseweave.json

# 3. Validate schema, parameter ranges, note bounds, and mix warnings
node dist-cli/cli/index.js validate ./midnight.pulseweave.json

# 4. Inspect tempo, swing, scale, synth/drum tracks, FX rack, and diagnostics
node dist-cli/cli/index.js inspect ./midnight.pulseweave.json

# 5. Render offline stereo WAV (24-bit / 48 kHz TPDF dithered)
node dist-cli/cli/index.js render-wav ./midnight.pulseweave.json --out ./midnight.wav --bars 2 --rate 48000 --bits 24

# 6. Export multi-track SMF Type-1 MIDI (480 PPQ, GM drums on channel 10)
node dist-cli/cli/index.js export-midi ./midnight.pulseweave.json --out ./midnight.mid
```

### Example WAV Render Output

```text
Rendered "Midnight Synthwave" -> midnight.wav
  Format:   RIFF/WAVE Stereo 24-bit PCM @ 48000 Hz
  Length:   2 bars (5.04 s)
  Loudness: Peak -0.72 dB (0.9200) | RMS -10.16 dB
  Size:     1450970 bytes (1.38 MiB)
```

### Flags & Exit Codes

- Add `--json` to `presets`, `validate`, `inspect`, `render-wav`, or `export-midi` for structured machine-readable output.
- **Exit codes:** `0` success, `1` validation or runtime error, `2` invalid CLI command or arguments.

---

## Built-In Studio Songs

Every preset ships with 4 fully voiced synth tracks, 4 analog drum channels, curated FX sends, and balanced mix levels:

| Preset ID | Title | Genre | BPM | Key / Scale | Length | Description |
| --- | --- | --- | :---: | --- | :---: | --- |
| `midnight-synthwave` | **Midnight Synthwave** | Outrun / Retrowave | 116 | A Natural Minor | 2 bars | Retro driving bass, shimmering supersaw chords, nostalgic lead, and crisp gated snare. |
| `cyber-acid-303` | **Cyber Acid 303** | Acid Techno / Breakbeat | 132 | E Phrygian | 2 bars | Resonant squelchy Phrygian acid bassline with stabby rave leads and tight breakbeat drums. |
| `astral-ambient` | **Astral Ambient** | Ambient / Downtempo | 84 | F Lydian | 2 bars | Lush evolving F-Lydian pads, crystalline FM chimes, and a sparse ethereal heartbeat. |
| `lofi-chill-chords` | **Lo-Fi Chill Chords** | Lo-Fi Hip-Hop / Jazzhop | 88 | D Dorian | 2 bars | Warm mellow Rhodes-style D-Dorian chords, dusty swung boom-bap drums, and gentle tape drive. |
| `berlin-techno` | **Berlin Techno** | Warehouse Techno | 136 | C Natural Minor | 2 bars | Pounding warehouse kick, hypnotic rumbling C-minor sub, and crisp metallic clap/hat groove. |
| `chiptune-boss-theme` | **Chiptune Boss Theme** | Chiptune / Arcade | 152 | G Harmonic Minor | 2 bars | High-energy square/pulse-width lead, rapid G-harmonic-minor arpeggios, and punchy arcade drums. |

---

## Keyboard Shortcuts

| Group | Shortcut | Action |
| --- | --- | --- |
| **Transport & Studio** | `Space` | Play / Stop transport |
| | `1` / `2` / `3` | Switch Sequencer / Synth Rack / Mixer |
| | `?` | Toggle shortcuts panel |
| | `Esc` | Close active dialog |
| **History & Project** | `Ctrl+Z` | Undo last edit |
| | `Ctrl+Shift+Z` / `Ctrl+Y` | Redo edit |
| | `Ctrl+E` | Open Export Studio |
| **Live Synth Keyboard** | `A – K` | Play white keys (C to C+1) |
| | `W E T Y U` | Play black keys (sharps / flats) |
| | `Z` / `X` | Octave down / Octave up |
| **Sequencer & Knobs** | `Click` | Toggle piano note or drum pad |
| | `Drag Edge` | Resize note duration in Piano Roll |
| | `Shift+Click` | Accent drum pad velocity (100%) |
| | `Drag + Shift` | Fine-tune rotary knob or slider |
| | `Double-Click` | Reset rotary knob to default |

---

## Project Structure

```text
pulseweave/
├── .github/
│   ├── ISSUE_TEMPLATE/         # Bug report & feature request templates
│   ├── workflows/
│   │   ├── ci.yml              # Node 22 & 24 verification (typecheck, build:cli, test, build)
│   │   └── deploy.yml          # Automated GitHub Pages studio deployment
│   └── PULL_REQUEST_TEMPLATE.md
├── cli/
│   └── index.ts                # Zero-dependency Node.js CLI entrypoint
├── docs/
│   ├── assets/                 # README preview banners & studio screenshots
│   └── ARCHITECTURE.md         # Deep DSP, scheduler, WAV & MIDI engineering guide
├── src/
│   ├── audio/
│   │   └── RealtimeAudioEngine.ts  # Web Audio lookahead scheduler & Web MIDI input
│   ├── components/             # Studio UI (PianoRoll, DrumSequencer, SynthRack, MixerConsole, ...)
│   ├── core/
│   │   ├── dsp/                # Pure TS synthesis (oscillators, filters, envelopes, drums, effects, offlineRenderer)
│   │   ├── export/             # Pure TS binary encoders (wavEncoder, midiExporter)
│   │   ├── presets/            # 6 built-in studio songs + helper builders
│   │   ├── history.ts          # Undo/redo snapshot helper
│   │   ├── serialization.ts    # JSON & URL-hash encoding/decoding
│   │   ├── theory.ts           # Scales, chords, MIDI pitch math, Euclidean rhythms
│   │   ├── types.ts            # Shared schema & DSP types
│   │   └── validator.ts        # Strict project validation & mix diagnostics
│   ├── export/
│   │   └── downloadManager.ts  # Browser file download helpers
│   ├── store/
│   │   └── useDawStore.ts      # Zustand studio state & actions
│   ├── styles/
│   │   └── index.css           # Tailwind CSS v4 studio styling
│   ├── App.tsx
│   └── main.tsx
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
├── tsconfig.cli.json           # CommonJS CLI build config
├── tsconfig.json               # Web studio TypeScript config
├── vite.config.ts
└── vitest.config.ts
```

---

## Roadmap

- [ ] Multi-pattern song arranger / clip timeline beyond 128-step loops
- [ ] Per-track parameter automation lanes (filter cutoff, pan, send levels)
- [ ] AudioWorklet-backed real-time DSP mode for 1:1 parity with offline renders
- [ ] Stems batch export (`render-stems`) in both browser studio and headless CLI
- [ ] User preset library persisted in browser IndexedDB with `.pulseweave.json` pack sharing
- [ ] MIDI file import back into the Piano Roll and Drum Sequencer

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md), follow our [Code of Conduct](CODE_OF_CONDUCT.md), and report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

Before opening a pull request, verify all checks pass:

```bash
pnpm typecheck && pnpm build:cli && pnpm test && pnpm build
```

---

## License

PulseWeave is released under the [MIT License](LICENSE).  
Copyright © 2026 PulseWeave Contributors.
