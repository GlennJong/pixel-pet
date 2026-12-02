import { getRuntimeDataGroup } from "@/game/runtimeData";
import { getPetRuntimeDataKey } from "../constants";

/**
 * A value that depends on the pet's state:
 *
 *   {
 *     "default": "stand",
 *     "condition:sleep": "sleeping",   ← when pet.condition is "sleep"
 *     "level:2": "stand-big"           ← when pet.level is 2
 *   }
 *
 * Used for an action's animationSet, an idle's isMoving, a header menu entry.
 */
export type StateBranches<T> = { default?: T } & Record<string, T | undefined>;

/**
 * Pick the branch that matches the pet's current state.
 *
 * Every `key:value` branch is compared against `pet.<key>`; the value is
 * compared as text, so `level:2` matches a numeric level of 2. When several
 * branches match, the one listed **last** wins. With none matching, `default`
 * is used; with no `default`, the result is undefined.
 */
export function resolveStateBranch<T>(branches: StateBranches<T> | undefined): T | undefined {
  if (!branches) return undefined;
  let result = branches.default;
  for (const [key, value] of Object.entries(branches)) {
    if (key === "default") continue;
    const sep = key.indexOf(":");
    if (sep < 0) continue;
    const state = getRuntimeDataGroup(getPetRuntimeDataKey(key.slice(0, sep)));
    if (String(state) === key.slice(sep + 1)) result = value;
  }
  return result;
}
