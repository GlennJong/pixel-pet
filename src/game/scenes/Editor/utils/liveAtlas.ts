import Phaser from 'phaser';
import type { AtlasLookup } from '@/game/gameConfig';
import { resolveAtlasAnimations } from '@/game/utils/animation';

/**
 * The atlases as the running game has them — the shipped ones with any saved
 * sprite edits on top — in the shape the integrity check reads.
 */
export function liveAtlasLookup(scene: Phaser.Scene): AtlasLookup {
  return (atlasId) => {
    if (!scene.textures.exists(atlasId)) return undefined;
    const animations = resolveAtlasAnimations(atlasId);
    return {
      prefixes: new Set(animations.map((a) => a.prefix)),
      repeats: new Map(animations.map((a) => [a.prefix, a.repeat ?? 0])),
      frames: new Set(scene.textures.get(atlasId).getFrameNames()),
    };
  };
}
