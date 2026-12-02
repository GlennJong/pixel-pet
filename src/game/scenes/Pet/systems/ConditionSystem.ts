import { getStaticData } from "@/game/staticData";
import {
  getRuntimeDataGroup,
  initRuntimeData,
  ObservableValue,
} from "@/game/runtimeData";
import { ActionEffect } from "../elements/PetCharacter/types";
import { ConditionDef, ConditionMap } from "../types/conditions";
import { PET_CORE_RUNTIME_KEYS, PET_STATIC_KEYS } from "../constants";
import { RuntimeDataValue } from "@/game/runtimeData/types";

/**
 * The pet's condition (normal, sleep, dead…): what it is now, its rules from
 * pet.conditions, and an effect that sets it.
 *
 * Owns `pet.condition`, starting it at the condition marked `initial`. Build
 * it before anything that watches the condition (the stats).
 */
export class ConditionSystem {
  private config?: ConditionMap;
  private conditionState?: ObservableValue<RuntimeDataValue<"pet.condition">>;

  constructor() {
    this.config = getStaticData<ConditionMap>(PET_STATIC_KEYS.CONDITIONS);
    this.conditionState = initRuntimeData(
      PET_CORE_RUNTIME_KEYS.CONDITION as "pet.condition",
      initialCondition(this.config),
    );
  }

  public getCondition(): string {
    return getRuntimeDataGroup(PET_CORE_RUNTIME_KEYS.CONDITION) as string;
  }

  public getConfig(): ConditionDef | undefined {
    const current = this.getCondition();
    return this.config?.[current];
  }

  public runEffect = (effect?: Partial<Record<string, ActionEffect>>) => {
    if (!effect) return;
    const condition = effect["condition"];
    if (condition?.method === "set") {
      this.conditionState?.set(
        String(condition.value) as RuntimeDataValue<"pet.condition">,
      );
    }
  };

  destroy() {
    // No active watchers to remove from this class
  }
}

/**
 * The condition marked `initial`. The integrity check guarantees exactly one;
 * should a hand-edited file break that, the first is used rather than none.
 */
export function initialCondition(config: ConditionMap | undefined): string {
  const names = Object.keys(config ?? {});
  const initial = names.find((name) => config?.[name]?.initial === true);
  if (!initial) console.error("[Pet] No condition is marked initial; using the first.", names);
  return initial ?? names[0] ?? "";
}
