import { describe, it, expect } from 'vitest';
import { findVariant } from '@/game/utils/variant';
import { resolveCharacter } from './resolveCharacter';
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
  variants: [
    { value: 0 },
    { value: 1, atlasId: 'big', actions: { eat: { animationSet: { default: ['eat-big'] } } } },
  ],
};

describe('findVariant', () => {
  const variants = [{ value: 1 }, { value: 2 }, { value: 5 }];

  it('is the variant for an exact value', () => {
    expect(findVariant(variants, 2)).toBe(variants[1]);
  });

  it('is the largest value not above it, between values', () => {
    expect(findVariant(variants, 4)).toBe(variants[1]);
    expect(findVariant(variants, 9)).toBe(variants[2]);
  });

  it('falls back to the first variant below every value', () => {
    expect(findVariant(variants, 0)).toBe(variants[0]);
  });

  it('is undefined without variants', () => {
    expect(findVariant(undefined, 0)).toBeUndefined();
    expect(findVariant([], 0)).toBeUndefined();
  });
});

describe('resolveCharacter', () => {
  it('is the root at a variant that overrides nothing', () => {
    const c = resolveCharacter(config, 0);
    expect(c.atlasId).toBe('root');
    expect(c.actions.eat.animationSet.default).toEqual(['eat']);
    expect(c.animations).toBe(config.animations);
  });

  it("lays the variant's fields over the root's, per key", () => {
    const c = resolveCharacter(config, 1);
    expect(c.atlasId).toBe('big');
    expect(c.actions.eat.animationSet.default).toEqual(['eat-big']);
    expect(c.actions.work.animationSet.default).toEqual(['work']);
    expect(Object.keys(c.idleActions)).toEqual(['stand-left']);
  });

  it('ignores variants without a watch', () => {
    const c = resolveCharacter({ ...config, watch: undefined }, 1);
    expect(c.atlasId).toBe('root');
  });
});
