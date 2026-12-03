/**
 * Params: the per-task values a rule can carry, so one action serves many
 * cases (one `buy` for every level). An auto action lists rows in `each`; it
 * acts as one rule per row, in order, and the row becomes the task's params.
 * A value written `"$name"` — in that rule's `when`, or in the action's
 * effect — reads the param `name`.
 */

export type Params = Record<string, string | number>;

/** `"$cost"` → `"cost"`; anything else → undefined. */
export function paramName(value: unknown): string | undefined {
  return typeof value === 'string' && value.startsWith('$') ? value.slice(1) : undefined;
}

/** The value with a `$name` replaced by the param; left as is when there is none. */
export function resolveParam<T>(value: T, params: Params | undefined): T | string | number {
  const name = paramName(value);
  return name !== undefined && params && name in params ? params[name] : value;
}

interface WithWhen {
  when: Record<string, unknown>;
  each?: Params[];
}

/**
 * One rule per `each` row (the row as `params`, its `$names` in `when`
 * filled in); a rule without `each` stays as it is.
 */
export function expandEach<R extends WithWhen>(rules: readonly R[]): (Omit<R, 'each'> & { params?: Params })[] {
  return rules.flatMap(({ each, ...rule }) => {
    if (!each) return [rule];
    return each.map((params) => ({
      ...rule,
      params,
      when: Object.fromEntries(
        Object.entries(rule.when).map(([key, test]) => [
          key,
          test && typeof test === 'object' && 'value' in test
            ? { ...test, value: resolveParam((test as { value: unknown }).value, params) }
            : test,
        ]),
      ),
    }));
  });
}
