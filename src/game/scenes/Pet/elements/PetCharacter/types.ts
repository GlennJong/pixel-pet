import { AnimationItem } from "../../types/common";

export interface SentenceItem {
  portrait: string;
  scriptId?: string;
  text?: string;
}

export interface DialogItem {
  sentences: SentenceItem[];
  priority: number;
}

export interface IdleActionDef {
  animationSet: Record<string, string[]>;
  priority: number;
  direction: string;
  animation?: string;
  isMoving?: Record<string, boolean>;
}

export interface ActionEffect {
  method: "add" | "sub" | "set";
  value: number | string;
}

/** Compare a runtime value: `==`/`!=` as given, the rest as numbers. */
export interface ActionConditionRule {
  op: "==" | "!=" | ">=" | "<=" | ">" | "<";
  value: number | string;
}

/**
 * When an auto action fires: every key is a runtime value (`hp` is pet.hp),
 * and all must hold. Each test is a rule, a list (one of these), or a plain
 * value (equal to it).
 */
export type AutoActionWhen = Record<string, ActionConditionRule | (number | string)[] | number | string>;

export interface ActionDef {
  action?: string;
  animationSet: Record<string, string[]>;
  dialogues?: DialogItem[];
  move?: string;
}

export type IdleActionMap = Record<string, IdleActionDef>;
export type ActionMap = Record<string, ActionDef>;

export interface CharacterStageItem {
  value: number;
  atlasId?: string;
  animations?: AnimationItem[];
  idleActions?: IdleActionMap;
  actions?: ActionMap;
}

export interface CharacterSettings {
  width?: number;
  height?: number;
  idlePrefix: string;
  autoActionDuration: number;
  moveDistance: number;
  defaultPosition: {
    x: number;
    y: number;
    edge: { from: number; to: number };
  };
}

export interface CharacterConfig {
  id?: string;
  atlasId: string;
  settings: CharacterSettings;
  texture?: string;
  watch?: string;
  stages?: CharacterStageItem[];
  animations?: AnimationItem[];
  idleActions?: IdleActionMap;
  actions?: ActionMap;
}

import { CharacterDirection } from "@/game/components/Character";

export type PetCharacterDirection =
  | "none"
  | "left"
  | "right"
  | "top"
  | "down"
  | CharacterDirection;

export enum PetState {
  IDLE = "IDLE",
  MOVING = "MOVING",
  ACTING = "ACTING",
}
