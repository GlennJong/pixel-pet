import { getStaticData } from "@/game/staticData";
import { resolveAtlasAnimations } from "@/game/utils/animation";
import { findVariant, watchedValue } from "@/game/utils/variant";
import { PET_STATIC_KEYS } from "../constants";
import type {
  ActionMap,
  AnimationItem,
  CharacterConfig,
  IdleActionMap,
} from "../types";

/** The character as it is at one variant: the variant's fields over the root's. */
export interface ResolvedCharacter {
  atlasId: string;
  animations: AnimationItem[];
  idleActions: IdleActionMap;
  actions: ActionMap;
}

/**
 * The character at `value` — by default, at the watched value now.
 *
 *   atlasId      the variant's, else the root's
 *   animations   the variant's, else the atlas's animations.json, else the root's
 *   idleActions  root merged with the variant's, the variant winning per key
 *   actions      the same
 */
export function resolveCharacter(
  config: CharacterConfig = getStaticData<CharacterConfig>(PET_STATIC_KEYS.CHARACTER),
  value: number = config.watch ? watchedValue(config.watch) : 0,
): ResolvedCharacter {
  const variant = config.watch ? findVariant(config.variants, value) : undefined;
  const atlasId = variant?.atlasId || config.atlasId;
  return {
    atlasId,
    animations: variant?.animations ?? resolveAtlasAnimations(atlasId, config.animations),
    idleActions: { ...(config.idleActions ?? {}), ...(variant?.idleActions ?? {}) },
    actions: { ...(config.actions ?? {}), ...(variant?.actions ?? {}) },
  };
}
