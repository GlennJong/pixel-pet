import { describe, it, expect } from 'vitest';
import { groupRows, performanceChoices, portraitChoices } from './rows';

describe('basic editor rows', () => {
  it('lists the groups with what is in them', () => {
    expect(groupRows()[0]).toEqual({ key: 'idle', label: '閒晃', description: '站立、閒置1、閒置2、移動' });
  });

});

describe('portrait labels', () => {
  it('names the known faces 喜/怒/哀 and falls back to the face name', async () => {
    const { portraitLabel } = await import('./catalog');
    expect(['face-normal', 'face-angry', 'face-sad'].map(portraitLabel)).toEqual(['喜', '怒', '哀']);
    expect(portraitLabel('face-shy')).toBe('shy');
    expect(portraitLabel(undefined)).toBe('—');
  });
});

describe('animation choices', () => {
  const all = ['idle-left', 'face-normal', 'walk-left', 'face-sad'];

  it('leaves the faces out of a performance', () => {
    expect(performanceChoices(all, [])).toEqual(['idle-left', 'walk-left']);
  });

  it('keeps a face the performance already has', () => {
    expect(performanceChoices(all, ['face-sad'])).toEqual(['idle-left', 'walk-left', 'face-sad']);
  });

  it('leaves out loops, unless the performance already has one', () => {
    expect(performanceChoices(all, [], ['walk-left'])).toEqual(['idle-left']);
    expect(performanceChoices(all, ['walk-left'], ['walk-left'])).toEqual(['idle-left', 'walk-left']);
  });

  it('offers only the faces as portraits', () => {
    expect(portraitChoices(all)).toEqual(['face-normal', 'face-sad']);
  });
});
