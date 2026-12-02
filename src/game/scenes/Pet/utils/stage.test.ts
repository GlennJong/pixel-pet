import { describe, it, expect } from 'vitest';
import { findStage, resolveCharacter } from './stage';
import type { CharacterConfig } from '../types';

const settings = {
  idlePrefix: 'stand', autoActionDuration: 3000, moveDistance: 24,
  defaultPosition: { x: 0, y: 0, edge: { from: 0, to: 100 } },
};

const config: CharacterConfig = {
  atlasId: 'root',
  settings,
  watch: 'level',
  animations: [{ prefix: 'stand', qty: 1, freq: 1, repeat: 0 } as never],
  idleActions: { 'stand-left': { animationSet: { default: ['stand'] }, priority: 1, direction: 'left' } },
  actions: {
    eat: { animationSet: { default: ['eat'] } },
    work: { animationSet: { default: ['work'] } },
  },
  stages: [
    { value: 0 },
    { value: 1, atlasId: 'big', actions: { eat: { animationSet: { default: ['eat-big'] } } } },
  ],
};

describe('findStage', () => {
  const stages = [{ value: 0 }, { value: 2 }, { value: 5 }];

  it('matches by value, not by position', () => {
    expect(findStage(stages, 2)).toBe(stages[1]);
  });

  it('falls back to the first stage', () => {
    expect(findStage(stages, 3)).toBe(stages[0]);
  });

  it('is undefined without stages', () => {
    expect(findStage(undefined, 0)).toBeUndefined();
  });
});

describe('resolveCharacter', () => {
  it('is the root at a stage that overrides nothing', () => {
    const c = resolveCharacter(config, 0);
    expect(c.atlasId).toBe('root');
    expect(c.actions.eat.animationSet.default).toEqual(['eat']);
    expect(c.animations).toBe(config.animations);
  });

  it("lays the stage's fields over the root's, per key", () => {
    const c = resolveCharacter(config, 1);
    expect(c.atlasId).toBe('big');
    expect(c.actions.eat.animationSet.default).toEqual(['eat-big']);
    expect(c.actions.work.animationSet.default).toEqual(['work']);
    expect(Object.keys(c.idleActions)).toEqual(['stand-left']);
  });

  it('ignores stages without a watch', () => {
    const c = resolveCharacter({ ...config, watch: undefined }, 1);
    expect(c.atlasId).toBe('root');
  });
});
