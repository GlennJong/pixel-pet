import { describe, it, expect } from 'vitest';
import { applyConfigOverlay } from './configOverlay';

describe('applyConfigOverlay', () => {
  it('replaces each saved file at its path and leaves the rest', () => {
    const config: Record<string, unknown> = {
      pet: { character: { old: true }, room: { keep: true } },
      locales: { 'zh-tw': { a: 'x' } },
    };
    applyConfigOverlay(config, {
      character: { atlasId: 'new' } as never,
      locale: { a: 'y' },
    });
    expect(config).toEqual({
      pet: { character: { atlasId: 'new' }, room: { keep: true } },
      locales: { 'zh-tw': { a: 'y' } },
    });
  });
});
