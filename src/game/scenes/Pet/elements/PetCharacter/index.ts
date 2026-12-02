import Phaser from "phaser";

// components
import { Character } from "@/game/components/Character";

// utils
import { createAnimationsFromConfig } from "@/game/utils/animation";
import { selectFromPriority } from "@/game/utils/selectFromPriority";
import { getStaticData } from "@/game/staticData";
import { resolveStateBranch } from "../../utils/stateBranch";
import { resolveCharacter, watchedValue } from "../../utils/stage";
import { DEPTH } from "../../layout";
import { runtimeData, ObservableValue } from "@/game/runtimeData";
import {
  getPetRuntimeDataKey,
  PET_STATIC_KEYS,
  PET_IDLE_POLL_INTERVAL,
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

    this.character.setDepth(DEPTH.CHARACTER);

    this.idleActions = resolved.idleActions;
    this.activities = resolved.actions;

    // define moving limitation
    this.spaceEdge = this.settings.defaultPosition.edge;

    // A staged character follows its watched value (see utils/stage).
    if (config.watch && config.stages) {
      const watchKey = getPetRuntimeDataKey(config.watch);
      this.watchState = runtimeData(watchKey as KnownRuntimeDataKey);
      this.watchState?.watch(this.handleWatchedChange);
      this.handleCharacterUpgrade(watchedValue(config.watch));
    } else {
      // default animation
      this.handleAutomaticAction();
    }
  }

  private handleWatchedChange = (value: number) => this.handleCharacterUpgrade(value);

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

  /**
   * Play an action's performance. True when it played to its end (or there
   * was nothing to play), false when it was interrupted.
   */
  public async runFunctionalAction(actionKey: string): Promise<boolean> {
    if (this._state !== PetState.IDLE) return true;

    const action = this.activities?.[actionKey];
    if (!action) return true;

    const currentAnimationSet = resolveStateBranch(action.animationSet);
    if (!currentAnimationSet) return true;

    this._state = PetState.ACTING;
    await this.playAnimationSet(currentAnimationSet);
    if (this.isInterrupted) return false;
    this._state = PetState.IDLE;
    this.handleDefaultIdleAction();
    return true;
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

  /**
   * Wait until the pet is free (idling, not mid-move or mid-action), then play
   * the action. Resolves when the performance ends — so whoever awaits it
   * (the ActionRunner) applies the effect and says the line afterwards, not
   * while the animation is still on screen.
   *
   * This can be awaited only because no part ever waits forever: a looping
   * animation (repeat -1) never completes, so Character.playAnimation
   * resolves it at once, and interrupt() resolves whatever is pending. A
   * looping part therefore cannot hold a performance; a state that should
   * keep moving until something ends it (sleep) has no way to be expressed
   * yet.
   */
  public async runFunctionalActionAsync(action: string): Promise<boolean> {
    await new Promise<void>((resolve) => {
      const timer = this.scene.time.addEvent({
        delay: PET_IDLE_POLL_INTERVAL,
        loop: true,
        callback: () => {
          if (this._state === PetState.IDLE) {
            timer.remove();
            resolve();
          }
        },
      });
    });
    return this.runFunctionalAction(action);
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
    this.watchState?.unwatch(this.handleWatchedChange);
    if (this.autoActionTimer) {
      this.autoActionTimer.remove();
      this.autoActionTimer = undefined;
    }
    super.destroy();
  }
}
