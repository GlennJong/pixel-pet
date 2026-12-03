import type { GameConfigFiles } from './types';

/**
 * What an atlas is for, read off the configs that use it. The editor needs it
 * to know which playback rule applies (docs/game/pet/model.md, Playback rules).
 */
export type AtlasRole = 'character' | 'room' | 'header' | 'dialogue';

/**
 * How an atlas's animations may repeat:
 *
 *   finite  each ends (repeat >= 0) — a performance waits for it
 *   loop    each loops (repeat -1) — placed once, never awaited
 *   free    no rule
 */
export type Playback = 'finite' | 'loop' | 'free';

export function atlasRoles(files: GameConfigFiles): Map<string, AtlasRole> {
  const roles = new Map<string, AtlasRole>();
  const put = (atlasId: string | undefined, role: AtlasRole) => {
    if (atlasId && !roles.has(atlasId)) roles.set(atlasId, role);
  };
  // Character first: its atlas also holds the portraits, and its rule wins.
  put(files.character.atlasId, 'character');
  for (const v of files.character.variants ?? []) put(v.atlasId, 'character');
  put(files.room.atlasId, 'room');
  put(files.header.atlasId, 'header');
  put(files.header.frame.atlasId, 'header');
  put(files.dialogue.frameKey, 'dialogue');
  return roles;
}

export function playbackOf(role: AtlasRole | undefined): Playback {
  if (role === 'character') return 'finite';
  if (role === 'room') return 'loop';
  return 'free';
}
