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

`buy-lv1`…`buy-lv5` are auto actions: enough `coin` at the previous level,
while normal, sets `level` and spends coin. The room's variants follow
`level` (0–5); the character has variants too, currently the same atlas.

## Inputs

- Header menu: water → `eat`, write → `work`, sleep → `sleep` / `wake` when
  asleep.
- Chat commands: `eat`, `work` (see `system/commands.json`). Sleep is menu-only.

## Dialogue

One line per action, in `locales/zh-tw.json` under `action.*`; amounts come
from the effect (`{{coin}}`), never written into the text (*integrity*).
