import { describe, it, expect, beforeAll } from 'vitest';
import { initRuntimeData, setRuntimeData } from '@/game/runtimeData';
import { resolveStateBranch } from './stateBranch';

beforeAll(() => {
  initRuntimeData('pet.condition', 'normal');
  initRuntimeData('pet.level', 0);
});

describe('resolveStateBranch', () => {
  it('uses default when no branch matches', () => {
    setRuntimeData('pet.condition', 'normal');
    expect(resolveStateBranch({ default: ['stand'], 'condition:sleep': ['zzz'] })).toEqual(['stand']);
  });

  it('uses the branch whose state matches', () => {
    setRuntimeData('pet.condition', 'sleep');
    expect(resolveStateBranch({ default: ['stand'], 'condition:sleep': ['zzz'] })).toEqual(['zzz']);
  });

  it('matches a numeric stat by its text', () => {
    setRuntimeData('pet.level', 2);
    expect(resolveStateBranch({ default: 'small', 'level:2': 'big' })).toBe('big');
  });

  it('lets the last matching branch win', () => {
    setRuntimeData('pet.condition', 'sleep');
    setRuntimeData('pet.level', 2);
    expect(resolveStateBranch({ default: 'a', 'condition:sleep': 'b', 'level:2': 'c' })).toBe('c');
    expect(resolveStateBranch({ default: 'a', 'level:2': 'c', 'condition:sleep': 'b' })).toBe('b');
  });

  it('is undefined with nothing to pick', () => {
    setRuntimeData('pet.condition', 'normal');
    expect(resolveStateBranch(undefined)).toBeUndefined();
    expect(resolveStateBranch({ 'condition:sleep': 'b' })).toBeUndefined();
  });
});
