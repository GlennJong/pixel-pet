import { describe, it, expect } from 'vitest';
import { filterFromMatchList } from './filterFromMatchList';

const eat = { action: 'eat', matches: { content: ['補充水分'] } };
const blank = { action: 'sleep', matches: {} };
const blankArray = { action: 'sleep', matches: [] as unknown as Record<string, string> };

describe('filterFromMatchList', () => {
  it('matches a command whose conditions all hold', () => {
    expect(filterFromMatchList({ content: '補充水分' }, [eat, blank])).toBe(eat);
  });

  it('never matches a command without conditions', () => {
    expect(filterFromMatchList({ content: 'hello' }, [eat, blank, blankArray])).toBeNull();
  });
});
