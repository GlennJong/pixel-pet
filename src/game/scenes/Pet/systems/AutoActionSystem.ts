import { getStaticData } from "@/game/staticData";
import { runtimeData, ObservableValue } from "@/game/runtimeData";
import { KnownRuntimeDataKey } from "@/game/runtimeData/types";
import {
  getPetRuntimeDataKey,
  getPetStaticDataKey,
  PET_STATIC_KEYS,
} from "../constants";
import { ActionDef, ActionConditionRule, AutoActionWhen } from "../types";
import { resolveCharacter } from "../utils/resolveCharacter";
import { DEFAULT_QUEUE_MODE, QueueMode } from "@/game/gameConfig/types";
import { expandEach, Params } from "@/game/gameConfig/params";

interface AutoActionRule {
  action: string;
  when: AutoActionWhen;
  queue?: QueueMode;
  /** Rows: the rule acts once per row, the row as the task's params. */
  each?: Params[];
  params?: Params;
  parsedWhen?: Record<string, any>;
}

export type AutoActionTrigger = (action: string, queue: QueueMode, params?: Params) => void;

/**
 * Watches the runtime values pet.autoActions names, and fires an action the
 * moment one rule matches (hp reaching 0 → die, say). Rules are tried in the
 * order listed and the first that matches fires; it fires once, and again
 * only after it has stopped matching. A rule with `each` counts as one rule
 * per row, so each row fires on its own (buy at level 0, then at level 1).
 */
export class AutoActionSystem {
  private autoWatchers: {
    key: KnownRuntimeDataKey;
    handler: (v: unknown) => void;
  }[] = [];
  private cache: Partial<Record<KnownRuntimeDataKey, unknown>> = {};
  private autoActions: AutoActionRule[] = [];
  private rawActions: Record<string, ActionDef> = {};
  private onTrigger?: AutoActionTrigger;
  /**
   * Where the rule that fired last sits in the (expanded) list; it does not
   * fire again until it stops matching. A position, not the rule itself:
   * `reinit` rebuilds the rules, and the same rule must stay the same.
   */
  private lastTriggered = -1;

  private watcher?: ObservableValue<unknown>;

  constructor() {
    this.setupActions();

    const config = getStaticData(PET_STATIC_KEYS.CHARACTER);
    if (config.watch && config.variants) {
      const watchKey = getPetRuntimeDataKey(config.watch);
      this.watcher = runtimeData(watchKey as KnownRuntimeDataKey);
      this.watcher?.watch(this.handleVariantChange);
    }
  }

  private handleVariantChange = () => this.reinit();

  private setupActions() {
    this.rawActions = resolveCharacter().actions;

    // The rules, in priority order: the first that matches fires.
    const autoActionsKey = getPetStaticDataKey("autoActions");
    const rawAutoActions: AutoActionRule[] = getStaticData(autoActionsKey) || [];

    // Pre-parse the rules (e.g. converting numeric values to numbers ahead of time)
    this.autoActions = expandEach(rawAutoActions).map((a) => {
      const parsedWhen: Record<string, any> = {};
      if (a.when) {
        for (const [k, cond] of Object.entries(a.when)) {
          if (
            typeof cond === "object" &&
            cond !== null &&
            "op" in cond &&
            "value" in cond
          ) {
            parsedWhen[k] = { ...cond, numericValue: Number((cond as any).value) };
          } else {
            parsedWhen[k] = cond;
          }
        }
      }
      return { ...a, parsedWhen };
    });
  }

  public reinit() {
    this.setupActions();
    this.init({ onTrigger: this.onTrigger });
  }

  public init({
    onTrigger,
  }: {
    onTrigger?: AutoActionTrigger;
  }) {
    if (onTrigger) {
      this.onTrigger = onTrigger;
    }

    this.clearWatchers();

    // Cache initial values and setup listeners
    const watchedKeys = new Set<KnownRuntimeDataKey>();
    this.autoActions.forEach((a) => {
      const targetWhen = a.parsedWhen || a.when;
      if (targetWhen) {
        Object.keys(targetWhen).forEach((k) =>
          watchedKeys.add(k as KnownRuntimeDataKey),
        );
      }
    });

    watchedKeys.forEach((key) => {
      const runtimeKey = getPetRuntimeDataKey(key);
      this.cache[key] = runtimeData(runtimeKey as KnownRuntimeDataKey)?.get();
      const handler = this.makeHandler(key);
      runtimeData(runtimeKey as KnownRuntimeDataKey)?.watch(handler);
      this.autoWatchers.push({ key, handler });
    });
  }

  private makeHandler = (key: KnownRuntimeDataKey) => {
    return (v: unknown) => {
      this.cache[key] = v;
      this.checkConditions();
    };
  };

  /**
   * Check the rules against the state as it is now. Rules are otherwise only
   * checked when a watched value changes, so state the pet starts in — a save
   * with hp already 0 — would never fire one.
   */
  public evaluate() {
    this.checkConditions();
  }

  private checkConditions() {
    const matchIndex = this.autoActions.findIndex((a) => {
      const targetWhen = a.parsedWhen || a.when;
      if (!targetWhen) return false;
      return Object.entries(targetWhen).every(([k, cond]) => {
        const val = this.cache[k as KnownRuntimeDataKey] as
          | number
          | string
          | undefined;

        if (Array.isArray(cond)) {
          return cond.includes(val);
        }

        if (
          typeof cond === "object" &&
          cond !== null &&
          "op" in cond &&
          "value" in cond
        ) {
          const rule = cond as ActionConditionRule & { numericValue: number };
          if (typeof val === "undefined") return false;
          const numVal = Number(val);
          switch (rule.op) {
            case "==":
              return val == rule.value;
            case "!=":
              return val != rule.value;
            case ">=":
              return numVal >= rule.numericValue;
            case "<=":
              return numVal <= rule.numericValue;
            case ">":
              return numVal > rule.numericValue;
            case "<":
              return numVal < rule.numericValue;
            default:
              return false;
          }
        }

        return val === cond;
      });
    });

    if (matchIndex >= 0) {
      if (this.lastTriggered !== matchIndex) {
        const matchRule = this.autoActions[matchIndex];
        if (this.rawActions[matchRule.action]) {
          this.onTrigger?.(matchRule.action, matchRule.queue ?? DEFAULT_QUEUE_MODE, matchRule.params);
        }
        this.lastTriggered = matchIndex;
      }
    } else {
      this.lastTriggered = -1;
    }
  }

  clearWatchers() {
    for (const { key, handler } of this.autoWatchers) {
      const runtimeKey = getPetRuntimeDataKey(key);
      runtimeData(runtimeKey as KnownRuntimeDataKey)?.unwatch(handler);
    }
    this.autoWatchers = [];
  }

  destroy() {
    this.clearWatchers();
    this.watcher?.unwatch(this.handleVariantChange);
  }
}
