import Phaser from "phaser";
import {
  runtimeData,
  getRuntimeDataGroup,
  setRuntimeData,
} from "@/game/runtimeData";
import { getStaticData } from "@/game/staticData";
import { ActionEffect } from "../elements/PetCharacter/types";
import {
  KnownRuntimeDataKey,
  RuntimeDataValue,
} from "@/game/runtimeData/types";
import {
  getPetRuntimeDataKey,
  PET_CORE_RUNTIME_KEYS,
  PET_STATIC_KEYS,
} from "../constants";
import { StatItem } from "../types";

/**
 * Every stat in pet.stats (hp, coin…): ticks each one by the current
 * condition's rule, and applies an action's effect to it, within min/max.
 */
export class StatSystem {
  private group: StatTracker<KnownRuntimeDataKey>[] = [];
  constructor(scene: Phaser.Scene) {
    const stats = getStaticData(PET_STATIC_KEYS.STATS);

    stats.forEach(({ id, min, max }: StatItem) => {
      const tracker = new StatTracker(
        scene,
        getPetRuntimeDataKey(id) as KnownRuntimeDataKey,
        min,
        max,
      );
      tracker.init();
      this.group.push(tracker);
    });
  }

  runEffect(effect: Partial<Record<string, ActionEffect>>) {
    if (!effect) return;
    this.group.forEach((tracker) => {
      tracker.runEffect(effect);
    });
  }

  destroy() {
    this.group.forEach((tracker) => {
      tracker.destroy();
    });
  }
}

/** One stat: its tick timer, re-armed whenever the condition changes. */
export class StatTracker<K extends KnownRuntimeDataKey> {
  private timer?: Phaser.Time.TimerEvent;
  private scene: Phaser.Scene;
  private conditionState;
  private storeKey: K;
  private statKey: string;
  private min: number;
  private max: number;

  constructor(
    scene: Phaser.Scene,
    storeKey: K,
    min = -Infinity,
    max = Infinity,
  ) {
    this.scene = scene;
    this.storeKey = storeKey;
    
    // Cache the stat key parsing to avoid hot path string splitting
    const parts = (storeKey as string).split(".");
    this.statKey = parts[parts.length - 1];

    this.min = min ?? -Infinity;
    this.max = max ?? Infinity;

    this.conditionState = runtimeData(PET_CORE_RUNTIME_KEYS.CONDITION);
  }

  init() {
    this.conditionState?.watch(this.handleSetRule);
    this.handleSetRule(this.conditionState?.get());
  }

  private handleSetRule = (_value: unknown): void => {
    if (this.timer) {
      this.timer.remove();
      this.timer = undefined;
    }
    const conditions = getStaticData(PET_STATIC_KEYS.CONDITIONS);
    const condition = this.conditionState?.get();

    if (!condition || !conditions || typeof conditions !== "object") return;
    const conditionObj = conditions[condition];
    if (!conditionObj || typeof conditionObj !== "object") return;
    const rules = conditionObj;
    const statKey = this.statKey;
    if (!rules || !rules[statKey]) return;
    const rule = rules[statKey];
    if (!rule) return;

    this.timer = this.scene.time.addEvent({
      delay: rule.interval,
      loop: true,
      callback: () => {
        const isStopped = getRuntimeDataGroup("global.is_paused");
        if (isStopped) return;
        const currentValue = getRuntimeDataGroup(
          this.storeKey as string,
        ) as number;
        const { method, value } = rule;
        let newValue = 0;
        if (method === "sub") {
          newValue = value * -1;
        } else if (method === "add") {
          newValue = value;
        }
        const result = Math.max(
          this.min,
          Math.min(this.max, currentValue + newValue),
        );
        setRuntimeData(this.storeKey, result as RuntimeDataValue<K>);
      },
    });
  };

  public runEffect = (effect: Partial<Record<string, ActionEffect>>): void => {
    if (!effect) return;

    const key = this.statKey;
    const statEffect = effect[key];
    if (!statEffect) return;
    const current = getRuntimeDataGroup(this.storeKey as string) as number;
    let effectValue = statEffect.value;
    if (typeof effectValue === "string") {
      effectValue = Number(effectValue) || 0;
    }
    if (statEffect.method === "add") {
      setRuntimeData(
        this.storeKey,
        Math.min(this.max, current + effectValue) as RuntimeDataValue<K>,
      );
    } else if (statEffect.method === "sub") {
      setRuntimeData(
        this.storeKey,
        Math.max(this.min, current - effectValue) as RuntimeDataValue<K>,
      );
    } else if (statEffect.method === "set") {
      setRuntimeData(
        this.storeKey,
        Math.max(
          this.min,
          Math.min(this.max, effectValue),
        ) as RuntimeDataValue<K>,
      );
    }
  };

  destroy() {
    // Only this tracker's own watcher: the runtime value outlives the scene,
    // and a watcher left on it would re-arm a timer on the next visit — the
    // stat would then drift twice as fast.
    this.conditionState?.unwatch(this.handleSetRule);
    if (this.timer) {
      this.timer.remove();
      this.timer = undefined;
    }
  }
}
