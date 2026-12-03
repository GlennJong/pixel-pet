import { getStaticData } from "@/game/staticData";
import { ActionEffect, DialogItem, Task } from "../types";
import { PET_STATIC_KEYS } from "../constants";
import { resolveCharacter } from "../utils/resolveCharacter";
import { redirectTask } from "../utils/redirectTask";
import { resolveParam } from "@/game/gameConfig/params";
import type { ConditionSystem } from "./ConditionSystem";
import type { StatSystem } from "./StatSystem";

type Effect = Partial<Record<string, ActionEffect>>;

/**
 * What the runner needs from the screen: the performance itself. The runner
 * decides what happens; the stage only shows it.
 */
export interface ActionStage {
  /**
   * Play the action's performance once the pet is free to. `onStart` runs the
   * moment it begins (after its state branch is chosen, so an effect applied
   * there cannot change which branch plays). Resolves when the performance
   * has finished — true — or was interrupted — false.
   */
  play(action: string, onStart: () => void): Promise<boolean>;
  /** Say one of the lines, placeholders filled from `replacement`. */
  say(
    dialogues: DialogItem[],
    replacement: Record<string, string | number>,
  ): Promise<void>;
}

export interface ActionRunnerDeps {
  stage: ActionStage;
  condition: ConditionSystem;
  stats: StatSystem;
  /** The action leads to another scene; `params` travel with it. */
  onMove: (target: string, params: Task["params"]) => void;
}

/**
 * Runs one task from the queue, start to finish:
 *
 *   redirect  – the current condition may swap the action (dead → lock)
 *   resolve   – the action's config, looked up now, at the current variant
 *   play      – the performance; as it starts, together:
 *     effect  –   condition, then stats; `$name` values read the task's params
 *     say     –   the dialogue, with {{user}} and the effect's amounts filled in
 *   wait      – for both the performance and the dialogue to end
 *   move      – to another scene, when the action says so
 *
 * Resolves true when the task ran, false when it threw (the queue retries).
 */
export class ActionRunner {
  private readonly deps: ActionRunnerDeps;

  constructor(deps: ActionRunnerDeps) {
    this.deps = deps;
  }

  async run(queued: Task): Promise<boolean> {
    const { stage, condition, stats, onMove } = this.deps;
    const actions = resolveCharacter().actions;
    const { action, user, params } = redirectTask(queued, condition.getConfig(), actions);
    const def = actions[action];
    const effect = resolveEffect(configuredEffect(action), params);

    try {
      let saying: Promise<void> | undefined;
      await stage.play(action, () => {
        condition.runEffect(effect || {});
        stats.runEffect(effect || {});
        if (def?.dialogues) {
          saying = stage.say(def.dialogues, dialogueReplacement(user, effect, params));
        }
      });
      await saying;

      if (def?.move) onMove(def.move, params);
      return true;
    } catch (err) {
      console.error("ActionRunner error:", err);
      return false;
    }
  }
}

/** The effect pet.effects lists for an action — the only place effects are defined. */
function configuredEffect(action: string): Effect | undefined {
  const effectsConfig = getStaticData(PET_STATIC_KEYS.EFFECTS) || [];
  return effectsConfig.find((e: any) => e.action === action)?.effect;
}

/** The effect with each `"$name"` value replaced by the task's param. */
export function resolveEffect(effect: Effect | undefined, params: Task["params"]): Effect | undefined {
  if (!effect) return undefined;
  return Object.fromEntries(
    Object.entries(effect).map(([key, e]) => [
      key,
      { ...(e as ActionEffect), value: resolveParam((e as ActionEffect).value, params) },
    ]),
  );
}

/**
 * What a line's placeholders are filled with: who asked, each effect's amount
 * by its key ({{hp}}, {{coin}}), and the task's own params, which win.
 */
export function dialogueReplacement(
  user: string,
  effect: Effect | undefined,
  params: Task["params"],
): Record<string, string | number> {
  const amounts = Object.fromEntries(
    Object.entries(effect ?? {}).map(([key, e]) => [key, (e as ActionEffect).value]),
  );
  return { user, ...amounts, ...params };
}
