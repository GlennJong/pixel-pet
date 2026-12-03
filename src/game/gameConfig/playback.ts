import type { GameConfigFiles } from './types';

/**
 * How an animation must repeat follows where the configs use it, not which
 * atlas holds it (docs/game/pet/model.md, Playback rules):
 *
 *   end   a performance part (animationSet): the pet waits for it, so it
 *         must finish (repeat >= 0)
 *   loop  placed once and left showing — room scenery, header icons and
 *         arrow: it must loop (repeat -1)
 *
 * Anything else (portraits, the scene transition, unused animations) has no
 * rule and is left out.
 */
export type PlaybackRule = 'end' | 'loop';

export interface PlaybackUse {
  rule: PlaybackRule;
  /** Where the configs use it, for messages: `eat.default`, `room variant 2`. */
  where: string;
}

/** Every ruled use, by atlas, then by animation prefix. */
export type PlaybackUses = Map<string, Map<string, PlaybackUse[]>>;

export function playbackUses(files: GameConfigFiles): PlaybackUses {
  const uses: PlaybackUses = new Map();
  const add = (atlasId: string, prefix: string | undefined, rule: PlaybackRule, where: string) => {
    if (!prefix) return;
    if (!uses.has(atlasId)) uses.set(atlasId, new Map());
    const byPrefix = uses.get(atlasId)!;
    if (!byPrefix.has(prefix)) byPrefix.set(prefix, []);
    byPrefix.get(prefix)!.push({ rule, where });
  };

  // Performances: a variant's actions lie over the root's, and any of them may
  // play with any of the character's atlases.
  const { character, room, header } = files;
  const atlases = new Set([character.atlasId, ...(character.variants ?? []).map((v) => v.atlasId).filter((a): a is string => !!a)]);
  const performances = [
    ...Object.entries(character.idleActions),
    ...Object.entries(character.actions),
    ...(character.variants ?? []).flatMap((v) => Object.entries(v.actions ?? {})),
  ];
  for (const atlasId of atlases) {
    for (const [name, def] of performances) {
      for (const [branch, seq] of Object.entries(def.animationSet)) {
        for (const p of seq) add(atlasId, p, 'end', `${name}.${branch}`);
      }
    }
  }

  for (const v of room.variants) {
    for (const p of [v.background, v.back, v.front, ...(v.extras ?? []).map((x) => x.animation)]) {
      add(room.atlasId, p, 'loop', `room variant ${v.value}`);
    }
  }

  header.menu.forEach((m, i) => {
    for (const [state, p] of Object.entries(m.animation)) add(header.atlasId, p, 'loop', `menu[${i}].${state}`);
  });
  for (const s of header.stats) {
    add(header.atlasId, s.animation, 'loop', `stat ${s.stat}`);
    for (const t of s.thresholds ?? []) add(header.atlasId, t.animation, 'loop', `stat ${s.stat} ≥ ${t.min}`);
  }
  add(header.atlasId, header.arrow.animation, 'loop', 'arrow');

  return uses;
}

/** The one rule an animation is under; undefined when it has none, or two that clash. */
export function playbackRule(uses: PlaybackUses, atlasId: string, prefix: string): PlaybackRule | undefined {
  const rules = new Set((uses.get(atlasId)?.get(prefix) ?? []).map((u) => u.rule));
  return rules.size === 1 ? [...rules][0] : undefined;
}
