# Editor roadmap

The editor's basic mode: what is left to build, in order. Tick an item in the
commit that finishes it. C/D/E are a first draft, to be trimmed once the
earlier items are done.

Basic mode opens art and numbers a player understands; never rule structure
(conditions, redirects, auto-action shape, priority, state branches, variant
thresholds, scene transition, commands, layout).

## Data

- [x] One `buy` action. Levels are rows of the buy auto action's `each`
  (`{level, cost}`); effect values read them as `$level` / `$cost`. A level's
  own buy performance is the character variant one level below overriding
  `buy` (the purchase plays before `level` changes).

## A. Foundations

- [ ] A1 Save action edits to the browser under their own key (a partial
  overlay like `custom_atlases`, not the ConfigEditor's `custom_config`); the
  game reads it on restart.
- [ ] A2 Run `checkGameConfig` before saving; refuse and show why on failure.
- [ ] A3 Know each atlas's role from the configs: character (and `face-*`),
  room, header, dialogue box.
- [ ] A4 `docs/game/editor/` (model + this roadmap) and a CLAUDE.md row.

## B. Character

- [ ] B1 Character atlases cannot loop: repeat offers 1次…N次 only, new
  animations default to 1次, an imported `-1` becomes 1次 with a notice.
  Hide `repeatDelay` (kept in data; advanced mode).
- [ ] B2 Export the action config as JSON (core.json, effects, locale); today
  EXPORT writes only the atlas files.

## Levels (replaces the 購買 group and the room item)

- [ ] L1 A page per level: price, buy performance and line, room, character.
  Lv0 is the starting look (no price, no purchase).
- [ ] L2 Room and character per level are sparse variants: unset means "same
  as the level below".
- [ ] L3 Add a level appends an `each` row (look: same as below); delete only
  the last level, removing its row and its variants.
- [ ] L4 Editing Lv N's buy performance writes the variant at N−1.
- [ ] L5 Condition cells are regenerated for variant actions too.
- [ ] Open: the character's atlas changes when `level` does, at the start of
  the buy performance; decide when it should switch before shipping
  character looks.

## C. Room

- [ ] C2 Room atlas sprites always loop; the repeat field is not shown.

## D. Header

- [ ] D1 Art only: menu icons, stat icons, arrow. Menu → action mapping and
  thresholds stay closed.

## E. Numbers

- [ ] E1 A 數值 group: hp loss while normal, hp gain while asleep
  (conditions.json), death and revive thresholds (autoActions.json).
