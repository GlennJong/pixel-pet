export interface ConditionRule {
  method: "add" | "sub";
  value: number;
  interval: number;
}

/**
 * While the pet is in this condition, every action becomes `to` — except the
 * ones listed, which are how the pet leaves the condition.
 */
export interface ConditionRedirect {
  to: string;
  except?: string[];
}

/**
 * Per-stat drift rules, keyed by stat id, plus an optional action redirect.
 * Exactly one condition is `initial`: the one the pet starts in.
 */
export type ConditionDef = {
  initial?: boolean;
  redirect?: ConditionRedirect;
  [stat: string]: ConditionRule | ConditionRedirect | boolean | undefined;
};

export type ConditionMap = Record<string, ConditionDef>;
