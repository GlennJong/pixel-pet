import Phaser from 'phaser';
import { COLORS, cjkStyle, hex } from '../../constants';

/**
 * One labelled row of a form:
 *
 *   生命      < +10 >     arrows: the value changes with ◀/▶
 *   演出  eat ▸ work      no arrows: Enter opens it elsewhere
 *   速度  慢 ━━●━━ 快     a range (setRange): where the value sits, not
 *                         what it is — the number shows only while focused
 *
 * Shows a value; does not own it. The owner applies the change and calls
 * {@link setValue}, so the shown value is always the stored one.
 */
export class Stepper extends Phaser.GameObjects.Container {
  private readonly labelText: Phaser.GameObjects.Text;
  private readonly valueText: Phaser.GameObjects.Text;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly rowW: number;
  private readonly rowH: number;
  private readonly arrows: boolean;
  /** Set by setRange: draw a bar instead of the value text. */
  private range?: { position: number; text: string; low: string; high: string };
  private rangeBar?: Phaser.GameObjects.Graphics;
  private rangeLow?: Phaser.GameObjects.Text;
  private rangeHigh?: Phaser.GameObjects.Text;
  private focused = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    arrows = true,
  ) {
    super(scene, x, y);
    this.rowW = width;
    this.rowH = height;
    this.arrows = arrows;
    const style = cjkStyle();
    this.bg = scene.add.rectangle(0, 0, width, height, COLORS.CARD_BG).setOrigin(0, 0);
    this.labelText = scene.add.text(2, height / 2, label, style).setOrigin(0, 0.5);
    this.valueText = scene.add.text(width - 2, height / 2, '', style).setOrigin(1, 0.5);
    this.add([this.bg, this.labelText, this.valueText]);
  }

  setValue(text: string) {
    this.range = undefined;
    this.drawRange();
    const wrap = (s: string) => (this.arrows ? `< ${s} >` : s);
    // Whatever is left of the row after the label; a value that does not fit
    // is cut short rather than drawn over its label.
    const room = this.rowW - this.labelText.width - 10;
    let shown = text;
    this.valueText.setText(wrap(shown));
    while (this.valueText.width > room && shown.length > 1) {
      shown = shown.slice(0, -1);
      this.valueText.setText(wrap(`${shown}…`));
    }
  }

  /**
   * Show the value as a position on a bar, 0 at the `low` end, 1 at `high`.
   * While focused the end labels give way to `text`, the exact value, for
   * whoever is adjusting it.
   */
  setRange(position: number, text: string, low: string, high: string) {
    this.range = { position: Phaser.Math.Clamp(position, 0, 1), text, low, high };
    this.drawRange();
  }

  setFocused(on: boolean) {
    this.focused = on;
    this.bg.setFillStyle(on ? COLORS.BUTTON_FOCUSED_BG : COLORS.CARD_BG);
    const color = hex(on ? COLORS.TEXT_BUTTON : COLORS.TEXT);
    this.labelText.setColor(color);
    this.valueText.setColor(color);
    this.rangeLow?.setColor(color);
    this.rangeHigh?.setColor(color);
    this.drawRange();
  }

  private drawRange() {
    const range = this.range;
    this.valueText.setVisible(!range || this.focused);
    if (!range) {
      this.rangeBar?.clear();
      this.rangeLow?.setVisible(false);
      this.rangeHigh?.setVisible(false);
      return;
    }
    if (!this.rangeBar) {
      const style = cjkStyle();
      this.rangeBar = this.scene.add.graphics();
      this.rangeLow = this.scene.add.text(0, this.rowH / 2, '', style).setOrigin(0, 0.5);
      this.rangeHigh = this.scene.add.text(this.rowW - 2, this.rowH / 2, '', style).setOrigin(1, 0.5);
      this.add([this.rangeBar, this.rangeLow, this.rangeHigh]);
      this.setFocused(this.focused);
      return; // setFocused draws again, with the labels coloured
    }

    // Unfocused: 慢 ━━●━━ 快.  Focused: ━━●━━  0.1秒.
    const start = this.labelText.width + 8;
    let left = start;
    let right = this.rowW - 2;
    this.rangeLow!.setVisible(!this.focused).setText(range.low).setX(start);
    this.rangeHigh!.setVisible(!this.focused).setText(range.high);
    if (this.focused) {
      this.valueText.setText(range.text);
      right -= this.valueText.width + 4;
    } else {
      left += this.rangeLow!.width + 3;
      right -= this.rangeHigh!.width + 3;
    }

    const on = this.focused;
    const y = Math.round(this.rowH / 2);
    const x = Math.round(left + (right - left) * range.position);
    this.rangeBar.clear();
    this.rangeBar.fillStyle(on ? COLORS.TEXT_BUTTON : COLORS.SLIDER_TRACK, 1);
    this.rangeBar.fillRect(left, y, Math.max(1, right - left), 1);
    this.rangeBar.fillStyle(on ? COLORS.TEXT_BUTTON : COLORS.SLIDER_THUMB, 1);
    this.rangeBar.fillRect(x - 1, y - 3, 3, 7);
  }
}
