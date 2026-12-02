import Phaser from 'phaser';
import { COLORS, TITLE_HEIGHT } from '../../constants';
import { ImageItem, SpriteData } from '../../types';
import { previewScale, spriteFrameSize } from '../../utils/spriteFields';
import { PageArrows } from '../chrome/PageArrows';
import { TitleBar } from '../chrome/TitleBar';
import { SpritePreview } from '../previews/SpritePreview';

/** Above the shared bottom bar (500) and below the host's confirm dialog (900). */
const POPUP_DEPTH = 600;

/**
 * A sprite shown over the whole screen, as large as fits — a small one
 * enlarged to check its pixels, a full-screen one at exactly the size the game
 * draws it. For looking only: the owner moves it between sprites and closes it.
 *
 * Wears the same chrome as the screen it opens from — the title bar, ◀ ▶ at
 * the sides — so it reads as that screen zoomed in, not as another place.
 * The sprite is enlarged into the room between them; one too big to fit there
 * even at 1× (a full-screen background) takes the whole screen instead, at 1×,
 * with the title over it.
 *
 * Lives on the scene, not in the screen's container, so it covers the bottom
 * bar too.
 *
 * Events emitted:
 *   'close'               – clicked
 *   'turn' (dir: -1 | 1)  – an arrow was clicked
 */
export class PreviewPopup extends Phaser.GameObjects.Container {
  private readonly screenW: number;
  private readonly screenH: number;
  private readonly preview: SpritePreview;
  private readonly title: TitleBar;
  private readonly arrows: PageArrows;

  constructor(scene: Phaser.Scene, width: number, height: number) {
    super(scene, 0, 0);
    this.screenW = width;
    this.screenH = height;

    const backdrop = scene.add
      .rectangle(0, 0, width, height, COLORS.BG)
      .setOrigin(0, 0)
      .setInteractive({ cursor: 'pointer' });
    backdrop.on('pointerdown', () => this.emit('close'));

    this.preview = new SpritePreview(scene, 0, 0, width, height, null);
    this.title = new TitleBar(scene, width);
    this.arrows = new PageArrows(scene, width, TITLE_HEIGHT + (height - TITLE_HEIGHT) / 2);
    this.arrows.on('turn', (dir: number) => this.emit('turn', dir));

    this.add([backdrop, this.preview, this.title, this.arrows]);
    this.setDepth(POPUP_DEPTH).setVisible(false);
    scene.add.existing(this);
  }

  get isOpen() { return this.visible; }

  show(
    sprite: SpriteData | undefined,
    imageById: ReadonlyMap<string, ImageItem>,
    title: string,
    position: string,
    canPrev: boolean,
    canNext: boolean,
  ) {
    this.fitBox(sprite, imageById);
    this.preview.show(sprite, imageById, true);
    this.title.set(title, position);
    this.arrows.light(true, canPrev, canNext);
    this.setVisible(true);
  }

  close() {
    this.preview.show(undefined, new Map(), false, '');
    this.setVisible(false);
  }

  /** The room between the chrome, unless the sprite only fits the whole screen. */
  private fitBox(sprite: SpriteData | undefined, imageById: ReadonlyMap<string, ImageItem>) {
    const side = PageArrows.SIDE_WIDTH;
    const inner = { x: side, y: TITLE_HEIGHT, w: this.screenW - side * 2, h: this.screenH - TITLE_HEIGHT };
    const size = sprite && spriteFrameSize(sprite, imageById);
    const fullScreen = size
      && previewScale(size.width, size.height, inner.w, inner.h) < 1
      && previewScale(size.width, size.height, this.screenW, this.screenH) >= 1;
    if (fullScreen) this.preview.resize(0, 0, this.screenW, this.screenH);
    else this.preview.resize(inner.x, inner.y, inner.w, inner.h);
  }
}
