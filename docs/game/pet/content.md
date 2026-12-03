# Pet — this game's content

What the shipped configs do with the [engine model](model.md). Change these
by editing data; the conventions marked *rule* are also enforced by
[gameConfig/rules.ts](../../../src/game/gameConfig/rules.ts) and the integrity
check, so the editor and the files agree.

## Stats

`hp` 0–100, `coin` ≥ 0, `level` ≥ 0 (0–5 in practice).

## Conditions

| Condition | hp drift | Entered by | Left by |
|---|---|---|---|
| `normal` (initial) | −1 / 5 s | `wake`, `revive` | `sleep`, `die` |
| `sleep` | +1 / 5 s | `sleep` | `wake` |
| `death` | +1 / 5 s | `die` (auto: hp ≤ 0 while normal) | `revive` (auto: hp ≥ 100) |

- **Death** redirects every action to `lock`, except `revive`. The header menu
  maps every item to `lock` under death (*rule*).
- **Sleep** is continuous by replaying, not looping: under `condition:sleep`
  every idle action is the last part of the `sleep` performance (*rule*).
- **Other actions while asleep** are bridged: wake-up ▸ the action ▸ lay-down
  (*rule*, from the `wake` and `sleep` performances). Actions that change the
  condition are exempt.

## Level

One `buy` action. Its auto action's `each` lists the levels as
`{level, cost}` rows (Lv1–5, 100…300): while normal, the first row with
`level < $level` and `coin >= $cost` fires, setting `level` and spending
`cost`, so levels are bought one at a time. Add a level by adding a row.

The room's variants follow `level` (0–5). The character variant at 4
overrides `buy` with the last purchase's line: a purchase plays before
`level` changes, so a level's own purchase lives one variant below it.

## Inputs

- Header menu: `eat`, `work`, `sleep` (`wake` when asleep).
- Naming: an action's animation and its menu icons carry the action's name
  (`eat`, `eat-selected`, `eat-unselected`).
- Chat commands: `eat`, `work` (see `system/commands.json`). Sleep is menu-only.

## Dialogue

One line per action, in `locales/zh-tw.json` under `action.*`; amounts come
from the effect (`{{coin}}`), never written into the text (*integrity*).
