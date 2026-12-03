import { describe, it, expect } from 'vitest';
import { expandEach, paramName, resolveParam } from './params';

describe('params', () => {
  it('names a $ value', () => {
    expect(paramName('$cost')).toBe('cost');
    expect(paramName('cost')).toBeUndefined();
    expect(paramName(5)).toBeUndefined();
  });

  it('resolves a $ value only when the param exists', () => {
    expect(resolveParam('$cost', { cost: 100 })).toBe(100);
    expect(resolveParam('$cost', {})).toBe('$cost');
    expect(resolveParam(7, { cost: 100 })).toBe(7);
  });

  it('expands each row into its own rule, in order, filling when', () => {
    const rules = [
      { action: 'die', when: { hp: { op: '<=', value: 0 } } },
      {
        action: 'buy',
        when: { level: { op: '<', value: '$level' }, coin: { op: '>=', value: '$cost' } },
        each: [{ level: 1, cost: 100 }, { level: 2, cost: 150 }],
      },
    ];
    expect(expandEach(rules)).toEqual([
      { action: 'die', when: { hp: { op: '<=', value: 0 } } },
      { action: 'buy', params: { level: 1, cost: 100 }, when: { level: { op: '<', value: 1 }, coin: { op: '>=', value: 100 } } },
      { action: 'buy', params: { level: 2, cost: 150 }, when: { level: { op: '<', value: 2 }, coin: { op: '>=', value: 150 } } },
    ]);
  });
});
