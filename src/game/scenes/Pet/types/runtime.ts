// src/game/scenes/Pet/types/runtime.ts

import { Task } from "./task";

/**
 * The runtime keys the Pet engine itself owns. Stats (`pet.hp`, `pet.coin`…)
 * are not listed: they come from pet.stats, so any id there is valid and is
 * typed by the `pet.${string}` fallback.
 */
declare module "@/game/runtimeData/types" {
  interface RuntimeDataSchema {
    "pet.condition": string;
    "pet.taskQueue": Task[];
  }
}
