import { describe, it, expect } from 'vitest';
import {
  clampFreq,
  formatFrameSeconds,
  isStill,
  previewScale,
  repeatLabel,
  showsDelay,
  spriteFrameSize,
  speedPosition,
  stepDelay,
  stepRepeat,
  stepSpeed,
  stripSlotCount, conformRepeat, defaultRepeat, repeatSteps } from './spriteFields';
import type { ImageItem, SpriteData } from '../types';

const img = (id: string, width: number, height: number): ImageItem =>
  ({ id, fileName: `${id}.png`, textureKey: id, width, height });

const sprite = (frames: string[]): SpriteData =>
  ({ id: 's', prefix: 's', frames, freq: 8, repeat: -1, repeatDelay: 0 });

describe('repeat', () => {
  it('reads as plays, not extra plays', () => {
    expect(repeatLabel(0)).toBe('1次');
    expect(repeatLabel(1)).toBe('2次');
    expect(repeatLabel(-1)).toBe('循環');
  });

  it('steps once → six times → loop, and stops at the ends', () => {
    expect(stepRepeat(0, 1)).toBe(1);
    expect(stepRepeat(5, 1)).toBe(-1);
    expect(stepRepeat(-1, 1)).toBe(-1);
    expect(stepRepeat(-1, -1)).toBe(5);
    expect(stepRepeat(0, -1)).toBe(0);
  });

  it('steps a value off the list from the nearest end', () => {
    expect(stepRepeat(9, -1)).toBe(0);
    expect(stepRepeat(-3, -1)).toBe(5);
  });
});

describe('speed and delay', () => {
  it('steps speed by time per frame, from flicker to a minute', () => {
    expect(stepSpeed(10, 1)).toBe(clampFreq(1 / 0.08)); // 0.1 s → 0.08 s
    expect(stepSpeed(10, -1)).toBe(clampFreq(1 / 0.15));
    expect(stepSpeed(1 / 60, -1)).toBe(clampFreq(1 / 60)); // slowest stays
    expect(stepSpeed(50, 1)).toBe(50);                     // fastest stays
  });

  it('moves a speed between steps to the next step that way', () => {
    // 8/s is 0.125 s: faster → 0.1 s, slower → 0.15 s.
    expect(stepSpeed(8, 1)).toBe(10);
    expect(stepSpeed(8, -1)).toBe(clampFreq(1 / 0.15));
  });

  it('places speed on the slow → fast bar and reads it in seconds', () => {
    expect(speedPosition(1 / 60)).toBeCloseTo(0);
    expect(speedPosition(50)).toBeCloseTo(1);
    expect(formatFrameSeconds(8)).toBe('0.125秒');
    expect(formatFrameSeconds(1 / 20)).toBe('20秒');
    expect(formatFrameSeconds(1 / 60)).toBe('60秒');
  });

  it('keeps imported rates in range', () => {
    expect(clampFreq(0)).toBe(8);
    expect(clampFreq(1000)).toBe(50);
    expect(clampFreq(1 / 3)).toBe(0.333333);
  });

  it('steps delay by 50 within 0–5000', () => {
    expect(stepDelay(0, -1)).toBe(0);
    expect(stepDelay(0, 1)).toBe(50);
    expect(stepDelay(5000, 1)).toBe(5000);
  });

  it('only shows the delay when there is more than one play', () => {
    expect(showsDelay(0)).toBe(false);
    expect(showsDelay(1)).toBe(true);
    expect(showsDelay(-1)).toBe(true);
  });
});

describe('still sprites', () => {
  it('is still with one frame or none', () => {
    expect(isStill(sprite(['a']))).toBe(true);
    expect(isStill(sprite([]))).toBe(true);
    expect(isStill(sprite(['a', 'b']))).toBe(false);
  });
});

describe('preview sizing', () => {
  it('enlarges by whole numbers', () => {
    expect(previewScale(11, 11, 40, 40)).toBe(3);
    expect(previewScale(36, 36, 40, 40)).toBe(1);
    expect(previewScale(36, 36, 144, 144)).toBe(4);
  });

  it('shrinks what does not fit', () => {
    expect(previewScale(160, 144, 160, 144)).toBe(1);
    expect(previewScale(160, 144, 40, 40)).toBeCloseTo(0.25);
  });

  it('sizes a sprite by its largest frame, ignoring missing images', () => {
    const byId = new Map([['a', img('a', 36, 36)], ['b', img('b', 32, 40)]]);
    expect(spriteFrameSize(sprite(['a', 'b', 'gone']), byId)).toEqual({ width: 36, height: 40 });
    expect(spriteFrameSize(sprite(['gone']), byId)).toBeUndefined();
  });

  it('fits an odd number of slots so the current one is centred', () => {
    expect(stripSlotCount(138, 40, 4)).toBe(3);
    expect(stripSlotCount(300, 40, 4)).toBe(5);
    expect(stripSlotCount(40, 72, 4)).toBe(1);
  });
});

describe('playback rules', () => {
  it('never offers 循環 on a character atlas', () => {
    expect(repeatSteps('finite')).not.toContain(-1);
    expect(stepRepeat(5, 1, 'finite')).toBe(5);
    expect(stepRepeat(-1, -1, 'finite')).toBe(0);
    expect(stepRepeat(5, 1, 'free')).toBe(-1);
  });

  it('starts a new sprite once on a character atlas, looping elsewhere', () => {
    expect(defaultRepeat('finite')).toBe(0);
    expect(defaultRepeat('loop')).toBe(-1);
    expect(defaultRepeat('free')).toBe(-1);
  });

  it('conforms a repeat to the rule', () => {
    expect(conformRepeat(-1, 'finite')).toBe(0);
    expect(conformRepeat(2, 'finite')).toBe(2);
    expect(conformRepeat(0, 'loop')).toBe(-1);
    expect(conformRepeat(-1, 'free')).toBe(-1);
    expect(conformRepeat(3, 'free')).toBe(3);
  });
});
