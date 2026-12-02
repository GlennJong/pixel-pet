import Phaser from 'phaser';
import { COLORS, cjkStyle } from '../../constants';
import { ImageItem, SpriteData } from '../../types';
import { spriteAnimKey } from '../../utils/spriteAnimation';
import { previewScale, spriteFrameSize } from '../../utils/spriteFields';

/**
 * A box showing one sprite being edited, as large as the box allows: enlarged
 * by whole numbers when small, shrunk to fit when not (see previewScale).
 *
 * Plays the sprite's preview animation, or rests on its first frame. Does not
 * build the animation — whoever changes the sprite rebuilds it (see
 * rebuildSpriteAnimation) and calls {@link show} again.
 */
export class SpritePreview extends Phaser.GameObjects.Container {
  private boxW: number;
  private boxH: number;
  private readonly image: Phaser.GameObjects.Sprite;
  private readonly placeholder: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    /** Box fill, or null for none (the popup draws its own backdrop). */
    background: number | null = COLORS.PREVIEW_BG,
  ) {
    super(scene, x, y);
    this.boxW = width;
    this.boxH = height;
    if (background !== null) {
      this.add(scene.add.rectangle(0, 0, width, height, background).setOrigin(0, 0));
    }
    this.image = scene.add.sprite(width / 2, height / 2, '__DEFAULT').setVisible(false);
    this.placeholder = scene.add.text(width / 2, height / 2, '', cjkStyle(COLORS.TEXT_LIGHT)).setOrigin(0.5);
    this.add([this.image, this.placeholder]);
  }

  /**
   * Move and resize the box; call {@link show} after, to fit the sprite to it.
   * The fill, if any, keeps its first size: for a box without one (the popup).
   */
  resize(x: number, y: number, width: number, height: number) {
    this.setPosition(x, y);
    this.boxW = width;
    this.boxH = height;
    this.image.setPosition(width / 2, height / 2);
    this.placeholder.setPosition(width / 2, height / 2);
  }

  /**
   * Show `sprite`, or `placeholder` when there is none or it has no frame to
   * draw. `playing` false rests on the first frame.
   */
  show(
    sprite: SpriteData | undefined,
    imageById: ReadonlyMap<string, ImageItem>,
    playing: boolean,
    placeholder = '無影格',
  ) {
    const size = sprite && spriteFrameSize(sprite, imageById);
    const first = sprite?.frames.map((id) => imageById.get(id)).find((img) => img && this.scene.textures.exists(img.textureKey));
    if (!sprite || !size || !first) {
      this.image.stop().setVisible(false);
      this.placeholder.setText(placeholder).setVisible(true);
      return;
    }

    this.placeholder.setVisible(false);
    this.image
      .setScale(previewScale(size.width, size.height, this.boxW, this.boxH))
      .setVisible(true);

    const key = spriteAnimKey(sprite.id);
    if (playing && this.scene.anims.exists(key)) {
      // Already on it: keep playing rather than jump back to the first frame.
      const on = this.image.anims.isPlaying && this.image.anims.currentAnim?.key === key;
      if (!on) this.image.play(key);
    } else {
      this.image.stop().setTexture(first.textureKey);
    }
  }
}
