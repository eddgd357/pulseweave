import type { SongPreset } from '../types';
import { astralAmbientPreset } from './astralAmbient';
import { berlinTechnoPreset } from './berlinTechno';
import { chiptuneBossPreset } from './chiptuneBoss';
import { cyberAcidPreset } from './cyberAcid';
import { lofiChordsPreset } from './lofiChords';
import { midnightSynthwavePreset } from './midnightSynthwave';

export const DEFAULT_PRESET_ID = 'midnight-synthwave';

export const PRESETS: SongPreset[] = [
  midnightSynthwavePreset,
  cyberAcidPreset,
  astralAmbientPreset,
  lofiChordsPreset,
  berlinTechnoPreset,
  chiptuneBossPreset,
];

export function getPresetById(id: string): SongPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
