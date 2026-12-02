import Phaser from 'phaser';
import { COLORS, TITLE_HEIGHT, TITLE_PAD_X, cjkStyle, hex } from '../../constants';

/**
 * The line along the top of a screen: what is shown on the left, where it is
 * in its list on the right ("face-sad … 3/18"). Opaque, so whatever scrolls or
 * is drawn underneath passes behind it.
 */
export class TitleBar extends Phaser.GameObjects.Container {
  private readonly left: Phaser.GameObjects.Text;
  private readonly right: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, width: number) {
    super(scene, 0, 0);
    this.left = scene.add.text(TITLE_PAD_X, 2, '', cjkStyle());
    this.right = scene.add.text(width - TITLE_PAD_X, 2, '', cjkStyle(COLORS.TEXT_LIGHT)).setOrigin(1, 0);
    this.add([scene.add.rectangle(0, 0, width, TITLE_HEIGHT, COLORS.BG).setOrigin(0, 0), this.left, this.right]);
  }

  /** The title, and its position in a list. */
  set(title: string, position = '') {
    this.left.setText(title).setColor(hex(COLORS.TEXT));
    this.right.setText(position).setVisible(true);
  }

  /** A passing note in place of the title, dimmed; the position steps aside for it. */
  hint(text: string) {
    this.left.setText(text).setColor(hex(COLORS.TEXT_LIGHT));
    this.right.setVisible(false);
  }
}
