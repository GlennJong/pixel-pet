import { GAME_CONFIG_FILES, GAME_CONFIG_KEYS, setPath } from "@/game/gameConfig/files";
import type { GameConfigFiles } from "@/game/gameConfig/types";

/**
 * The editor's saved game-config edits: whole files, only the ones it changed,
 * laid over whatever the game loaded. Its own key, like the atlas overlay —
 * "custom_config" is the ConfigEditor's full replacement, and the two must
 * not overwrite each other.
 */
const CONFIG_OVERLAY_KEY = "custom_game_config";

interface StoredOverlay {
  files: Partial<GameConfigFiles>;
}

export function getConfigOverlay(): Partial<GameConfigFiles> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CONFIG_OVERLAY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredOverlay;
    return parsed?.files && typeof parsed.files === "object" ? parsed.files : {};
  } catch (error) {
    console.error("[configOverlay] Failed to read saved config edits", error);
    return {};
  }
}

/** Add `files` to the saved edits, replacing any earlier copy of the same file. */
export function saveConfigOverlay(files: Partial<GameConfigFiles>): void {
  const next: StoredOverlay = { files: { ...getConfigOverlay(), ...files } };
  localStorage.setItem(CONFIG_OVERLAY_KEY, JSON.stringify(next));
}

/** Write each overlay file into `config` at its static-data path. */
export function applyConfigOverlay(config: Record<string, unknown>, overlay = getConfigOverlay()): void {
  for (const key of GAME_CONFIG_KEYS) {
    if (overlay[key] !== undefined) setPath(config, GAME_CONFIG_FILES[key].path, overlay[key]);
  }
}
