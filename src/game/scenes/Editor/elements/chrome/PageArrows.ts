import Phaser from 'phaser';
import { COLORS } from '../../constants';

const ARROW_W = 5;
const ARROW_H = 9;
const PAD = 3;

/**
 * ◀ ▶ at the sides of the screen: Left/Right turns the page. Lit while the
 * thing they turn has focus, dim otherwise, and faint at an end with nothing
 * further that way.
 *
 * Triangles rather than the cursor sprite: crisp at any size and point either way.
 *
 * Events emitted:
 *   'turn' (dir: -1 | 1) – an arrow was clicked
 */
export class PageArrows extends Phaser.GameObjects.Container {
  /** Room each arrow takes at its side, for laying out what sits between them. */
  static readonly SIDE_WIDTH = PAD + ARROW_W + 3;

  private readonly arrows: Phaser.GameObjects.Triangle[];

  /** `y`: the arrows' vertical centre. */
  constructor(scene: Phaser.Scene, width: number, y: number) {
    super(scene, 0, 0);
    this.arrows = ([-1, 1] as const).map((dir) => {
      const x = dir < 0 ? PAD + ARROW_W / 2 : width - PAD - ARROW_W / 2;
      const tip = (dir * ARROW_W) / 2;
      const arrow = scene.add.triangle(x, y, -tip, -ARROW_H / 2, -tip, ARROW_H / 2, tip, 0, COLORS.TEXT)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      arrow.on('pointerdown', () => this.emit('turn', dir));
      return arrow;
    });
    this.add(this.arrows);
  }

  light(lit: boolean, canPrev = true, canNext = true) {
    [canPrev, canNext].forEach((can, i) => this.arrows[i].setAlpha(!can ? 0.15 : lit ? 1 : 0.35));
  }
}
