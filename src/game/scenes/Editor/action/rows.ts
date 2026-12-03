import type { OptionMenuItem } from '../elements';
import { CATALOG, CatalogGroup, CatalogItem, isPortrait } from './catalog';

/**
 * What the basic editor's lists show, computed from the catalog. Pure, so the
 * rows can be tested without a scene; the registry decides what choosing a
 * row does.
 */

export function findGroup(id: string): CatalogGroup | undefined {
  return CATALOG.find((g) => g.id === id);
}

export function findItem(groupId: string, index: number): CatalogItem | undefined {
  return findGroup(groupId)?.items[index];
}

export function groupRows(): OptionMenuItem[] {
  return CATALOG.map((g) => ({
    key: g.id,
    label: g.label,
    description: g.items.map((i) => i.label).join('、'),
  }));
}

/**
 * What a performance can be made of: the atlas's animations, without its
 * portraits — a face is shown in the dialogue box, not played by the pet —
 * and without loops, which a performance would skip (gameConfig/playback.ts).
 * A part already in `current` stays, so confirming never drops a part the
 * user did not untick.
 */
export function performanceChoices(
  animations: readonly string[],
  current: readonly string[],
  loops: readonly string[] = [],
): string[] {
  return animations.filter((a) => current.includes(a) || (!isPortrait(a) && !loops.includes(a)));
}

/** The portraits a speaker's face is picked from. */
export function portraitChoices(animations: readonly string[]): string[] {
  return animations.filter(isPortrait);
}
