import type { GameConfigFiles } from './types';

export type GameConfigKey = keyof GameConfigFiles;

/**
 * Where each config file lives: `path` in static data (the preloader files
 * each manifest entry under its key split on `_`, so `pet_character` is
 * `pet.character`), and `file` on disk, as configs/manifest.json lists it.
 */
export const GAME_CONFIG_FILES: Record<GameConfigKey, { path: string; file: string }> = {
  character: { path: 'pet.character', file: 'configs/pet/character/core.json' },
  conditions: { path: 'pet.conditions', file: 'configs/pet/character/conditions.json' },
  effects: { path: 'pet.effects', file: 'configs/pet/character/effects.json' },
  autoActions: { path: 'pet.autoActions', file: 'configs/pet/character/autoActions.json' },
  stats: { path: 'pet.stats', file: 'configs/pet/character/stats.json' },
  commands: { path: 'commands', file: 'configs/system/commands.json' },
  header: { path: 'pet.header', file: 'configs/pet/header/core.json' },
  room: { path: 'pet.room', file: 'configs/pet/room/core.json' },
  dialogue: { path: 'global.dialogue', file: 'configs/global/dialogue/core.json' },
  locale: { path: 'locales.zh-tw', file: 'configs/locales/zh-tw.json' },
};

export const GAME_CONFIG_KEYS = Object.keys(GAME_CONFIG_FILES) as GameConfigKey[];

/** Read `a.b.c` off an object. */
export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>(
    (o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined),
    obj,
  );
}

/** Write `a.b.c` into an object, making the objects on the way. */
export function setPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  const last = keys.pop()!;
  let node = obj;
  for (const k of keys) {
    if (!node[k] || typeof node[k] !== 'object') node[k] = {};
    node = node[k] as Record<string, unknown>;
  }
  node[last] = value;
}

/** The files of `next` that differ from `base`. */
export function changedFiles(base: GameConfigFiles, next: GameConfigFiles): Partial<GameConfigFiles> {
  const out: Partial<GameConfigFiles> = {};
  for (const key of GAME_CONFIG_KEYS) {
    if (JSON.stringify(base[key]) !== JSON.stringify(next[key])) {
      (out as Record<string, unknown>)[key] = next[key];
    }
  }
  return out;
}
