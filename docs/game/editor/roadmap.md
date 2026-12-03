# Editor roadmap

The editor's basic mode: what is left to build. Tick an item in the commit
that finishes it. Items marked *discuss* wait for a decision. Pet comes
first: an engine feature the editor needs (cutscene) is built before its
editor page.

Basic mode opens art and numbers a player understands; never rule structure
(conditions, redirects, auto-action shape, priority, state branches, variant
thresholds, scene transition, commands, layout).

Principle: every page edits what the player sees by picking animations
(the performance is the axis); the animation set (動畫集) is a tool any page
can jump to and come back from. The UI gets a game-like redesign once the
features are complete.

## Data

- [x] One `buy` action. Levels are rows of the buy auto action's `each`
  (`{level, cost}`); effect values read them as `$level` / `$cost`. A level's
  own buy performance is the character variant one level below overriding
  `buy` (the purchase plays before `level` changes).

## A. Foundations

- [x] A1 Save config edits to the browser (`custom_game_config`, changed
  files only); applied live and laid over the shipped files on start.
- [x] A2 Run `checkGameConfig` before saving; only problems the edits brought
  block, with the reason on the banner.
- [x] A4 `docs/game/editor/` ([model](model.md) + this roadmap) and a
  CLAUDE.md row.
- [ ] A5 A way to drop saved edits and go back to the shipped files.

## P. Playback by use (replaces the per-atlas rule) — *discuss*

An animation's playback rule follows where the configs use it, not which
atlas it is in (a character atlas holds performances and portraits, which may
loop).

| Used as | Awaited? | Rule |
|---|---|---|
| Action / idle performance (`animationSet`, variants too) | yes | must end |
| Default pose (`<idlePrefix>-left/right`'s performance) | yes, as a performance | must end |
| Portrait (`dialogues[].sentences[].portrait`) | no | free |
| Room scenery (`background`, `back`, `front`, `extras`) | no, placed once | must loop |
| Header menu icon (`selected`, `unselected`) | no | must loop |
| Header stat icon (`animation`, `thresholds[].animation`) | no | must loop |
| Header arrow | no | must loop |
| Scene transition (`global/transition` variants) | no, timed by `duration` | free (may loop) |
| Cutscene shot | see K | free; the cutscene as a whole plays once |

Header frame and dialogue box (nine-slice `textureFrame` / `frameFrame`) are
out of scope.

- [ ] P1 Integrity `animation-playback` checks by use; used both as a
  performance and as scenery is an error.
- [ ] P2 Sprite editor: the 播放 row offers what the sprite's uses allow and
  says why ("用於演出：不能循環"); unused sprites are free.
- [ ] P3 Performance picker lists only animations that end.
- [ ] Rework: A3 (atlas roles), B1 and C2 currently apply a per-atlas rule;
  they are replaced by P1–P3. Kept from B1: new sprites start at 1次 when
  they will be performances, `repeatDelay` hidden.

## B. Character

- [x] B2 Export the config files that differ from the shipped ones (EXPORT
  on the first screen).
- [ ] B3 Numbers live on the action that enters the state (replaces the 數值
  group): 起床 — hp drift while awake; 睡覺 — hp drift while asleep;
  死亡 — death threshold and hp drift while dead; 復活 — revive threshold.
  Death stays below revival, or the pet loops between them.

## L. Levels (成長)

Decided: the level is the entry for everything that changes with level —
room and character included; the room gets no page of its own. One page
per level; the details are still to discuss.

- [ ] L1 Level list: Lv0…N with a preview each, and add / delete (only the
  last). Lv0 is the starting look (no price, no purchase).
- [ ] L2 Level form: 價格, 購買演出, 台詞, 房間 (opens the room for that
  level). Character look per level later.
- [ ] L3 Room per level: background, back, front picked from the room atlas;
  extras placement (x, y) is advanced.
- [ ] L4 Room and character variants are sparse: unset means "same as the
  level below".
- [ ] L5 Add a level appends an `each` row; delete removes its row and its
  variants. Editing Lv N's buy performance writes the variant at N−1.
- [x] L6 Condition cells are regenerated for variant actions too.
- [ ] Open: the character's atlas changes when `level` does, at the start of
  the buy performance; decide when it should switch before shipping
  character looks.

## H. Header — *discuss*

A header page in the basic editor, like the character's.

- [x] H0 Drop the duplicate menu buttons (they only showed the menu is
  data-driven).
- [ ] H0b One naming scheme for an action and everything named after it:
  today the menu icons are `water-*` / `write-*` for the actions `eat` /
  `work`, whose animations are `drink` / `write`.
- [ ] H1 Buttons: each button's 未選取 / 選取 icon. Open: can the number of
  buttons or what each triggers change?
- [ ] H2 Stats: per stat, show an icon or not, show the value or not.
- [ ] H3 Tiered icon: a stat's icon by value (`thresholds`, descending `min`);
  add / remove tiers, pick each tier's icon.

## K. Cutscene — *discuss*, Pet first

Nothing exists yet: no cutscene data, player or trigger. More than a
full-screen animation: it has lines, so it is shots with dialogue.

- [ ] K1 Decide its shape: shots (art + lines), how a shot ends, whether it
  can be skipped, whether it plays once ever.
- [ ] K2 Engine: an action field that plays a cutscene as part of the action
  (like `move`), so auto actions, commands and menus can all start one
  without a new trigger mechanism.
- [ ] K3 Editor page for cutscenes.
