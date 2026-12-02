import type { Task } from "../types/task";
import type { ActionMap } from "../elements/PetCharacter/types";
import type { ConditionDef } from "../types/conditions";

/**
 * Apply the current condition's redirect to a task about to run: while the
 * pet is in a condition with a redirect, every action becomes `redirect.to`,
 * except the ones listed, which are how it leaves the condition.
 *
 * Resolved at execution, not when the task is queued: a task queued while the
 * pet was fine may only reach the front after it has died. Only the action
 * name changes — a task holds who asked and what for, never the action's
 * config, so everything the runner looks up afterwards is the target's.
 */
export function redirectTask(
  task: Task,
  condition: ConditionDef | undefined,
  actions: ActionMap,
): Task {
  const redirect = condition?.redirect;
  if (!redirect) return task;
  if (task.action === redirect.to) return task;
  if (redirect.except?.includes(task.action)) return task;
  // A missing target would play nothing; run the original instead.
  if (!actions[redirect.to]) return task;
  return { ...task, action: redirect.to };
}
