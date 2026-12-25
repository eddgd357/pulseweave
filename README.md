<div align="center">

<img src="docs/assets/hero-banner.png" alt="PulseWeave v2.0.0 Flagship Edition — Modular Synthesizer, Multi-Section DAW, 3D WebGL2 Stage & Headless DSP Studio" width="100%" />

# PulseWeave

**v2.0.0 Flagship Edition — A local-first modular synthesizer, multi-section piano roll DAW, real-time 3D WebGL2 concert stage, and headless WAV/MIDI DSP studio written in pure TypeScript.**  
Arrange full multi-section songs in the browser with a zero-jitter Web Audio engine and audio-reactive GPU stage, then validate, inspect, and bounce bit-for-bit reproducible WAV audio or multi-track MIDI from a zero-dependency Node.js CLI.

[![License: MITNC-1.0 (No Claude)](https://img.shields.io/badge/License-MITNC--1.0_(No_Claude)-red.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-2.0.0%20Flagship-6366f1.svg)](CHANGELOG.md)
[![CI](https://img.shields.io/github/actions/workflow/status/eddgd357/pulseweave/ci.yml?branch=main&label=CI)](https://github.com/eddgd357/pulseweave/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-22%20%7C%2024-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Zero-Dep DSP & CLI](https://img.shields.io/badge/DSP%20%26%20CLI-0%20runtime%20deps-0ea5e9.svg)](#headless-cli)

</div>

> **License notice (MIT + NO CLAUDE / `MITNC-1.0`):** This project uses the custom source-available **MIT + NO CLAUDE License (`MITNC-1.0`)** — free to use, modify, and redistribute for everyone **except** Anthropic, PBC, its affiliates, crawlers, training pipelines, and Claude models/products (see [LICENSE](LICENSE)).

---

## Live Studio Previews

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/studio-arrange.png" alt="PulseWeave Multi-Section Song Arrangement Timeline" width="100%" />
      <p align="center"><sub><strong>Song Arrangement Timeline</strong> — Build full <code>Intro / Verse / Chorus / Bridge / Outro</code> structures with per-section repeats, stem gating, and dynamic filter envelopes.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/assets/studio-stage.png" alt="PulseWeave Real-Time 3D WebGL2 Audio-Reactive Concert Stage" width="100%" />
      <p align="center"><sub><strong>3D WebGL2 Concert Stage</strong> — Audio-reactive GPU shaders (<code>Cyber Grid</code>, <code>Aurora Tunnel</code>, <code>Prism Pulse</code>) driven at 60 FPS by live FFT bands and stereo peaks.</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="docs/assets/studio-sequencer.png" alt="PulseWeave Piano Roll, Drum Step Sequencer and 8-Pad Diatonic Chord Pad" width="100%" />
      <p align="center"><sub><strong>Sequencer &amp; 8-Pad Diatonic Chord Pad</strong> — Multi-track piano roll, scale snapping, swing groove, 4-channel analog drum sequencer with Euclidean fills, and live chord stamping.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/studio-synth.png" alt="PulseWeave Modular Synth Rack and Algorithmic Arpeggiator" width="100%" />
      <p align="center"><sub><strong>Modular Synth Rack &amp; Arpeggiator</strong> — Dual PolyBLEP oscillators, FM modulation, sub/noise layers, biquad filter, ADSR envelopes, LFO matrix, and <code>Up / Down / UpDown / Random</code> arpeggiator.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/assets/studio-mixer.png" alt="PulseWeave Mixer Console and Master FX Rack" width="100%" />
      <p align="center"><sub><strong>Mixer &amp; Master FX Rack</strong> — Per-track gain, stereo pan, mute/solo, delay/reverb sends, quadrature chorus, soft-clip drive, and linked brickwall limiter.</sub></p>
    </td>
  </tr>
</table>

---

## Key Features

### New in v2.0.0 Flagship Edition

- **Multi-Section Song Arrangement Timeline** — Compose full-length tracks (`Intro`, `Verse`, `Chorus / Drop`, `Bridge`, `Outro`, plus custom sections) with `1..4` loop repeats per section, per-section synth & drum stem gating, and dynamic `filterScale` (`0.4..1.3`) brightness shaping. Toggle instantly between **Pattern Loop** and **Full Song Arrangement** playback.
- **Real-Time 3D WebGL2 Audio-Reactive Concert Stage** — Pure GLSL shader stage driven by live `AnalyserNode` bass, mid, treble, waveform, and stereo peak metrics with three selectable visual themes: **Cyber Grid**, **Aurora Tunnel**, and **Prism Pulse**.
- **Interactive 8-Pad Diatonic Chord Pad & Algorithmic Arpeggiator** — Audition scale-locked diatonic chords (`I..VII` triads plus tonic `I7`/`i7`), stamp progressions straight onto the Piano Roll, and drive per-track arpeggiators (`Up`, `Down`, `UpDown`, `Random`, `1/16–1/4` rates, `1..3` octaves, variable gate) across both live playback and offline renders.
- **12 Built-In Studio Songs** — Doubled from 6 to **12** complete multi-track songs across 12 genres, adding 6 flagship v2.0 productions (`neon-vaporwave`, `deep-house-groove`, `cinematic-orchestral`, `liquid-dnb`, `retro-funk-boogie`, and `winter-music-box`) complete with multi-section arrangements.
- **Full-Arrangement WAV & MIDI Bounce (Studio & CLI)** — Render entire multi-section songs—not just short loops—to lossless stereo WAV and multi-track MIDI from the browser Export Studio or headlessly via `--arrange` in the CLI.

### Core DSP & Studio Architecture

- **Pure TypeScript DSP Engine (`src/core/`)** — Zero DOM, React, WebGL, or Web Audio dependencies. Runs identically in browsers, Vitest suites, and Node.js.
- **Anti-Aliased Dual-Oscillator Synth** — PolyBLEP `saw`, variable pulse-width `square`, 5-voice `supersaw`, `triangle`, and `sine` waveforms, plus oscillator FM phase modulation, `-1` octave sub-oscillator, and deterministic white noise.
- **Stable Analog-Style Filtering & Modulation** — Direct Form II Transposed Audio EQ Cookbook biquad (`lowpass`, `highpass`, `bandpass`, `notch`) with Nyquist/Q stability clamping, sample-accurate amp & filter ADSR envelopes, multi-shape LFO (`cutoff`, `pitch`, `amp`), and portamento glide.
- **Mathematical Analog Drum Synthesis** — Purely synthesized `kick`, `snare`, `hihat`, and `clap` voices with fixed Mulberry32 PRNG seeds for bit-for-bit reproducible offline renders—no binary sample packs to download.
- **Studio Master FX Rack** — Synth-bus quadrature `StereoChorus`, tempo-synced `StereoPingPongDelay`, Freeverb-style `SchroederReverb`, normalized `tanh` `softClipDrive`, and a linked `StereoLimiter`.
- **Real-Time Browser DAW** — Lookahead Web Audio scheduler (`25 ms` interval, `100 ms` lookahead), oscilloscope/FFT visualizer, optional Web MIDI input, undo/redo history, `#pw=` URL-hash sharing, and backward-compatible `.pulseweave.json` (`v1` & `v2`) persistence.
- **Lossless Export Pipelines** — Uncompressed stereo RIFF/WAVE PCM (`16`-bit or `24`-bit at `44.1 kHz` / `48 kHz`) with deterministic TPDF dithering, plus Standard MIDI File (`SMF Type-1`, `480 PPQ`) export with GM Channel 10 drum mapping.
- **Standalone Zero-Dependency CLI (`cli/index.ts`)** — Uses only `node:fs`, `node:path`, and `node:process` for scriptable preset export, validation, arrangement inspection, WAV rendering, and MIDI generation with `--arrange` and `--json` support.

---

## DSP & Arrangement Architecture

```mermaid
flowchart LR
  subgraph Input["Project Data (.pulseweave.json v1/v2)"]
    P["SongProject (notes, steps, patches, FX)"]
    ARR["Arrangement Timeline + Arpeggiator"]
    P --> ARR
  end

  subgraph Synth["Polyphonic Synth Tracks (up to 16 voices/track)"]
    OSC["Dual PolyBLEP Osc + FM + Sub + Noise"]
    FLT["Biquad Filter (DF2T + Section filterScale)"]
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
    WA["Web Audio API + 3D WebGL2 Stage"]
    WAV["RIFF/WAVE Encoder (16/24-bit TPDF)"]
    MID["SMF Type-1 MIDI (480 PPQ, VLQ)"]
  end

  ARR --> Synth
  ARR --> Drums
  ARR --> MID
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

Read the full mathematical and systems breakdown in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick Start

### Prerequisites

- **Node.js** `22` or newer (CI tests Node `22` and `24`)
- **pnpm** `11` (or enable via Corepack)

### Install & Launch Studio

```bash
git clone https://github.com/eddgd357/pulseweave.git
cd pulseweave
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5174` in any modern Chromium, Firefox, or Safari browser, press `Space` to start playback, and switch workspaces with keys `1`–`5` (or press `C` to open the 8-Pad Diatonic Chord Pad).

### Build & Verify Everything

```bash
pnpm typecheck   # Strict TypeScript check across src, cli, and tests
pnpm build:cli   # Compile standalone CommonJS CLI to dist-cli/
pnpm test        # Run all 129 Vitest tests across 7 suites (requires build:cli first)
pnpm build       # Build static production web studio to dist/
```

---

## Headless CLI

PulseWeave v2.0.0 ships a standalone Node.js CLI compiled to `dist-cli/cli/index.js` with **zero third-party runtime dependencies**. Invoke it via `node dist-cli/cli/index.js`, `pnpm cli -- ...`, or the `pulseweave` bin entry after building.

```bash
# Build the CLI once
pnpm build:cli

# Print CLI version banner
node dist-cli/cli/index.js --version

# 1. List all 12 built-in studio songs (with BPM, key, and arrangement bar totals)
node dist-cli/cli/index.js presets

# 2. Export any preset as a standalone .pulseweave.json project
node dist-cli/cli/index.js presets --export neon-vaporwave --out ./neon-vaporwave.pulseweave.json

# 3. Validate schema, arrangement sections, parameter ranges, note bounds, and mix warnings
node dist-cli/cli/index.js validate ./neon-vaporwave.pulseweave.json

# 4. Inspect tempo, swing, scale, arrangement section timeline, synth/drum tracks, FX rack & diagnostics
node dist-cli/cli/index.js inspect ./neon-vaporwave.pulseweave.json

# 5. Render offline stereo WAV — single pattern or full multi-section song with --arrange
node dist-cli/cli/index.js render-wav ./neon-vaporwave.pulseweave.json --out ./neon-loop.wav --bars 2 --rate 48000 --bits 24
node dist-cli/cli/index.js render-wav ./neon-vaporwave.pulseweave.json --out ./neon-full.wav --arrange --rate 48000 --bits 24

# 6. Export multi-track SMF Type-1 MIDI (480 PPQ, GM drums on ch. 10) — loop or full arrangement
node dist-cli/cli/index.js export-midi ./neon-vaporwave.pulseweave.json --out ./neon-full.mid --arrange
```

### Example Full-Arrangement WAV Render Output

```text
Rendered "Midnight Synthwave" -> midnight-full.wav
  Format:   RIFF/WAVE Stereo 24-bit PCM @ 48000 Hz
  Length:   Full Arrangement (5 sections, 14 bars) (29.87 s)
  Loudness: Peak -0.72 dB (0.9200) | RMS -10.96 dB
  Size:     8601314 bytes (8.20 MiB)
```

### Flags & Exit Codes

- Add `--arrange` to `render-wav` or `export-midi` to bounce the complete multi-section `arrangement` timeline instead of a single pattern loop.
- Add `--json` to `presets`, `validate`, `inspect`, `render-wav`, or `export-midi` for structured machine-readable output (including `arrangementSections`, `arrangedBars`, and `useArrangement`).
- **Exit codes:** `0` success, `1` validation or runtime error, `2` invalid CLI command or arguments.

---

## Built-In Studio Songs (12 Presets)

Every preset ships with 4 fully voiced synth tracks, 4 analog drum channels, curated FX sends, balanced mix levels, and multi-section arrangement support. Run `node dist-cli/cli/index.js presets` to inspect exact BPM, key/scale, and arranged bar totals for all 12 songs:

| Preset ID | Title | Edition | Style & Highlights |
| --- | --- | :---: | --- |
| `midnight-synthwave` | **Midnight Synthwave** | v1.0 | Outrun / Retrowave — Driving bass, shimmering supersaw chords, nostalgic lead, and crisp gated snare (`116 BPM`, `A Natural Minor`). |
| `cyber-acid-303` | **Cyber Acid 303** | v1.0 | Acid Techno / Breakbeat — Resonant squelchy Phrygian acid bassline with stabby rave leads and tight breakbeat drums (`132 BPM`, `E Phrygian`). |
| `astral-ambient` | **Astral Ambient** | v1.0 | Ambient / Downtempo — Lush evolving F-Lydian pads, crystalline FM chimes, and a sparse ethereal heartbeat (`84 BPM`, `F Lydian`). |
| `lofi-chill-chords` | **Lo-Fi Chill Chords** | v1.0 | Lo-Fi Hip-Hop / Jazzhop — Warm mellow Rhodes-style D-Dorian chords, dusty swung boom-bap drums, and gentle tape drive (`88 BPM`, `D Dorian`). |
| `berlin-techno` | **Berlin Techno** | v1.0 | Warehouse Techno — Pounding warehouse kick, hypnotic rumbling C-minor sub, and crisp metallic clap/hat groove (`136 BPM`, `C Natural Minor`). |
| `chiptune-boss-theme` | **Chiptune Boss Theme** | v1.0 | Chiptune / Arcade — High-energy square/pulse-width lead, rapid G-harmonic-minor arpeggios, and punchy arcade drums (`152 BPM`, `G Harmonic Minor`). |
| `neon-vaporwave` | **Neon Vaporwave** | v2.0 | Vaporwave / Dreamwave — Detuned chorus brass pads, glassy FM keys, syrupy retro groove, and wide sunset reverb. |
| `deep-house-groove` | **Deep House Groove** | v2.0 | Deep House — Punchy four-on-the-floor kick, bouncy sub-bass, jazzy minor chord stabs, and swung club hats. |
| `cinematic-orchestral` | **Cinematic Orchestral** | v2.0 | Hybrid Cinematic Score — Sweeping string pads, heroic brass swells, driving ostinato arpeggio, and dramatic percussion hits. |
| `liquid-dnb` | **Liquid DnB** | v2.0 | Liquid Drum & Bass — Fast breakbeat pulse, rolling sub-bass, lush atmospheric chords, and shimmering top arps. |
| `retro-funk-boogie` | **Retro Funk Boogie** | v2.0 | Funk / Nu-Disco Boogie — Syncopated slap-style synth bass, bright clav/brass stabs, and tight pocket drums. |
| `winter-music-box` | **Winter Music Box** | v2.0 | Delicate Acoustic / Music Box — Crystalline FM celesta plucks, sparkling arpeggios, soft warm pads, and gentle snowy ambience. |

---

## Keyboard Shortcuts

| Group | Shortcut | Action |
| --- | --- | --- |
| **Transport & Studio Views** | `Space` | Play / Stop transport |
| | `1 – 5` | Switch Sequencer / Arrange / Synth / Mixer / 3D Stage |
| | `C` | Toggle 8-Pad Diatonic Chord Pad dock |
| | `?` | Toggle shortcuts panel |
| | `Esc` | Close active dialog |
| **History & Project** | `Ctrl+Z` | Undo last edit |
| | `Ctrl+Shift+Z` / `Ctrl+Y` | Redo edit |
| | `Ctrl+E` | Open Export Studio |
| **Live Synth & Chord Pads** | `A – K` | Play white keys (C to C+1) |
| | `W E T Y U` | Play black keys (sharps / flats) |
| | `Z` / `X` | Octave down / Octave up |
| | `Hold Pad` | Audition live diatonic chord or Stamp to track |
| **Sequencer & Hardware Knobs** | `Click` | Toggle piano note, drum pad, or arrangement stem matrix |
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
│   └── index.ts                # Zero-dependency Node.js CLI v2.0.0 (--arrange, inspect, WAV/MIDI)
├── docs/
│   ├── assets/                 # Hero banner & 5 studio workspace screenshots
│   └── ARCHITECTURE.md         # Deep DSP, arrangement, arp, WebGL2, WAV & MIDI guide
├── src/
│   ├── audio/
│   │   └── RealtimeAudioEngine.ts  # Web Audio lookahead scheduler, song mode & Web MIDI
│   ├── components/             # PianoRoll, DrumSequencer, ArrangementTimeline, ChordPadPanel,
│   │                           # 3D WebGL2 Stage, SynthRack, MixerConsole, ExportModal, ...
│   ├── core/
│   │   ├── dsp/                # Pure TS synthesis (oscillators, filters, envelopes, drums, effects, offlineRenderer)
│   │   ├── export/             # Pure TS binary encoders (wavEncoder, midiExporter)
│   │   ├── presets/            # 12 built-in studio songs (6 v1.0 + 6 v2.0) + helpers
│   │   ├── arpeggiator.ts      # Algorithmic arpeggiator & default 5-section arrangement builder
│   │   ├── history.ts          # Undo/redo snapshot helper
│   │   ├── serialization.ts    # JSON & URL-hash encoding/decoding
│   │   ├── theory.ts           # Scales, chords, MIDI pitch math, Euclidean rhythms
│   │   ├── types.ts            # Shared schema, arrangement, arp, stage & DSP types
│   │   └── validator.ts        # Strict v1/v2 project validation & mix diagnostics
│   ├── export/
│   │   └── downloadManager.ts  # Browser file download helpers
│   ├── renderer/
│   │   └── StageWebGL2Visualizer.ts # Pure GLSL ES 3.00 3D audio-reactive stage renderer
│   ├── store/
│   │   └── useDawStore.ts      # Zustand studio state, arrangement & chord pad actions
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

- [x] Multi-section song arrangement timeline (`Intro / Verse / Chorus / Bridge / Outro`) with full-song WAV/MIDI bounce
- [x] Real-time 3D WebGL2 audio-reactive concert stage (`Cyber Grid`, `Aurora Tunnel`, `Prism Pulse`)
- [x] Interactive 8-pad diatonic chord pad & per-track algorithmic arpeggiator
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

PulseWeave is released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE) (source-available: MIT-style permissive rights for everyone except Anthropic, PBC and its affiliates).  
Copyright © 2026 PulseWeave Contributors.
