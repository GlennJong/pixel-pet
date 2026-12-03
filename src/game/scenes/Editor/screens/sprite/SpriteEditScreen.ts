import Phaser from 'phaser';
import { createScope, FocusScope, makeFocusable } from '@/game/ui/focus';
import { PageArrows, PreviewPopup, SpritePreview, Stepper, TitleBar } from '../../elements';
import { BUTTON_BAR_HEIGHT, COLORS, TITLE_HEIGHT } from '../../constants';
import { ImageItem, SpriteData } from '../../types';
import { rebuildSpriteAnimation, removeSpriteAnimation } from '../../utils/spriteAnimation';
import {
  formatFrameSeconds,
  Playback,
  isStill,
  repeatLabel,
  showsDelay,
  speedPosition,
  stepDelay,
  stepRepeat,
  stepSpeed,
  stripSlotCount,
} from '../../utils/spriteFields';
import { BaseScreen, NavHost } from '../BaseScreen';

let _spriteIdCounter = 1;

// New sprites get an auto-assigned placeholder prefix; there is no name input.
// Import/preset sprites keep their own prefix. The '-' separator matters: '_' is
// reserved for the frame index, so a prefix must never contain one (a prefix
// 'sprite_1' would export frames named 'sprite_1_1', which no longer parses
// back to a prefix unambiguously).
const DEFAULT_SPRITE = (repeat = -1): SpriteData => {
  const n = _spriteIdCounter++;
  return {
    id: `sprite_${n}`,
    prefix: `sprite-${n}`,
    frames: [],
    freq: 8,
    repeat,
    repeatDelay: 0,
  };
};

const PAD = 3;
const ROW_H = 14;
const ROW_GAP = 2;
/** Room is kept for every row, so the strip does not jump when 間隔 appears. */
const MAX_ROWS = 4;
const STRIP_GAP = 4;
/** Past this a preview only gets emptier; the popup is for seeing it large. */
const SLOT_MAX = 72;
const NEIGHBOUR_ALPHA = 0.4;

type Field = 'frames' | 'freq' | 'repeat' | 'delay';
const FIELDS: Field[] = ['frames', 'freq', 'repeat', 'delay'];
const FIELD_LABEL: Record<Field, string> = { frames: '影格', freq: '速度', repeat: '播放', delay: '間隔' };
/** Arrows on the rows stepped with ◀/▶; 影格 is opened, 速度 draws a bar. */
const FIELD_ARROWS: Record<Field, boolean> = { frames: false, freq: false, repeat: true, delay: true };
/**
 * Greyed out on a one-frame sprite: nothing animates, so speed and plays have
 * nothing to change. The stored values are kept, not reset.
 */
const STILL_DISABLED: Field[] = ['freq', 'repeat', 'delay'];
const DISABLED_ALPHA = 0.4;
/**
 * What looping changes beyond the count: a looping part never finishes, so a
 * performance moves straight on to its next part (Character.playAnimation).
 */
const LOOP_HINT = '循環：播不完，演出中會被跳過';
/** Why a performance part offers no 循環, and why scenery offers nothing else. */
const RULE_HINT: Record<Playback, string | undefined> = {
  finite: '用於演出：必須播完，不能循環',
  loop: '用於佈景或圖示：固定循環',
  free: undefined,
};
/**
 * `repeatDelay` stays in the data but is not offered: too fine a control for
 * the basic editor (docs/game/editor/roadmap.md, B1).
 */
const HIDDEN_FIELDS: Field[] = ['delay'];

/**
 * S2 – SpriteEditScreen
 *
 * Every sprite of the project on one screen, one at a time:
 *
 *    ◀  [prev]  [current]  [next]  ▶      ← strip: ◀/▶ turns; past the last
 *    ▓影格     4 張       ▶▓                 is a ＋ slot that adds a sprite
 *     速度   慢 ━━●━━ 快                   ← form: ↑/↓ picks a row, ◀/▶ changes it
 *     播放   < 循環 >
 *     間隔   < 200ms >                     ← only when it plays more than once
 *
 * Enter on the strip opens the current sprite in a {@link PreviewPopup}, as
 * large as the screen allows — the only place a full-screen animation can be
 * seen at its real size. Enter on 影格 opens the frame selector.
 *
 * Holds the project's sprites while it is open; the scene reads them back with
 * {@link collectSprites}. 新增 / 複製 / 刪除 are the bottom bar's (see registry)
 * and act on the current sprite; 新增 is also the strip's ＋ slot.
 *
 * Events emitted:
 *   'back'                                     – Escape
 *   'go-to-frames' ({ spriteId, currentFrames })
 */
export class SpriteEditScreen extends BaseScreen {
  private readonly sprites: SpriteData[];
  private images: ImageItem[];
  private imageById = new Map<string, ImageItem>();

  /** Index into `sprites`; `sprites.length` is the ＋ slot. */
  private current = 0;
  /** Index into {@link activeFields}. */
  private row = 0;
  private stripFocused = false;
  private formFocused = false;

  private readonly stripRect: Phaser.Geom.Rectangle;
  private readonly formRect: Phaser.Geom.Rectangle;
  private readonly title: TitleBar;
  private readonly slots: { preview: SpritePreview; offset: number }[] = [];
  private readonly slotFrame: Phaser.GameObjects.Graphics;
  private readonly slotSize: number;
  private readonly arrows: PageArrows;
  private readonly rows: Record<Field, Stepper>;
  private readonly popup: PreviewPopup;
  private readonly popupScope: FocusScope;

  constructor(
    scene: Phaser.Scene,
    width: number,
    height: number,
    images: ImageItem[],
    sprites: SpriteData[],
    navHost: NavHost,
    /** What the plays control may offer a sprite, by its prefix (how the configs use it). */
    private readonly playbackOf: (prefix: string) => Playback = () => 'free',
    /** What a new sprite's plays start at. */
    private readonly newRepeat = -1,
  ) {
    super(scene);
    this.sprites = sprites.map((s) => ({ ...s, frames: [...s.frames] }));
    this.images = images;
    this.indexImages();
    this.sprites.forEach((s) => rebuildSpriteAnimation(scene, s, this.imageById));

    this.addBackground(width, height);
    this.title = new TitleBar(scene, width);
    this.add(this.title);

    // ── Strip ────────────────────────────────────────────────────────────────
    const formH = MAX_ROWS * (ROW_H + ROW_GAP);
    const stripH = height - BUTTON_BAR_HEIGHT - TITLE_HEIGHT - formH - STRIP_GAP;
    this.stripRect = new Phaser.Geom.Rectangle(0, TITLE_HEIGHT, width, stripH);
    const usableW = width - PageArrows.SIDE_WIDTH * 2;
    this.slotSize = Math.max(8, Math.min(stripH, SLOT_MAX, usableW));
    const count = stripSlotCount(usableW, this.slotSize, STRIP_GAP);
    const half = Math.floor(count / 2);
    const cx = width / 2;
    for (let offset = -half; offset <= half; offset += 1) {
      const x = Math.round(cx - this.slotSize / 2 + offset * (this.slotSize + STRIP_GAP));
      const y = Math.round(TITLE_HEIGHT + (stripH - this.slotSize) / 2);
      const preview = new SpritePreview(scene, x, y, this.slotSize, this.slotSize);
      preview.setInteractive(new Phaser.Geom.Rectangle(0, 0, this.slotSize, this.slotSize), Phaser.Geom.Rectangle.Contains);
      preview.on('pointerdown', () => {
        this.router.focusId('strip');
        if (offset === 0) this.activateStrip();
        else this.turn(offset);
      });
      this.add(preview);
      this.slots.push({ preview, offset });
    }
    this.slotFrame = scene.add.graphics();
    this.add(this.slotFrame);

    this.arrows = new PageArrows(scene, width, TITLE_HEIGHT + stripH / 2);
    this.arrows.on('turn', (dir: number) => { this.router.focusId('strip'); this.turn(dir); });
    this.add(this.arrows);

    // ── Form ─────────────────────────────────────────────────────────────────
    const formY = TITLE_HEIGHT + stripH + STRIP_GAP;
    this.formRect = new Phaser.Geom.Rectangle(0, formY, width, formH);
    const rowW = width - PAD * 2;
    this.rows = {} as Record<Field, Stepper>;
    FIELDS.forEach((field, i) => {
      const row = new Stepper(scene, PAD, formY + i * (ROW_H + ROW_GAP), rowW, ROW_H, FIELD_LABEL[field], FIELD_ARROWS[field]);
      row.setInteractive(new Phaser.Geom.Rectangle(0, 0, rowW, ROW_H), Phaser.Geom.Rectangle.Contains);
      row.on('pointerdown', () => {
        const at = this.activeFields().indexOf(field);
        if (at < 0) return;
        this.row = at;
        this.router.focusId('form');
        if (field === 'frames') this.activateRow();
      });
      this.add(row);
      this.rows[field] = row;
    });

    // ── Popup ────────────────────────────────────────────────────────────────
    this.popup = new PreviewPopup(scene, width, height);
    this.popup.on('close', () => this.closePopup());
    this.popup.on('turn', (dir: number) => this.turnPopup(dir));
    this.popupScope = this.buildPopupScope(width, height);

    this.setupFocus(navHost);
    this.listen();
    this.redraw();
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  collectSprites(): SpriteData[] {
    return this.sprites.map((s) => ({ ...s, frames: [...s.frames] }));
  }

  /** The sprite under the strip's cursor; undefined on the ＋ slot. */
  get currentSprite(): SpriteData | undefined {
    return this.sprites[this.current];
  }

  /**
   * Swap in a new image pool. The frame selector can delete images while this
   * screen is parked underneath it; frames whose image is gone are dropped, and
   * every animation is rebuilt — the old ones hold the destroyed textures.
   */
  setImages(images: ImageItem[]) {
    this.images = images;
    this.indexImages();
    this.sprites.forEach((s) => {
      s.frames = s.frames.filter((id) => this.imageById.has(id));
      rebuildSpriteAnimation(this.scene, s, this.imageById);
    });
    this.redraw();
  }

  /** The frame selector's answer, for the sprite it was opened from. */
  applyFrames(spriteId: string, frameIds: string[]) {
    const sprite = this.sprites.find((s) => s.id === spriteId);
    if (!sprite) return;
    sprite.frames = [...frameIds];
    this.changed(sprite);
  }

  /** A new, empty sprite right after the current one — at the end, from the ＋ slot. */
  addSprite() {
    const sprite = DEFAULT_SPRITE(this.newRepeat);
    const at = this.currentSprite ? this.current + 1 : this.sprites.length;
    this.sprites.splice(at, 0, sprite);
    this.current = at;
    this.changed(sprite);
  }

  /** Duplicate the current sprite's settings into a new one right after it. */
  copyCurrent() {
    const src = this.currentSprite;
    if (!src) return;
    const copy: SpriteData = {
      ...DEFAULT_SPRITE(src.repeat),
      frames: [...src.frames],
      freq: src.freq,
      repeat: src.repeat,
      repeatDelay: src.repeatDelay,
    };
    this.sprites.splice(this.current + 1, 0, copy);
    this.current += 1;
    this.changed(copy);
  }

  deleteCurrent() {
    const sprite = this.currentSprite;
    if (!sprite) return;
    removeSpriteAnimation(this.scene, sprite.id);
    this.sprites.splice(this.current, 1);
    // The next one slides into place; after the last, the ＋ slot.
    this.current = Math.min(this.current, this.sprites.length);
    this.clampRow();
    this.router.refreshAvailability();
    this.redraw();
  }

  destroy(fromScene?: boolean) {
    this.popup.destroy();
    this.sprites.forEach((s) => removeSpriteAnimation(this.scene, s.id));
    super.destroy(fromScene);
  }

  // ── Strip ──────────────────────────────────────────────────────────────────

  /** Stops at both ends: the ＋ slot comes after the last sprite, not before the first. */
  private turn(delta: number) {
    const next = Phaser.Math.Clamp(this.current + delta, 0, this.sprites.length);
    if (next === this.current) return;
    this.current = next;
    this.clampRow();
    this.redraw();
  }

  private activateStrip() {
    if (this.currentSprite) this.openPopup();
    else this.addSprite();
  }

  // ── Form ───────────────────────────────────────────────────────────────────

  /** The rows the cursor can reach: shown, and not greyed out. */
  private activeFields(): Field[] {
    const sprite = this.currentSprite;
    return this.visibleFields().filter((f) => {
      if (sprite && isStill(sprite) && STILL_DISABLED.includes(f)) return false;
      // Scenery and icons always loop: shown, greyed, nothing to choose.
      return !(f === 'repeat' && sprite && this.playbackOf(sprite.prefix) === 'loop');
    });
  }

  private visibleFields(): Field[] {
    const sprite = this.currentSprite;
    return FIELDS.filter((f) => {
      if (HIDDEN_FIELDS.includes(f)) return false;
      return f !== 'delay' || (sprite !== undefined && showsDelay(sprite.repeat));
    });
  }

  private clampRow() {
    this.row = Phaser.Math.Clamp(this.row, 0, this.activeFields().length - 1);
  }

  private adjust(delta: number) {
    const sprite = this.currentSprite;
    const field = this.activeFields()[this.row];
    if (!sprite || !field) return;
    if (field === 'freq') sprite.freq = stepSpeed(sprite.freq, delta);
    else if (field === 'repeat') sprite.repeat = stepRepeat(sprite.repeat, delta, this.playbackOf(sprite.prefix));
    else if (field === 'delay') sprite.repeatDelay = stepDelay(sprite.repeatDelay, delta);
    else return;
    // Stepping 次數 down to 1次 hides 間隔, which may be the row under the cursor.
    this.clampRow();
    this.changed(sprite);
  }

  private activateRow() {
    const sprite = this.currentSprite;
    if (!sprite || this.activeFields()[this.row] !== 'frames') return;
    this.emit('go-to-frames', { spriteId: sprite.id, currentFrames: [...sprite.frames] });
  }

  // ── Popup ──────────────────────────────────────────────────────────────────

  private openPopup() {
    this.showPopup();
    this.router.pushModal(this.popupScope);
  }

  private showPopup() {
    const sprite = this.currentSprite;
    if (!sprite) return;
    const n = this.sprites.length;
    this.popup.show(sprite, this.imageById, sprite.prefix, `${this.current + 1}/${n}`, this.current > 0, this.current < n - 1);
  }

  /** Through the sprites at full size; the ＋ slot has nothing to show, so it stops short of it. */
  private turnPopup(delta: number) {
    const next = Phaser.Math.Clamp(this.current + delta, 0, this.sprites.length - 1);
    if (next === this.current) return;
    this.current = next;
    this.clampRow();
    this.showPopup();
    this.redraw();
  }

  private closePopup() {
    if (!this.popup.isOpen) return;
    this.popup.close();
    this.router.popModal();
    this.redraw();
  }

  private buildPopupScope(width: number, height: number): FocusScope {
    const view = makeFocusable({
      id: 'popup',
      object: { getBounds: () => new Phaser.Geom.Rectangle(0, 0, width, height) },
      onFocus: () => undefined,
      onBlur: () => undefined,
      onSelect: () => this.closePopup(),
      handleKey: (code) => {
        if (code !== 'Enter') return false;
        this.closePopup();
        return true;
      },
      // ◀/▶ turns; nothing else moves.
      handleDirection: (dir) => {
        if (dir === 'LEFT' || dir === 'RIGHT') this.turnPopup(dir === 'RIGHT' ? 1 : -1);
        return true;
      },
    });
    return createScope({
      id: 'sprite-popup',
      members: () => [view],
      onCancel: () => this.closePopup(),
    });
  }

  // ── Focus ──────────────────────────────────────────────────────────────────

  private setupFocus(navHost: NavHost) {
    const strip = makeFocusable({
      id: 'strip',
      object: { getBounds: () => this.stripRect },
      onFocus: () => { this.stripFocused = true; this.redraw(); },
      onBlur: () => { this.stripFocused = false; this.redraw(); },
      onSelect: () => this.activateStrip(),
      handleDirection: (dir) => {
        if (dir === 'LEFT') { this.turn(-1); return true; }
        if (dir === 'RIGHT') { this.turn(1); return true; }
        return false;
      },
    });

    const form = makeFocusable({
      id: 'form',
      object: { getBounds: () => this.formRect },
      // Nothing to set on the ＋ slot.
      isEnabled: () => this.currentSprite !== undefined,
      onFocus: (from) => {
        this.formFocused = true;
        if (from === 'UP') this.row = this.activeFields().length - 1;
        else if (from === 'DOWN') this.row = 0;
        this.redraw();
      },
      onBlur: () => { this.formFocused = false; this.redraw(); },
      onSelect: () => this.activateRow(),
      handleDirection: (dir) => {
        if (dir === 'LEFT' || dir === 'RIGHT') { this.adjust(dir === 'RIGHT' ? 1 : -1); return true; }
        const next = this.row + (dir === 'DOWN' ? 1 : -1);
        if (next < 0 || next >= this.activeFields().length) return false;
        this.row = next;
        this.redraw();
        return true;
      },
    });

    this.mountContent({
      id: 'sprite-edit',
      content: [strip, form],
      navHost,
      onCancel: () => this.emit('back'),
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private indexImages() {
    this.imageById = new Map(this.images.map((img) => [img.id, img]));
  }

  /** A sprite's settings changed: rebuild what plays it and show the result. */
  private changed(sprite: SpriteData) {
    rebuildSpriteAnimation(this.scene, sprite, this.imageById);
    // Its rows may have changed: down to one frame greys out all but 影格.
    this.clampRow();
    this.redraw();
  }

  private redraw() {
    const sprite = this.currentSprite;
    const n = this.sprites.length;

    const visible = this.visibleFields();
    // The title is the sprite's name — except while 循環 is being set, when it
    // says what looping does, since the value alone cannot.
    const active = this.activeFields();
    const onRepeat = sprite && this.formFocused && active[this.row] === 'repeat';
    const hint = onRepeat ? RULE_HINT[this.playbackOf(sprite.prefix)] ?? (sprite.repeat < 0 ? LOOP_HINT : undefined) : undefined;
    if (hint) this.title.hint(hint);
    else this.title.set(sprite ? sprite.prefix : '新增動畫', sprite ? `${this.current + 1}/${n}` : `${n}`);

    for (const { preview, offset } of this.slots) {
      const index = this.current + offset;
      if (index < 0 || index > n) { preview.setVisible(false); continue; }
      preview.setVisible(true).setAlpha(offset === 0 ? 1 : NEIGHBOUR_ALPHA);
      // Only the current one moves, so it is the one the eye goes to.
      preview.show(this.sprites[index], this.imageById, offset === 0, index === n ? '＋新增' : '無影格');
    }

    const center = this.slots.find((s) => s.offset === 0)!.preview;
    this.slotFrame.clear();
    this.slotFrame.lineStyle(1, this.stripFocused ? COLORS.CARD_FOCUSED_BORDER : COLORS.INPUT_BORDER_DEFAULT, 1);
    this.slotFrame.strokeRect(center.x - 0.5, center.y - 0.5, this.slotSize + 1, this.slotSize + 1);
    this.arrows.light(this.stripFocused, this.current > 0, this.current < n);

    for (const field of FIELDS) {
      const row = this.rows[field];
      row.setVisible(visible.includes(field));
      row.setFocused(this.formFocused && active[this.row] === field);
      row.setAlpha(sprite && active.includes(field) ? 1 : DISABLED_ALPHA);
      if (sprite && field === 'freq') row.setRange(speedPosition(sprite.freq), formatFrameSeconds(sprite.freq), '慢', '快');
      else row.setValue(sprite ? fieldValue(sprite, field) : '—');
    }
  }
}

/** A row's value as text. 速度 is drawn as a bar instead (see redraw). */
function fieldValue(sprite: SpriteData, field: Field): string {
  switch (field) {
    case 'frames': return `${sprite.frames.length} 張  ▶`;
    case 'repeat': return repeatLabel(sprite.repeat);
    case 'delay': return `${sprite.repeatDelay}ms`;
    case 'freq': return formatFrameSeconds(sprite.freq);
  }
}
