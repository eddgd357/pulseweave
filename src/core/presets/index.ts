import type { SongPreset } from '../types';
import { astralAmbientPreset } from './astralAmbient';
import { berlinTechnoPreset } from './berlinTechno';
import { chiptuneBossPreset } from './chiptuneBoss';
import { cinematicOrchPreset } from './cinematicOrch';
import { cyberAcidPreset } from './cyberAcid';
import { deepHousePreset } from './deepHouse';
import { liquidDnbPreset } from './liquidDnb';
import { lofiChordsPreset } from './lofiChords';
import { midnightSynthwavePreset } from './midnightSynthwave';
import { neonVaporwavePreset } from './neonVaporwave';
import { retroFunkPreset } from './retroFunk';
import { winterMusicBoxPreset } from './winterMusicBox';

export const DEFAULT_PRESET_ID = 'midnight-synthwave';

export const PRESETS: SongPreset[] = [
  midnightSynthwavePreset,
  cyberAcidPreset,
  astralAmbientPreset,
  lofiChordsPreset,
  berlinTechnoPreset,
  chiptuneBossPreset,
  neonVaporwavePreset,
  deepHousePreset,
  cinematicOrchPreset,
  liquidDnbPreset,
  retroFunkPreset,
  winterMusicBoxPreset,
];

export function getPresetById(id: string): SongPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
