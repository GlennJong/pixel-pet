/**
 * How the Pet screen is put together on the canvas: draw order, fixed sizes,
 * timings, and the fallbacks used when art has not loaded.
 *
 * These belong to the engine, not to the game content in public/configs:
 * they do not change with the character or the room. Numbers that are tied to
 * a particular piece of art (the header's gaps and offsets, a room extra's
 * position) live in that element's config instead.
 */

/** Draw order, back to front. */
export const DEPTH = {
  ROOM_BACKGROUND: 0,
  ROOM_BACK: 1,
  /** Room extras without a depth of their own. */
  ROOM_EXTRA: 1,
  CHARACTER: 2,
  ROOM_FRONT: 100,
  HEADER: 1000,
} as const;

export const ROOM = {
  /** Top of the room's front layer: the floor line the pet stands in front of. */
  FRONT_Y: 80,
} as const;

export const HEADER = {
  HEIGHT: 25,
  /** The header hides after this long without input, ms. */
  IDLE_HIDE_MS: 5000,
  /** Defaults for header/core.json fields left out. */
  FRAME_INSET: 8,
  MENU_MAX_WIDTH: 90,
  PADDING_X: 4,
  INTERNAL_GAP: 1,
  /** Widths used until a sprite has a frame to measure. */
  FALLBACK_ARROW_WIDTH: 5,
  FALLBACK_ICON_WIDTH: 16,
} as const;

export const HEADER_STAT = {
  /** The value's offset from the stat icon's top-left. */
  TEXT_OFFSET_X: 12,
  TEXT_OFFSET_Y: 2,
  TEXT_RESOLUTION: 4,
  TEXT_STYLE: {
    fontFamily: "Tiny5",
    fontSize: 8,
    color: "#000",
  },
} as const;
