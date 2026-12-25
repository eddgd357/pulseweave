import { SCALE_INTERVALS } from './theory';
import type {
  ArpMode,
  DrumVoiceId,
  FilterType,
  LfoTarget,
  ScaleName,
  SongProject,
  ValidationDiagnostic,
  Waveform,
} from './types';

const VALID_WAVEFORMS = new Set<Waveform>(['sine', 'triangle', 'saw', 'square', 'supersaw']);
const VALID_LFO_WAVEFORMS = new Set<Exclude<Waveform, 'supersaw'>>([
  'sine',
  'triangle',
  'saw',
  'square',
]);
const VALID_FILTER_TYPES = new Set<FilterType>(['lowpass', 'highpass', 'bandpass', 'notch']);
const VALID_LFO_TARGETS = new Set<LfoTarget>(['none', 'cutoff', 'pitch', 'amp']);
const VALID_DRUM_VOICES = new Set<DrumVoiceId>(['kick', 'snare', 'hihat', 'clap']);
const VALID_SCALES = new Set<ScaleName>(Object.keys(SCALE_INTERVALS) as ScaleName[]);
const VALID_ARP_MODES = new Set<ArpMode>(['off', 'up', 'down', 'upDown', 'random']);

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function checkRange(
  diagnostics: ValidationDiagnostic[],
  value: unknown,
  min: number,
  max: number,
  path: string,
  label: string,
): void {
  if (!isFiniteNumber(value)) {
    diagnostics.push({ severity: 'error', message: `${label} must be a finite number.`, path });
    return;
  }
  if (value < min || value > max) {
    diagnostics.push({
      severity: 'error',
      message: `${label} (${value}) is outside allowed range [${min}, ${max}].`,
      path,
    });
  }
}

export function validateProject(project: SongProject): ValidationDiagnostic[] {
  const diagnostics: ValidationDiagnostic[] = [];

  if (!project || typeof project !== 'object') {
    return [{ severity: 'error', message: 'Project must be a valid object.' }];
  }

  if (project.version !== 1 && project.version !== 2) {
    diagnostics.push({
      severity: 'error',
      message: `Unsupported project version: ${String(project.version)} (expected 1 or 2).`,
      path: 'version',
    });
  }

  if (typeof project.id !== 'string' || project.id.trim().length === 0) {
    diagnostics.push({ severity: 'error', message: 'Project id must be a non-empty string.', path: 'id' });
  }
  if (typeof project.name !== 'string' || project.name.trim().length === 0) {
    diagnostics.push({
      severity: 'error',
      message: 'Project name must be a non-empty string.',
      path: 'name',
    });
  }

  checkRange(diagnostics, project.bpm, 60, 200, 'bpm', 'BPM');
  checkRange(diagnostics, project.swing, 0, 0.5, 'swing', 'Swing');
  checkRange(diagnostics, project.rootNote, 0, 11, 'rootNote', 'Root note');

  if (!isFiniteNumber(project.totalSteps) || project.totalSteps < 16 || project.totalSteps > 128) {
    diagnostics.push({
      severity: 'error',
      message: 'totalSteps must be between 16 and 128.',
      path: 'totalSteps',
    });
  } else if (project.totalSteps % 16 !== 0) {
    diagnostics.push({
      severity: 'error',
      message: `totalSteps (${project.totalSteps}) must be a multiple of 16.`,
      path: 'totalSteps',
    });
  }

  if (!VALID_SCALES.has(project.scale)) {
    diagnostics.push({
      severity: 'error',
      message: `Unknown scale: ${String(project.scale)}.`,
      path: 'scale',
    });
  }

  const synthTrackIds = new Set<string>();
  if (!Array.isArray(project.synthTracks)) {
    diagnostics.push({
      severity: 'error',
      message: 'synthTracks must be an array.',
      path: 'synthTracks',
    });
  } else {
    let totalNotes = 0;

    project.synthTracks.forEach((track, idx) => {
      const base = `synthTracks[${idx}]`;
      if (!track || typeof track !== 'object') {
        diagnostics.push({ severity: 'error', message: 'Invalid synth track entry.', path: base });
        return;
      }
      if (typeof track.id !== 'string' || track.id.trim().length === 0) {
        diagnostics.push({ severity: 'error', message: 'Track id is required.', path: `${base}.id` });
      } else if (synthTrackIds.has(track.id)) {
        diagnostics.push({
          severity: 'error',
          message: `Duplicate synth track id: ${track.id}.`,
          path: `${base}.id`,
        });
      } else {
        synthTrackIds.add(track.id);
      }

      checkRange(diagnostics, track.volume, 0, 1.2, `${base}.volume`, 'Track volume');
      checkRange(diagnostics, track.pan, -1, 1, `${base}.pan`, 'Track pan');
      checkRange(diagnostics, track.delaySend, 0, 1, `${base}.delaySend`, 'Delay send');
      checkRange(diagnostics, track.reverbSend, 0, 1, `${base}.reverbSend`, 'Reverb send');

      if (track.arp !== undefined) {
        const arpBase = `${base}.arp`;
        if (!track.arp || typeof track.arp !== 'object' || Array.isArray(track.arp)) {
          diagnostics.push({
            severity: 'error',
            message: 'Track arp config must be an object.',
            path: arpBase,
          });
        } else {
          if (!VALID_ARP_MODES.has(track.arp.mode)) {
            diagnostics.push({
              severity: 'error',
              message: `Invalid arp mode: ${String(track.arp.mode)}.`,
              path: `${arpBase}.mode`,
            });
          }
          checkRange(diagnostics, track.arp.rateSteps, 1, 8, `${arpBase}.rateSteps`, 'Arp rate steps');
          if (isFiniteNumber(track.arp.rateSteps) && !Number.isInteger(track.arp.rateSteps)) {
            diagnostics.push({
              severity: 'error',
              message: `Arp rate steps (${track.arp.rateSteps}) must be an integer.`,
              path: `${arpBase}.rateSteps`,
            });
          }
          checkRange(diagnostics, track.arp.octaves, 1, 3, `${arpBase}.octaves`, 'Arp octaves');
          if (isFiniteNumber(track.arp.octaves) && !Number.isInteger(track.arp.octaves)) {
            diagnostics.push({
              severity: 'error',
              message: `Arp octaves (${track.arp.octaves}) must be an integer.`,
              path: `${arpBase}.octaves`,
            });
          }
          checkRange(diagnostics, track.arp.gate, 0.2, 1.0, `${arpBase}.gate`, 'Arp gate');
        }
      }

      const patch = track.patch;
      if (!patch || typeof patch !== 'object') {
        diagnostics.push({ severity: 'error', message: 'Synth patch is missing.', path: `${base}.patch` });
      } else {
        if (!VALID_WAVEFORMS.has(patch.osc1Wave)) {
          diagnostics.push({
            severity: 'error',
            message: `Invalid osc1Wave: ${String(patch.osc1Wave)}.`,
            path: `${base}.patch.osc1Wave`,
          });
        }
        if (!VALID_WAVEFORMS.has(patch.osc2Wave)) {
          diagnostics.push({
            severity: 'error',
            message: `Invalid osc2Wave: ${String(patch.osc2Wave)}.`,
            path: `${base}.patch.osc2Wave`,
          });
        }
        if (!VALID_FILTER_TYPES.has(patch.filterType)) {
          diagnostics.push({
            severity: 'error',
            message: `Invalid filterType: ${String(patch.filterType)}.`,
            path: `${base}.patch.filterType`,
          });
        }
        if (!VALID_LFO_TARGETS.has(patch.lfoTarget)) {
          diagnostics.push({
            severity: 'error',
            message: `Invalid lfoTarget: ${String(patch.lfoTarget)}.`,
            path: `${base}.patch.lfoTarget`,
          });
        }
        if (!VALID_LFO_WAVEFORMS.has(patch.lfoWave)) {
          diagnostics.push({
            severity: 'error',
            message: `Invalid lfoWave: ${String(patch.lfoWave)}.`,
            path: `${base}.patch.lfoWave`,
          });
        }

        checkRange(diagnostics, patch.osc2DetuneCents, -100, 100, `${base}.patch.osc2DetuneCents`, 'Osc2 detune');
        checkRange(diagnostics, patch.osc2Semitones, -24, 24, `${base}.patch.osc2Semitones`, 'Osc2 semitones');
        checkRange(diagnostics, patch.oscMix, 0, 1, `${base}.patch.oscMix`, 'Osc mix');
        checkRange(diagnostics, patch.fmIndex, 0, 4, `${base}.patch.fmIndex`, 'FM index');
        checkRange(diagnostics, patch.subLevel, 0, 1, `${base}.patch.subLevel`, 'Sub level');
        checkRange(diagnostics, patch.noiseLevel, 0, 1, `${base}.patch.noiseLevel`, 'Noise level');
        checkRange(diagnostics, patch.pulseWidth, 0.1, 0.9, `${base}.patch.pulseWidth`, 'Pulse width');
        checkRange(diagnostics, patch.filterCutoff, 60, 14000, `${base}.patch.filterCutoff`, 'Filter cutoff');
        checkRange(diagnostics, patch.filterResonance, 0.5, 14, `${base}.patch.filterResonance`, 'Filter Q');
        checkRange(
          diagnostics,
          patch.filterEnvAmount,
          -4000,
          8000,
          `${base}.patch.filterEnvAmount`,
          'Filter env amount',
        );
        checkRange(diagnostics, patch.lfoRate, 0.1, 20, `${base}.patch.lfoRate`, 'LFO rate');
        checkRange(diagnostics, patch.lfoDepth, 0, 1, `${base}.patch.lfoDepth`, 'LFO depth');
        checkRange(diagnostics, patch.glide, 0, 0.3, `${base}.patch.glide`, 'Glide');

        if (!patch.ampEnv || typeof patch.ampEnv !== 'object') {
          diagnostics.push({ severity: 'error', message: 'ampEnv is missing.', path: `${base}.patch.ampEnv` });
        } else {
          checkRange(diagnostics, patch.ampEnv.attack, 0.001, 2.0, `${base}.patch.ampEnv.attack`, 'Amp attack');
          checkRange(diagnostics, patch.ampEnv.decay, 0.01, 2.0, `${base}.patch.ampEnv.decay`, 'Amp decay');
          checkRange(diagnostics, patch.ampEnv.sustain, 0, 1, `${base}.patch.ampEnv.sustain`, 'Amp sustain');
          checkRange(diagnostics, patch.ampEnv.release, 0.01, 3.0, `${base}.patch.ampEnv.release`, 'Amp release');
        }

        if (!patch.filterEnv || typeof patch.filterEnv !== 'object') {
          diagnostics.push({
            severity: 'error',
            message: 'filterEnv is missing.',
            path: `${base}.patch.filterEnv`,
          });
        } else {
          checkRange(
            diagnostics,
            patch.filterEnv.attack,
            0.001,
            2.0,
            `${base}.patch.filterEnv.attack`,
            'Filter attack',
          );
          checkRange(
            diagnostics,
            patch.filterEnv.decay,
            0.01,
            2.0,
            `${base}.patch.filterEnv.decay`,
            'Filter decay',
          );
          checkRange(
            diagnostics,
            patch.filterEnv.sustain,
            0,
            1,
            `${base}.patch.filterEnv.sustain`,
            'Filter sustain',
          );
          checkRange(
            diagnostics,
            patch.filterEnv.release,
            0.01,
            3.0,
            `${base}.patch.filterEnv.release`,
            'Filter release',
          );
        }
      }

      if (!Array.isArray(track.notes)) {
        diagnostics.push({ severity: 'error', message: 'Track notes must be an array.', path: `${base}.notes` });
      } else {
        const noteIds = new Set<string>();
        track.notes.forEach((note, nIdx) => {
          totalNotes += 1;
          const nBase = `${base}.notes[${nIdx}]`;
          if (!note || typeof note !== 'object') {
            diagnostics.push({ severity: 'error', message: 'Invalid note entry.', path: nBase });
            return;
          }
          if (typeof note.id !== 'string' || note.id.trim().length === 0) {
            diagnostics.push({ severity: 'error', message: 'Note id is required.', path: `${nBase}.id` });
          } else if (noteIds.has(note.id)) {
            diagnostics.push({
              severity: 'error',
              message: `Duplicate note id "${note.id}" in track "${track.name}".`,
              path: `${nBase}.id`,
            });
          } else {
            noteIds.add(note.id);
          }

          checkRange(diagnostics, note.pitch, 24, 96, `${nBase}.pitch`, 'MIDI pitch');
          checkRange(diagnostics, note.velocity, 0.05, 1.0, `${nBase}.velocity`, 'Note velocity');
          if (!isFiniteNumber(note.startStep) || note.startStep < 0) {
            diagnostics.push({
              severity: 'error',
              message: 'Note startStep must be >= 0.',
              path: `${nBase}.startStep`,
            });
          }
          if (!isFiniteNumber(note.durationSteps) || note.durationSteps <= 0) {
            diagnostics.push({
              severity: 'error',
              message: 'Note durationSteps must be > 0.',
              path: `${nBase}.durationSteps`,
            });
          }
          if (
            isFiniteNumber(note.startStep) &&
            isFiniteNumber(note.durationSteps) &&
            isFiniteNumber(project.totalSteps) &&
            note.startStep + note.durationSteps > project.totalSteps
          ) {
            diagnostics.push({
              severity: 'warning',
              message: `Note "${note.id}" extends past totalSteps (${project.totalSteps}).`,
              path: nBase,
            });
          }
        });
      }
    });

    if (totalNotes === 0) {
      const hasDrumSteps =
        Array.isArray(project.drumTracks) &&
        project.drumTracks.some((dt) => Array.isArray(dt.steps) && dt.steps.some((s) => s?.active));
      if (!hasDrumSteps) {
        diagnostics.push({
          severity: 'warning',
          message: 'Project has no synth notes or active drum steps.',
        });
      }
    }
  }

  if (!Array.isArray(project.drumTracks)) {
    diagnostics.push({
      severity: 'error',
      message: 'drumTracks must be an array.',
      path: 'drumTracks',
    });
  } else {
    const drumIds = new Set<string>();
    project.drumTracks.forEach((drum, idx) => {
      const base = `drumTracks[${idx}]`;
      if (!drum || typeof drum !== 'object') {
        diagnostics.push({ severity: 'error', message: 'Invalid drum track entry.', path: base });
        return;
      }
      if (!VALID_DRUM_VOICES.has(drum.id)) {
        diagnostics.push({
          severity: 'error',
          message: `Invalid drum voice id: ${String(drum.id)}.`,
          path: `${base}.id`,
        });
      } else if (drumIds.has(drum.id)) {
        diagnostics.push({
          severity: 'error',
          message: `Duplicate drum voice id: ${drum.id}.`,
          path: `${base}.id`,
        });
      } else {
        drumIds.add(drum.id);
      }

      checkRange(diagnostics, drum.volume, 0, 1.2, `${base}.volume`, 'Drum volume');
      checkRange(diagnostics, drum.pan, -1, 1, `${base}.pan`, 'Drum pan');
      checkRange(diagnostics, drum.tuning, 0.5, 2.0, `${base}.tuning`, 'Drum tuning');
      checkRange(diagnostics, drum.decay, 0.3, 2.5, `${base}.decay`, 'Drum decay');

      if (!Array.isArray(drum.steps)) {
        diagnostics.push({ severity: 'error', message: 'Drum steps must be an array.', path: `${base}.steps` });
      } else {
        drum.steps.forEach((step, sIdx) => {
          if (!step || typeof step !== 'object') {
            diagnostics.push({
              severity: 'error',
              message: 'Invalid drum step entry.',
              path: `${base}.steps[${sIdx}]`,
            });
            return;
          }
          checkRange(diagnostics, step.velocity, 0.1, 1.0, `${base}.steps[${sIdx}].velocity`, 'Step velocity');
        });
        if (isFiniteNumber(project.totalSteps) && drum.steps.length < project.totalSteps) {
          diagnostics.push({
            severity: 'warning',
            message: `Drum track "${drum.id}" has ${drum.steps.length} steps (< totalSteps ${project.totalSteps}).`,
            path: `${base}.steps`,
          });
        }
      }
    });
  }

  if (!project.fx || typeof project.fx !== 'object') {
    diagnostics.push({ severity: 'error', message: 'FX rack config is missing.', path: 'fx' });
  } else {
    const fx = project.fx;
    checkRange(diagnostics, fx.delayTimeSteps, 1, 8, 'fx.delayTimeSteps', 'Delay time steps');
    checkRange(diagnostics, fx.delayFeedback, 0, 0.85, 'fx.delayFeedback', 'Delay feedback');
    checkRange(diagnostics, fx.delayMix, 0, 1, 'fx.delayMix', 'Delay mix');
    checkRange(diagnostics, fx.reverbSize, 0.2, 1.0, 'fx.reverbSize', 'Reverb size');
    checkRange(diagnostics, fx.reverbDamping, 0, 0.95, 'fx.reverbDamping', 'Reverb damping');
    checkRange(diagnostics, fx.reverbMix, 0, 1, 'fx.reverbMix', 'Reverb mix');
    checkRange(diagnostics, fx.chorusRate, 0.1, 5.0, 'fx.chorusRate', 'Chorus rate');
    checkRange(diagnostics, fx.chorusDepth, 0, 1, 'fx.chorusDepth', 'Chorus depth');
    checkRange(diagnostics, fx.chorusMix, 0, 1, 'fx.chorusMix', 'Chorus mix');
    checkRange(diagnostics, fx.driveAmount, 0, 1, 'fx.driveAmount', 'Drive amount');
    checkRange(diagnostics, fx.masterVolume, 0, 1.25, 'fx.masterVolume', 'Master volume');

    if (isFiniteNumber(fx.masterVolume) && fx.masterVolume > 1.1 && !fx.limiterEnabled) {
      diagnostics.push({
        severity: 'warning',
        message: 'High master volume without limiter may clip peaks.',
        path: 'fx.masterVolume',
      });
    }
  }

  if (project.arrangement !== undefined) {
    if (!Array.isArray(project.arrangement)) {
      diagnostics.push({
        severity: 'error',
        message: 'arrangement must be an array.',
        path: 'arrangement',
      });
    } else {
      const sectionIds = new Set<string>();
      project.arrangement.forEach((section, idx) => {
        const base = `arrangement[${idx}]`;
        if (!section || typeof section !== 'object' || Array.isArray(section)) {
          diagnostics.push({
            severity: 'error',
            message: 'Invalid arrangement section entry.',
            path: base,
          });
          return;
        }
        if (typeof section.id !== 'string' || section.id.trim().length === 0) {
          diagnostics.push({
            severity: 'error',
            message: 'Section id must be a non-empty string.',
            path: `${base}.id`,
          });
        } else if (sectionIds.has(section.id)) {
          diagnostics.push({
            severity: 'error',
            message: `Duplicate arrangement section id: ${section.id}.`,
            path: `${base}.id`,
          });
        } else {
          sectionIds.add(section.id);
        }

        if (typeof section.name !== 'string' || section.name.trim().length === 0) {
          diagnostics.push({
            severity: 'error',
            message: 'Section name must be a non-empty string.',
            path: `${base}.name`,
          });
        }
        if (typeof section.color !== 'string' || section.color.trim().length === 0) {
          diagnostics.push({
            severity: 'error',
            message: 'Section color must be a non-empty string.',
            path: `${base}.color`,
          });
        }

        checkRange(diagnostics, section.repeats, 1, 4, `${base}.repeats`, 'Section repeats');
        if (isFiniteNumber(section.repeats) && !Number.isInteger(section.repeats)) {
          diagnostics.push({
            severity: 'error',
            message: `Section repeats (${section.repeats}) must be an integer.`,
            path: `${base}.repeats`,
          });
        }

        if (!Array.isArray(section.activeSynthTrackIds)) {
          diagnostics.push({
            severity: 'error',
            message: 'activeSynthTrackIds must be an array.',
            path: `${base}.activeSynthTrackIds`,
          });
        } else {
          section.activeSynthTrackIds.forEach((trackId, tIdx) => {
            if (typeof trackId !== 'string' || trackId.trim().length === 0) {
              diagnostics.push({
                severity: 'error',
                message: 'Active synth track id must be a non-empty string.',
                path: `${base}.activeSynthTrackIds[${tIdx}]`,
              });
            } else if (synthTrackIds.size > 0 && !synthTrackIds.has(trackId)) {
              diagnostics.push({
                severity: 'warning',
                message: `Section "${section.name}" references unknown synth track id "${trackId}".`,
                path: `${base}.activeSynthTrackIds[${tIdx}]`,
              });
            }
          });
        }

        if (!Array.isArray(section.activeDrumTrackIds)) {
          diagnostics.push({
            severity: 'error',
            message: 'activeDrumTrackIds must be an array.',
            path: `${base}.activeDrumTrackIds`,
          });
        } else {
          section.activeDrumTrackIds.forEach((drumId, dIdx) => {
            if (!VALID_DRUM_VOICES.has(drumId)) {
              diagnostics.push({
                severity: 'error',
                message: `Invalid drum voice id in arrangement: ${String(drumId)}.`,
                path: `${base}.activeDrumTrackIds[${dIdx}]`,
              });
            }
          });
        }

        if (section.filterScale !== undefined) {
          checkRange(
            diagnostics,
            section.filterScale,
            0.4,
            1.3,
            `${base}.filterScale`,
            'Section filterScale',
          );
        }
      });
    }
  }

  if (Array.isArray(project.synthTracks) && Array.isArray(project.drumTracks)) {
    const allMuted =
      project.synthTracks.every((t) => t.mute) && project.drumTracks.every((t) => t.mute);
    const anySolo =
      project.synthTracks.some((t) => t.solo) || project.drumTracks.some((t) => t.solo);
    if (allMuted && !anySolo && project.synthTracks.length + project.drumTracks.length > 0) {
      diagnostics.push({
        severity: 'warning',
        message: 'All tracks are muted; output will be silent.',
      });
    }
  }

  return diagnostics;
}
