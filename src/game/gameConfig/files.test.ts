import { describe, it, expect } from 'vitest';
import { changedFiles, GAME_CONFIG_FILES, getPath, setPath } from './files';
import { playbackRule, playbackUses } from './playback';
import { loadShippedConfig, readPublicJson } from './shipped.testkit';

const shipped = loadShippedConfig();

describe('config files', () => {
  it('lists every file the manifest loads, at the path the preloader puts it', () => {
    const manifest = readPublicJson('configs/manifest.json') as { key: string; filename: string }[];
    for (const { path, file } of Object.values(GAME_CONFIG_FILES)) {
      const entry = manifest.find((m) => m.filename === file);
      expect(entry?.key.split('_').join('.')).toBe(path);
    }
  });

  it('reports only the files that changed', () => {
    const next = structuredClone(shipped);
    (next.locale.action as Record<string, string>).eat = '好吃';
    expect(Object.keys(changedFiles(shipped, next))).toEqual(['locale']);
    expect(changedFiles(shipped, structuredClone(shipped))).toEqual({});
  });

  it('reads and writes dotted paths', () => {
    const obj: Record<string, unknown> = {};
    setPath(obj, 'locales.zh-tw', { a: 1 });
    expect(getPath(obj, 'locales.zh-tw')).toEqual({ a: 1 });
  });
});

describe('playback by use', () => {
  const uses = playbackUses(shipped);

  it('puts performance parts under end, scenery and header art under loop', () => {
    expect(playbackRule(uses, shipped.character.atlasId, 'eat')).toBe('end');
    expect(playbackRule(uses, shipped.room.atlasId, shipped.room.variants[0].background)).toBe('loop');
    expect(playbackRule(uses, shipped.header.atlasId, shipped.header.arrow.animation)).toBe('loop');
  });

  it('leaves portraits without a rule', () => {
    expect(playbackRule(uses, shipped.character.atlasId, 'face-normal')).toBeUndefined();
  });
});
