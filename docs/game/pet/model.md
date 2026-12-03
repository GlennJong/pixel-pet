# Pet — engine model

The Pet scene interprets the configs in `public/configs/pet/*` (plus
`system/commands.json`); it hard-codes no game content. This file defines what
the engine understands. What this game does with it is in
[content.md](content.md). File shapes are in
[gameConfig/types.ts](../../../src/game/gameConfig/types.ts); every reference
between files is checked by
[gameConfig/integrity.ts](../../../src/game/gameConfig/integrity.ts).

## State

Runtime values under `pet.*`, observable, saved, kept across scene restarts.

- **Stat** (`stats.json`): a number clamped to `min`/`max`, starting at `value`.
- **Condition** (`conditions.json`): the pet's mode, a string. Exactly one is
  `initial`. While in it:
  - `<stat>: {method, value, interval}` drifts that stat every `interval` ms
    (paused while a dialogue is open);
  - `redirect: {to, except}` swaps every requested action for `to`, except
    those listed. An exception must leave the condition, or the pet is trapped.

## State branch

A value chosen by state:
`{ "default": x, "<key>:<value>": y, ... }`. A branch matches when
`String(pet.<key>) === value`; **the last matching branch wins**, else
`default`. Used by an action's `animationSet` and `isMoving`, and by the header
menu's `action`.

## Character (`character/core.json`)

- **Action** (`actions`): something the pet can be asked to do — a
  performance, optional `dialogues`, optional `move`. Its effect is in
  `effects.json`, nowhere else.
- **Idle action** (`idleActions`): never queued. Every `autoActionDuration` ms
  an idle pet picks one by `priority`; `isMoving` walks it `moveDistance` px.
  `<idlePrefix>-<left|right>` is the **default pose**, shown whenever the pet
  is idle and nothing else plays.
- **Performance** (`animationSet`, a state branch of animation lists): played
  in order, each to its end.
- **Dialogue**: one of `dialogues` picked by `priority`; each sentence has a
  `portrait` and a `scriptId` (locale) or `text`. Placeholders: `{{user}}`,
  each effect key (its amount), and the task's params (which win).
- **Move**: the action's `move: "<scene>"` switches to that scene when the
  action ends, passing the task's params in `global.transmit`.

## Rules

- **Effect** (`effects.json`): per action, `<stat|condition>: {method, value}`
  with `add | sub | set` (condition: `set`). A value `"$name"` reads the
  task's param `name`; every way of starting the action must give it.
- **Auto action** (`autoActions.json`): when every `when` entry
  (`{op, value}`, op `== != >= <= > <`) holds, enqueue `action`. Rules are
  checked in order whenever state changes; **the first match fires, once,
  until it stops matching**. `queue` says how it enters the queue:
  - `replace` (default): interrupt, drop everything waiting, run now
  - `next`: after what is playing, ahead of everything waiting
  - `append`: at the end

  `each: [{...}, ...]` makes one rule per row, in order; the row is the task's
  params, and `"$name"` in `when` reads it. Each row fires on its own.

## Input

- **Command** (`system/commands.json`): maps a chat message to an action and
  `params`. `matches: {<field>: [...] | "..."}` must all hold; the most
  specific command wins. A command with no `matches` matches nothing.
- **Header menu**: each item's `action` is a state branch, so one button can
  mean different actions per condition.
- **Task queue** (`pet.taskQueue`, saved): tasks are `{user, action, params}`
  (params from the command or the auto action's row) only; the config is looked up when the task runs. Runs one at a time,
  retrying a failed task.

## Room (`room/core.json`)

Scenery chosen by variant: `background`, `back`, `front`, and `extras` placed
at `x, y`. Drawn behind (back) and in front of (front) the character.

## Header (`header/core.json`)

The top bar, hidden after idle time. `menu` (above) and `stats`: each shows a
stat; its icon is the first of `thresholds` (ordered descending) whose `min`
the value reaches.

## Variant

A config that changes with one state value: `watch: "<key>"` and
`variants: [{value, ...}]`, `value` ascending. The current variant is the one
with the largest `value` not above the watched value, else the first. Used by
the character (`atlasId`, actions laid over the root's), the room, and the
scene transition (`global/transition`).

## One task

1. **Redirect** by the current condition.
2. **Wait** until the pet is idle.
3. **Choose** the performance's branch from current state.
4. **Start**: apply the effect (condition, then stats) and start the dialogue,
   together with the performance.
5. **End**: wait for both the performance and the dialogue, then `move`.

## Playback rules

The rule follows how an animation is used, not which atlas holds it
([gameConfig/playback.ts](../../../src/game/gameConfig/playback.ts)):

- A performance part must end (`repeat >= 0`): a performance waits for each
  part, and a loop would be skipped at once. Anything continuous is a state
  branch the idle replays (see sleep in content.md).
- Room scenery and header art (menu icons, stat icons, arrow) must loop
  (`repeat: -1`): placed once and never awaited.
- Portraits, the scene transition and unused animations are free.
- One animation cannot be both a performance part and looping art.
- Pausing after an animation is done with frames, not a field.

## Code map

| Concept | File (`src/game/scenes/Pet/`) |
|---|---|
| Scene wiring, auto-action queueing | `index.ts` |
| One task | `systems/ActionRunner.ts` |
| Condition, stats, drift | `systems/ConditionSystem.ts`, `systems/StatSystem.ts` |
| Auto actions, `each`, `$name` | `systems/AutoActionSystem.ts`, `src/game/gameConfig/params.ts` |
| Task queue, commands | `systems/TaskQueue.ts` |
| State branch | `utils/stateBranch.ts` |
| Variant | `src/game/utils/variant.ts`, `utils/resolveCharacter.ts` |
| Redirect | `utils/redirectTask.ts` |
| Character, idle, dialogue | `elements/PetCharacter/` |
| Room, header | `elements/Room/`, `elements/Header/` |
| Draw order, fixed sizes | `layout.ts` |
