# Editor — model

The Editor scene changes the game in two ways: the **sprite editor** draws an
atlas's animations, the **basic editor** changes the game config (what each
action plays, says and costs). What is left to build is in
[roadmap.md](roadmap.md).

## Saving

Nothing has a save button: leaving applies.

- **Sprites**: leaving the sprite editor writes the atlas to the browser
  (`custom_atlases`) and reloads it into the running game.
- **Game config**: leaving the editor writes the changed files, whole, to the
  browser (`custom_game_config`) and into the running game's static data. The
  preloader lays them over the shipped files on every start. The
  ConfigEditor's `custom_config` is a separate, full replacement.
- **Check**: the config is saved only if `checkGameConfig` finds no problem
  the edits brought (problems that were already there do not block). On a
  problem the editor stays open and the banner says what broke.
- **EXPORT**: in the sprite editor, the atlas files; on the first screen, the
  config files that differ from the shipped ones, named after their path
  (`pet_character_core.json` → `configs/pet/character/core.json`).

## Playback by use

Each sprite's plays follow how the configs use it
([gameConfig/playback.ts](../../../src/game/gameConfig/playback.ts); the
rules are in the Pet model):

| Use | Sprite editor |
|---|---|
| performance part | plays 1次…6次, no 循環 |
| room scenery, header art | 循環, greyed |
| anything else | free |

A new sprite starts at 1次 in an atlas that holds performances, otherwise
looping. Sprites outside their rule are brought in line on opening, with a
notice. The performance picker offers no looping animation. `repeatDelay` is
kept in the data but not shown.

## Basic editor

[action/catalog.ts](../../../src/game/scenes/Editor/action/catalog.ts) is the
whole menu: groups of items, each naming the actions it edits and which
fields it offers. `numbers` are values outside effects, on the action that
enters the state: a condition's drift (`conditions.json`) or an auto
action's threshold (`autoActions.json`).
Every edit goes through
[GameConfigProject](../../../src/game/scenes/Editor/action/GameConfigProject.ts),
which keeps the files whole (condition cells are regenerated, variants
included).

## Code map

| Concept | File (`src/game/scenes/Editor/`) |
|---|---|
| Screens, buttons, what each does | `navigation/registry.ts` |
| Save, export, open atlas | `index.ts` |
| Saved config overlay | `src/game/configOverlay.ts` |
| Config files and paths | `src/game/gameConfig/files.ts` |
| Atlases as the game has them | `utils/liveAtlas.ts` |
| Plays, speed, playback rules | `utils/spriteFields.ts` |
