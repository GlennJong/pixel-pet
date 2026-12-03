import { getStaticData } from '@/game/staticData';
import { GAME_CONFIG_FILES, GAME_CONFIG_KEYS } from './files';
import type { GameConfigFiles } from './types';

/**
 * The game config as the running game loaded it. Returns undefined when any
 * file is missing — the editor launched on its own, without the preloader,
 * has no game config to edit.
 */
export function gameConfigFromStaticData(): GameConfigFiles | undefined {
  const files = Object.fromEntries(GAME_CONFIG_KEYS.map((k) => [k, getStaticData(GAME_CONFIG_FILES[k].path)]));
  return Object.values(files).every((v) => v != null) ? (files as unknown as GameConfigFiles) : undefined;
}
