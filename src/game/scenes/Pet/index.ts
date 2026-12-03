import { Scene } from "phaser";

import {
  sceneConverter,
  sceneStarter,
} from "@/game/components/SceneTransition";
import { initRuntimeData, setRuntimeData } from "@/game/runtimeData";
import { KnownRuntimeDataKey } from "@/game/runtimeData/types";
import { getStaticData } from "@/game/staticData";

import { HomeScreen } from "./screens/HomeScreen";
import {
  ActionRunner,
  AutoActionSystem,
  ConditionSystem,
  StatSystem,
  TaskQueue,
} from "./systems";
import { Task } from "./types";
import type { QueueMode } from "@/game/gameConfig/types";
import { StatItem } from "./types/common";
import {
  getPetRuntimeDataKey,
  PET_STATIC_KEYS,
  PET_TASK_QUEUE_INTERVAL,
  SYSTEM_USER,
} from "./constants";
import { resolveCharacter } from "./utils/resolveCharacter";

/**
 * PetScene – the pet game.
 *
 * Layered like the editor:
 *
 *   this scene  – sets up the runtime data, builds the systems and the screen,
 *                 and connects the two. No rules and no drawing of its own.
 *   systems/    – the game's rules (stats, condition, auto actions, the task
 *                 queue, running one action)
 *   screens/    – what is on screen and the input on it (HomeScreen)
 *   elements/   – the parts the screen is made of
 *
 * A pick travels: HomeScreen 'select' → here, resolved into a task → TaskQueue
 * → ActionRunner, which plays it on the HomeScreen.
 *
 * Scene key: 'Pet'
 */
export default class PetScene extends Scene {
  private screen?: HomeScreen;

  private stats?: StatSystem;
  private taskQueue?: TaskQueue;
  private autoActions?: AutoActionSystem;
  private runner?: ActionRunner;

  private isPetReady: boolean = false;

  constructor() {
    super("Pet");
  }

  create() {
    this.initStats();
    // Before the screen: the character picks its first animation by condition.
    const condition = new ConditionSystem();

    setRuntimeData("global.is_paused", true);

    this.screen = new HomeScreen(this);
    this.initSystems(this.screen, condition);
    this.screen.on("select", this.handleSelect);
    this.screen.on("open-editor", this.handleOpenEditor);

    this.startScene();

    this.events.on("shutdown", this.shutdown, this);
  }

  /**
   * Start every stat in pet.stats at its configured value. The condition and
   * the task queue are not stats: their systems start them.
   */
  private initStats() {
    const stats = getStaticData<StatItem[]>(PET_STATIC_KEYS.STATS) || [];
    for (const { id, value } of stats) {
      initRuntimeData(getPetRuntimeDataKey(id) as KnownRuntimeDataKey, value);
    }
  }

  private initSystems(screen: HomeScreen, condition: ConditionSystem) {
    this.stats = new StatSystem(this);

    this.runner = new ActionRunner({
      stage: screen,
      condition,
      stats: this.stats,
      onMove: (target, params) => {
        setRuntimeData("global.transmit", params);
        sceneConverter(this, target);
      },
    });

    this.taskQueue = new TaskQueue(this);
    this.taskQueue.init({
      onTask: (task) => this.handleActionQueueTask(task),
      interval: PET_TASK_QUEUE_INTERVAL,
    });

    this.autoActions = new AutoActionSystem();
    this.autoActions.init({
      onTrigger: (action, queue, params) => this.enqueueAutoAction({ action, user: SYSTEM_USER, params }, queue),
    });
  }

  private async startScene() {
    await sceneStarter(this);
    this.screen?.start();
    this.isPetReady = true;
    setRuntimeData("global.is_paused", false);
    // Only now: a task run earlier would be refused and dropped after retries.
    this.taskQueue?.start();
    this.autoActions?.evaluate();
  }

  private handleSelect = (actionName: string | undefined) => {
    if (!actionName) return;
    const task = this.resolveActionTask(actionName);
    if (task) {
      this.taskQueue?.addTask(task);
    }
  };

  private handleOpenEditor = () => {
    this.scene.start("Editor", {
      returnSceneKey: "Pet",
      targetAtlasId: this.screen?.atlasId,
    });
  };

  private resolveActionTask(actionName: string): Task | null {
    return resolveCharacter().actions[actionName]
      ? { action: actionName, user: SYSTEM_USER }
      : null;
  }

  async handleActionQueueTask(queued: Task) {
    if (!this.isPetReady || !this.runner) return false;
    return this.runner.run(queued);
  }

  /** Put a fired auto action on the queue the way its rule says (see QueueMode). */
  private enqueueAutoAction(task: Task, queue: QueueMode) {
    switch (queue) {
      case "replace":
        this.taskQueue?.clearQueue();
        this.screen?.interrupt();
        this.taskQueue?.addEmergentTask(task);
        break;
      case "next":
        this.taskQueue?.addEmergentTask(task);
        break;
      case "append":
        this.taskQueue?.addTask(task);
        break;
    }
  }

  update() {
    this.screen?.update();
  }

  shutdown = () => {
    this.isPetReady = false;

    this.screen?.destroy();

    this.autoActions?.destroy();
    this.taskQueue?.destroy();
    this.stats?.destroy();
  };
}
