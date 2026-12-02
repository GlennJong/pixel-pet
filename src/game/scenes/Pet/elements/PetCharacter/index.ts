import Phaser from "phaser";

// components
import { Character } from "@/game/components/Character";

// utils
import { createAnimationsFromConfig } from "@/game/utils/animation";
import { selectFromPriority } from "@/game/utils/selectFromPriority";
import { getStaticData } from "@/game/staticData";
import { resolveStateBranch } from "../../utils/stateBranch";
import { resolveCharacter, watchedValue } from "../../utils/stage";
import { runtimeData, ObservableValue } from "@/game/runtimeData";
import {
  getPetRuntimeDataKey,
  PET_STATIC_KEYS,
  PET_CHARACTER_DIALOGUE_TYPING_DELAY,
} from "../../constants";
import {
  ActionDef,
  IdleActionDef,
  PetState,
  PetCharacterDirection,
  CharacterConfig,
  CharacterSettings,
} from "./types";
import { KnownRuntimeDataKey } from "@/game/runtimeData/types";

export class PetCharacter extends Character {
  private _state: PetState = PetState.IDLE;
  private isStarted: boolean = false;

  private idleActions: Record<string, IdleActionDef>;
  private spaceEdge: { from: number; to: number };
  private direction: PetCharacterDirection = "left";
  private isInterrupted: boolean = false;
  private watchState?: ObservableValue<number>;
  private settings: CharacterSettings;

  public activities: Record<string, ActionDef>;

  constructor(scene: Phaser.Scene) {
    const config = getStaticData<CharacterConfig>(PET_STATIC_KEYS.CHARACTER);
    if (!config || !config.atlasId) {
      throw new Error("[PetCharacter] Invalid CharacterConfig: Missing atlasId");
    }

    if (!config.settings) {
      throw new Error("[PetCharacter] Invalid CharacterConfig: Missing settings");
    }
    const settings = config.settings;
    const resolved = resolveCharacter(config);

    super(scene, resolved.atlasId, {
      ...settings.defaultPosition,
      texture: config.texture,
      animations: resolved.animations,
    });

    this.settings = settings;

    this.character.setDepth(2);

    this.idleActions = resolved.idleActions;
    this.activities = resolved.actions;

    // define moving limitation
    this.spaceEdge = this.settings.defaultPosition.edge;

    // A staged character follows its watched value (see utils/stage).
    if (config.watch && config.stages) {
      const watchKey = getPetRuntimeDataKey(config.watch);
      this.watchState = runtimeData(watchKey as KnownRuntimeDataKey);
      this.watchState?.watch((value: number) => this.handleCharacterUpgrade(value));
      this.handleCharacterUpgrade(watchedValue(config.watch));
    } else {
      // default animation
      this.handleAutomaticAction();
    }
  }

  /** Switch to the stage for `value`: its atlas, animations and actions. */
  private handleCharacterUpgrade(value: number) {
    const config = getStaticData<CharacterConfig>(PET_STATIC_KEYS.CHARACTER);
    if (!config || !config.atlasId) {
      console.warn("[PetCharacter] Missing config or atlasId on upgrade.");
      return;
    }

    const resolved = resolveCharacter(config, value);
    this.atlasId = resolved.atlasId;
    if (resolved.animations.length > 0) {
      createAnimationsFromConfig(this.scene, this.atlasId, resolved.animations, config.texture);
    }
    this.idleActions = resolved.idleActions;
    this.activities = resolved.actions;

    // Restart actions to apply new config
    this.interrupt();
    this.handleDefaultIdleAction();
  }

  private handleDefaultIdleAction() {
    if (this._state !== PetState.IDLE) return;
    const defaultKey = `${this.settings.idlePrefix}-${this.direction}`;
    const actionConfig = this.idleActions[defaultKey];

    const firstAnim = resolveStateBranch(actionConfig?.animationSet)?.[0];
    this.playAnimation(firstAnim ?? defaultKey);
  }

  private async handleAutomaticAction() {
    if (this._state !== PetState.IDLE) return;

    // Idle
    const currentAction = selectFromPriority<IdleActionDef>(this.idleActions);
    const currentAnimation = resolveStateBranch(currentAction.animationSet);
    if (!currentAnimation) return;

    this.direction = currentAction.direction as PetCharacterDirection;

    const isMoving = resolveStateBranch(currentAction.isMoving) ?? false;

    if (isMoving) {
      this.handleMoveDirection(currentAnimation);
    } else {
      this._state = PetState.ACTING;
      await this.playAnimationSet(currentAnimation);
      if (this.isInterrupted) return;
      this._state = PetState.IDLE;
      this.handleDefaultIdleAction();
    }
  }

  public handleMoveDirection(animation: string | string[]) {
    this.playAnimationSet(animation);

    let isMovingDistanceOverEdge = false;
    if (this.direction === "right") {
      isMovingDistanceOverEdge =
        this.character.x + this.settings.moveDistance > this.spaceEdge.to;
    } else if (this.direction === "left") {
      isMovingDistanceOverEdge =
        this.character.x - this.settings.moveDistance < this.spaceEdge.from;
    }

    if (isMovingDistanceOverEdge) {
      if (this.isInterrupted) return;
      this._state = PetState.IDLE;
      this.handleDefaultIdleAction();
    } else {
      this._state = PetState.MOVING;
      // Note: Character.ts defines TDirection locally, which is compatible with our TDirection
      this.moveDirection(this.direction, this.settings.moveDistance, () => {
        if (this.isInterrupted) return;
        this._state = PetState.IDLE;
        this.handleDefaultIdleAction();
      });
    }
  }

  private autoActionTimer?: Phaser.Time.TimerEvent;

  public startPet() {
    this.isStarted = true;
    if (!this.autoActionTimer) {
      this.autoActionTimer = this.scene.time.addEvent({
        delay: this.settings.autoActionDuration,
        loop: true,
        callback: () => this.handleAutomaticAction(),
      });
    }
  }
  public stopPet() {
    this.isStarted = false;
    if (this.autoActionTimer) {
      this.autoActionTimer.remove();
      this.autoActionTimer = undefined;
    }
  }

  public async runFunctionalAction(actionKey: string) {
    if (this._state !== PetState.IDLE) return;

    if (!this.activities) return;
    const action = this.activities[actionKey];
    if (!action) return;

    const { animationSet } = action;

    const currentAnimationSet = resolveStateBranch(animationSet);
    if (!currentAnimationSet) return;

    this._state = PetState.ACTING;
    await this.playAnimationSet(currentAnimationSet);
    if (this.isInterrupted) return;
    this._state = PetState.IDLE;
    this.handleDefaultIdleAction();
  }

  private async playAnimationSet(animationSet: string | string[]) {
    this.isInterrupted = false;
    const animations = Array.isArray(animationSet)
      ? animationSet
      : [animationSet];

    for (const anim of animations) {
      if (this.isInterrupted) break;
      await this.playAnimation(anim);
    }
  }

  public async runFunctionalActionAsync(action: string) {
    await new Promise<void>((resolve) => {
      const timer = this.scene.time.addEvent({
        delay: PET_CHARACTER_DIALOGUE_TYPING_DELAY,
        loop: true,
        callback: () => {
          if (this._state === PetState.IDLE) {
            timer.remove();
            resolve();
          }
        },
      });
    });
    this.runFunctionalAction(action);
  }

  public interrupt() {
    this.isInterrupted = true;
    this._state = PetState.IDLE;
    this.stopAllActions();

    // Reset auto action timer so it doesn't sneak in before emergent tasks start
    if (this.autoActionTimer && this.isStarted) {
      this.autoActionTimer.remove();
      this.autoActionTimer = this.scene.time.addEvent({
        delay: this.settings.autoActionDuration,
        loop: true,
        callback: () => this.handleAutomaticAction(),
      });
    }
  }

  public update() {
    if (!this.isStarted) return;
    // Movement handled by Tweens in Character.ts, no need to call updatePosition
  }

  public destroy() {
    if (this.watchState) {
      this.watchState.unwatchAll();
    }
    if (this.autoActionTimer) {
      this.autoActionTimer.remove();
      this.autoActionTimer = undefined;
    }
    super.destroy();
  }
}
