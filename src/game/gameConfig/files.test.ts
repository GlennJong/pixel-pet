import { describe, it, expect } from 'vitest';
import { changedFiles, GAME_CONFIG_FILES, getPath, setPath } from './files';
import { atlasRoles, playbackOf } from './roles';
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

describe('atlas roles', () => {
  it('reads each atlas role off the configs', () => {
    const roles = atlasRoles(shipped);
    expect(roles.get(shipped.character.atlasId)).toBe('character');
    expect(roles.get(shipped.room.atlasId)).toBe('room');
    expect(roles.get(shipped.header.atlasId)).toBe('header');
  });

  it('maps roles to playback rules', () => {
    expect(playbackOf('character')).toBe('finite');
    expect(playbackOf('room')).toBe('loop');
    expect(playbackOf('header')).toBe('free');
    expect(playbackOf(undefined)).toBe('free');
  });
});
