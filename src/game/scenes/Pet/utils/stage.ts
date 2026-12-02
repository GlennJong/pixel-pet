import { getStaticData } from "@/game/staticData";
import { runtimeData } from "@/game/runtimeData";
import { KnownRuntimeDataKey } from "@/game/runtimeData/types";
import { resolveAtlasAnimations } from "@/game/utils/animation";
import { getPetRuntimeDataKey, PET_STATIC_KEYS } from "../constants";
import type {
  ActionMap,
  AnimationItem,
  CharacterConfig,
  IdleActionMap,
} from "../types";

/**
 * Stages: a config that changes with one runtime value. The config names the
 * value in `watch` and lists `stages`, each tagged with the `value` it is for.
 * The character and the room both work this way; this is the one rule for
 * which stage is current.
 */

/** The watched value now; 0 when it is not set. */
export function watchedValue(watch: string): number {
  const value = runtimeData(getPetRuntimeDataKey(watch) as KnownRuntimeDataKey)?.get();
  return typeof value === "number" ? value : 0;
}

/** The stage whose `value` equals `value`; the first stage when none does. */
export function findStage<S extends { value: number }>(
  stages: readonly S[] | undefined,
  value: number,
): S | undefined {
  return stages?.find((s) => s.value === value) ?? stages?.[0];
}

/** The character as it is at one stage: the stage's fields over the root's. */
export interface ResolvedCharacter {
  atlasId: string;
  animations: AnimationItem[];
  idleActions: IdleActionMap;
  actions: ActionMap;
}

/**
 * The character at `value` — by default, at the watched value now.
 *
 *   atlasId      the stage's, else the root's
 *   animations   the stage's, else the atlas's animations.json, else the root's
 *   idleActions  root merged with the stage's, the stage winning per key
 *   actions      the same
 */
export function resolveCharacter(
  config: CharacterConfig = getStaticData<CharacterConfig>(PET_STATIC_KEYS.CHARACTER),
  value: number = config.watch ? watchedValue(config.watch) : 0,
): ResolvedCharacter {
  const stage = config.watch ? findStage(config.stages, value) : undefined;
  const atlasId = stage?.atlasId || config.atlasId;
  return {
    atlasId,
    animations: stage?.animations ?? resolveAtlasAnimations(atlasId, config.animations),
    idleActions: { ...(config.idleActions ?? {}), ...(stage?.idleActions ?? {}) },
    actions: { ...(config.actions ?? {}), ...(stage?.actions ?? {}) },
  };
}
