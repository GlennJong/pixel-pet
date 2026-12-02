import Phaser from 'phaser';
import { ImageItem, SpriteData } from '../types';

/** The preview animation of one sprite being edited. One per sprite, shared by every view of it. */
export const spriteAnimKey = (spriteId: string) => `editor_preview_${spriteId}`;

/**
 * (Re)build a sprite's preview animation from its frames and settings. Call
 * after anything about the sprite changes; returns false when no frame has a
 * texture to show, and the animation is left absent.
 *
 * Anything playing the old animation is stopped first: replacing an animation
 * under a playing sprite leaves it holding frames that may be destroyed.
 */
export function rebuildSpriteAnimation(
  scene: Phaser.Scene,
  sprite: SpriteData,
  imageById: ReadonlyMap<string, ImageItem>,
): boolean {
  removeSpriteAnimation(scene, sprite.id);

  const frames = sprite.frames
    .map((id) => imageById.get(id))
    .filter((img): img is ImageItem => !!img && scene.textures.exists(img.textureKey))
    .map((img) => ({ key: img.textureKey }));
  if (frames.length === 0) return false;

  scene.anims.create({
    key: spriteAnimKey(sprite.id),
    frames,
    frameRate: Math.max(1, sprite.freq),
    repeat: sprite.repeat >= -1 ? sprite.repeat : -1,
    repeatDelay: sprite.repeatDelay > 0 ? sprite.repeatDelay : 0,
  });
  return true;
}

export function removeSpriteAnimation(scene: Phaser.Scene, spriteId: string) {
  const key = spriteAnimKey(spriteId);
  if (!scene.anims.exists(key)) return;
  // Stop every sprite on it, not just ours: the popup and the strip share it.
  scene.children.list.forEach((child) => stopIfPlaying(child, key));
  scene.anims.remove(key);
}

function stopIfPlaying(obj: Phaser.GameObjects.GameObject, key: string) {
  if (obj instanceof Phaser.GameObjects.Sprite) {
    if (obj.anims.currentAnim?.key === key) obj.stop();
  } else if (obj instanceof Phaser.GameObjects.Container) {
    obj.list.forEach((child) => stopIfPlaying(child, key));
  }
}
