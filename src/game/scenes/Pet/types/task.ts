type UserParams = { user?: string };
type AwardParams = { coin?: number };

// Message queue item
export type Message = {
  user: string;
  content: string;
};

/**
 * One queued request: who asked, for which action, with what params. Never
 * the action's config — that is looked up when the task runs, so a task
 * queued (or saved) before the config changed still plays the current one.
 */
export type Task = {
  id?: string;
  user: string;
  action: string;
  params?: UserParams & AwardParams & { [key: string]: string | number };
};

export type CommandMap = {
  action: string;
  matches: { [key: string]: string[] };
  params: { [key: string]: string | number };
};

declare module "@/game/staticData/types" {
  interface StaticDataSchema {
    commands: Record<string, CommandMap>;
  }
}
