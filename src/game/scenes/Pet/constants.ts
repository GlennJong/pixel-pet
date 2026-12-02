// src/game/scenes/Pet/constants.ts

export const PET_HEADER_TEXT_STYLE = {
  fontFamily: "Tiny5",
  fontSize: 8,
  color: "#000",
};
export const PET_HEADER_HEIGHT = 25;

/** External commands land here (see systems/TaskQueue). */
export const MESSAGE_QUEUE_STORE_KEY = "global.messageQueue";

export const PET_TASK_QUEUE_INTERVAL = 150;
export const PET_TASK_QUEUE_MAX_RETRY = 3;
export const PET_CHARACTER_DIALOGUE_TYPING_DELAY = 50;

export const PET_NAMESPACE = "pet" as const;

/**
 * A task's `user` is whoever asked for it — a chat viewer's name, filling
 * {{user}} in its lines. Tasks nobody asked for (the menu, auto actions) are
 * asked for by this.
 */
export const SYSTEM_USER = "system";

/** Runtime keys the engine owns. Stats are config-defined, not listed here. */
export const PET_CORE_RUNTIME_KEYS = {
  CONDITION: `${PET_NAMESPACE}.condition`,
  TASK_QUEUE: `${PET_NAMESPACE}.taskQueue`,
} as const;

export const PET_STATIC_KEYS = {
  STATS: `${PET_NAMESPACE}.stats`,
  ROOM: `${PET_NAMESPACE}.room`,
  CONDITIONS: `${PET_NAMESPACE}.conditions`,
  HEADER: `${PET_NAMESPACE}.header`,
  CHARACTER: `${PET_NAMESPACE}.character`,
  EFFECTS: `${PET_NAMESPACE}.effects`,
} as const;

export function getPetRuntimeDataKey(stateKey: string): string {
  return `${PET_NAMESPACE}.${stateKey}`;
}

export function getPetStaticDataKey(configKey: string): string {
  return `${PET_NAMESPACE}.${configKey}`;
}
