import { runtimeData } from "@/game/runtimeData";
import { KnownRuntimeDataKey } from "@/game/runtimeData/types";
import { getPetRuntimeDataKey } from "@/game/scenes/Pet/constants";

/**
 * Variants: a config that changes with one runtime value. The config names
 * the value in `watch` and lists `variants`, each tagged with the lowest
 * `value` it applies from. The character, the room and the scene transition
 * all work this way; this is the one rule for which variant is current.
 */

/** The watched value now; 0 when it is not a number. */
export function watchedValue(watch: string): number {
  const value = runtimeData(getPetRuntimeDataKey(watch) as KnownRuntimeDataKey)?.get();
  return typeof value === "number" ? value : 0;
}

/**
 * The variant with the largest `value` not above `value`; the first variant
 * when every one is above it. Variants are listed in ascending `value`
 * (checked by the integrity rule `variants-ordered`).
 */
export function findVariant<V extends { value: number }>(
  variants: readonly V[] | undefined,
  value: number,
): V | undefined {
  if (!variants?.length) return undefined;
  return [...variants].reverse().find((v) => v.value <= value) ?? variants[0];
}
