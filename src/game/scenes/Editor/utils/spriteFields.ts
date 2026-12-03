import type { PlaybackRule } from '@/game/gameConfig/playback';
import { ImageItem, SpriteData } from '../types';

/**
 * What the plays control may offer one sprite, from how the configs use it
 * (gameConfig/playback.ts): `finite` for a performance part, `loop` for
 * scenery and header icons, `free` for anything else.
 */
export type Playback = 'finite' | 'loop' | 'free';

export function playbackFor(rule: PlaybackRule | undefined): Playback {
  return rule === 'end' ? 'finite' : rule === 'loop' ? 'loop' : 'free';
}

/**
 * How a sprite's settings are shown and stepped in the sprite editor — in the
 * player's terms rather than Phaser's. Pure, so the rules are tested without a
 * scene.
 */

/**
 * How long one frame stays up, in seconds, fastest first: the steps the speed
 * control walks. Uneven on purpose — 0.02 s and 0.03 s look as different as
 * 20 s and 30 s, so a handful of steps covers "flicker" to "hold for a minute".
 */
export const FRAME_SECONDS = [0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.3, 0.5, 1, 2, 3, 5, 10, 20, 30, 60] as const;
const FASTEST = FRAME_SECONDS[0];
const SLOWEST = FRAME_SECONDS[FRAME_SECONDS.length - 1];
/** Frames per second, the unit Phaser and animations.json use. */
export const FREQ_MIN = 1 / SLOWEST;
export const FREQ_MAX = 1 / FASTEST;
export const DELAY_MAX = 5000;
export const DELAY_STEP = 50;

/**
 * `repeat` in the order the player steps through it: one play, two… then
 * forever. Phaser counts *extra* plays, so 0 is "once", and -1 loops.
 */
export const REPEAT_STEPS = [0, 1, 2, 3, 4, 5, -1] as const;

export function repeatLabel(repeat: number): string {
  return repeat < 0 ? '循環' : `${repeat + 1}次`;
}

/** The plays a sprite may offer: a performance part must end, so no 循環. */
export function repeatSteps(playback: Playback = 'free'): readonly number[] {
  return playback === 'finite' ? REPEAT_STEPS.filter((r) => r >= 0) : REPEAT_STEPS;
}

export function stepRepeat(value: number, delta: number, playback: Playback = 'free'): number {
  const steps = repeatSteps(playback);
  // A loop on a character atlas counts as once, not as the far end.
  const repeat = conformRepeat(value, playback);
  const at = steps.indexOf(repeat);
  // A value off the list (hand-edited data) steps from the nearest end.
  const from = at >= 0 ? at : repeat < 0 ? steps.length - 1 : 0;
  const next = Math.max(0, Math.min(steps.length - 1, from + Math.sign(delta)));
  return steps[next];
}

/** What a sprite starts with under a rule: once for a performance, looping otherwise. */
export function defaultRepeat(playback: Playback = 'free'): number {
  return playback === 'finite' ? 0 : -1;
}

/** `repeat` brought within the rule: a loop becomes once, or anything a loop. */
export function conformRepeat(repeat: number, playback: Playback = 'free'): number {
  if (playback === 'finite') return repeat < 0 ? 0 : repeat;
  if (playback === 'loop') return -1;
  return repeat;
}

/** A frame rate within the range the editor offers, kept to a sane precision. */
export function clampFreq(freq: number): number {
  if (!Number.isFinite(freq) || freq <= 0) return 8;
  return Number(Math.max(FREQ_MIN, Math.min(FREQ_MAX, freq)).toFixed(6));
}

/**
 * One step faster (`delta` > 0) or slower along {@link FRAME_SECONDS}. A value
 * between steps (8/s is 0.125 s) moves to the next step that way, so the first
 * press never seems to do nothing.
 */
export function stepSpeed(freq: number, delta: number): number {
  const seconds = 1 / clampFreq(freq);
  const eps = 1e-6;
  const next = delta > 0
    ? [...FRAME_SECONDS].reverse().find((s) => s < seconds - eps)
    : FRAME_SECONDS.find((s) => s > seconds + eps);
  return clampFreq(1 / (next ?? seconds));
}

/** Where a speed sits between slowest (0) and fastest (1), on a log scale like the steps. */
export function speedPosition(freq: number): number {
  const seconds = 1 / clampFreq(freq);
  return (Math.log(SLOWEST) - Math.log(seconds)) / (Math.log(SLOWEST) - Math.log(FASTEST));
}

/** "0.1秒", "0.125秒", "60秒" — three figures, so a stored 1/60 reads as 60. */
export function formatFrameSeconds(freq: number): string {
  return `${Number((1 / clampFreq(freq)).toPrecision(3))}秒`;
}

/** A one-frame sprite does not animate: speed and plays have nothing to change. */
export function isStill(sprite: { frames: readonly string[] }): boolean {
  return sprite.frames.length <= 1;
}

export function stepDelay(delay: number, delta: number): number {
  return Math.max(0, Math.min(DELAY_MAX, delay + Math.sign(delta) * DELAY_STEP));
}

/** The pause between plays only exists when there is more than one play. */
export function showsDelay(repeat: number): boolean {
  return repeat !== 0;
}

/** The largest frame of a sprite: what its preview has to make room for. */
export function spriteFrameSize(
  sprite: SpriteData,
  imageById: ReadonlyMap<string, ImageItem>,
): { width: number; height: number } | undefined {
  let width = 0;
  let height = 0;
  for (const id of sprite.frames) {
    const img = imageById.get(id);
    if (!img) continue;
    width = Math.max(width, img.width);
    height = Math.max(height, img.height);
  }
  return width > 0 && height > 0 ? { width, height } : undefined;
}

/**
 * The scale that shows a `w`×`h` image as large as fits in a `boxW`×`boxH` box:
 * a whole number when it can be enlarged — pixel art stays crisp at 2×, 3× —
 * otherwise whatever shrinks it to fit.
 */
export function previewScale(w: number, h: number, boxW: number, boxH: number): number {
  const fit = Math.min(boxW / Math.max(1, w), boxH / Math.max(1, h));
  return fit >= 1 ? Math.floor(fit) : fit;
}

/**
 * How many preview slots of `slot` px fit across `width` with `gap` between
 * them — odd, so the current one sits in the middle, and at most `max`.
 */
export function stripSlotCount(width: number, slot: number, gap: number, max = 5): number {
  let n = Math.floor((width + gap) / (slot + gap));
  n = Math.min(n, max);
  if (n % 2 === 0) n -= 1;
  return Math.max(1, n);
}
