import Phaser from "phaser";

import {
  initRuntimeData,
  runtimeData,
  setRuntimeData,
  ObservableValue,
} from "@/game/runtimeData";
import { filterFromMatchList } from "@/game/utils/filterFromMatchList";

import { Message, CommandMap, Task } from "../types";

import { getStaticData } from "@/game/staticData";
import { MESSAGE_QUEUE_STORE_KEY, PET_TASK_QUEUE_MAX_RETRY } from "../constants";

// Generate a unique fallback ID for tasks
const generateTaskId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);

/**
 * The actions waiting to run, in pet.taskQueue. Takes tasks from the menu,
 * from auto actions, and from external messages (global.messageQueue mapped
 * through the commands config), and hands them out one at a time with retries.
 *
 * Owns `pet.taskQueue`: the queue is engine state, not a stat.
 */
export class TaskQueue {
  private taskQueueState?: ObservableValue<Task[]>;
  private messageQueueState = runtimeData(MESSAGE_QUEUE_STORE_KEY);
  private timerEvent?: Phaser.Time.TimerEvent;
  private interval?: number;
  private commandMapList: CommandMap[] = [];

  private onTask?: (task: Task) => boolean | Promise<boolean>;
  private scene: Phaser.Scene;

  private retryCounts: Map<string, number> = new Map();
  /** Tasks are held, not run, until start(): the pet is not ready before. */
  private started = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.taskQueueState = initRuntimeData("pet.taskQueue", []);
  }

  init({
    onTask,
    interval,
  }: {
    onTask?: (task: Task) => boolean | Promise<boolean>;
    interval?: number;
  }) {
    this.onTask = onTask;
    this.interval = interval || this.interval;

    const commandsConfig = getStaticData("commands");
    this.commandMapList = Object.values(commandsConfig || {});

    this.messageQueueState?.watch(this.handleMessageQueueChange);

    this.taskQueueState?.watch(this.handleTaskQueueChange);
  }

  private handleMessageQueueChange = (messages: Message[]) => {
    if (!messages.length) return;
    const tasks: Task[] = [];
    let updated = false;

    messages.forEach((msg) => {
      const result = filterFromMatchList(msg, this.commandMapList);
      
      if (result) {
        console.log({ result });

        tasks.push({
          id: generateTaskId(),
          user: msg.user,
          action: result.action,
          params: result.params,
        });
        updated = true;
      }
    });
    if (updated) {
      const currentTasks = this.taskQueueState?.get() || [];
      setRuntimeData("pet.taskQueue", [...currentTasks, ...tasks]);
      setRuntimeData(MESSAGE_QUEUE_STORE_KEY, []);
    }
  };

  private handleTaskQueueChange = (tasks: Task[]) => {
    if (this.started && !this.timerEvent && tasks.length > 0) {
      this.startNextTask();
    }
  };

  /**
   * Begin running tasks — including any already waiting, such as a queue
   * restored from a save, which no change would otherwise set going.
   */
  start() {
    this.started = true;
    this.handleTaskQueueChange(this.taskQueueState?.get() || []);
  }

  addTask(task: Task) {
    const queue = this.taskQueueState?.get() || [];
    setRuntimeData("pet.taskQueue", [...queue, { ...task, id: task.id || generateTaskId() }]);
  }

  addEmergentTask(task: Task) {
    const queue = this.taskQueueState?.get() || [];
    setRuntimeData("pet.taskQueue", [{ ...task, id: task.id || generateTaskId() }, ...queue]);
  }

  removeTask(index: number) {
    const queue = this.taskQueueState?.get() || [];
    if (index < 0 || index >= queue.length) return;
    queue.splice(index, 1);
    setRuntimeData("pet.taskQueue", [...queue]);
  }

  removeTaskById(taskId: string) {
    const queue = this.taskQueueState?.get() || [];
    const newQueue = queue.filter(t => t.id !== taskId);
    setRuntimeData("pet.taskQueue", newQueue);
  }

  clearQueue() {
    setRuntimeData("pet.taskQueue", []);
  }

  private async startNextTask() {
    const queue = this.taskQueueState?.get() || [];
    if (queue.length === 0) return;

    const task = queue[0];
    // Assign ID if it doesn't have one (for backwards compatibility/unexpected insertions)
    if (!task.id) {
      task.id = generateTaskId();
    }
    const taskId = task.id; // Use real unique ID
    const maxRetry = PET_TASK_QUEUE_MAX_RETRY;

    const handleTask = async () => {
      let success = false;
      try {
        if (this.onTask && "action" in task) {
          success = await this.onTask(task as Task);
        }
      } catch (err) {
        console.error("TaskQueue onTask error:", err);
        success = false;
      }
      if (success) {
        this.removeTaskById(taskId);
        this.retryCounts.delete(taskId);
      } else {
        const retryCount = (this.retryCounts.get(taskId) || 0) + 1;
        this.retryCounts.set(taskId, retryCount);
        if (retryCount > maxRetry) {
          console.warn(
            "TaskQueue: task failed too many times, removing from queue.",
            task,
          );
          this.removeTaskById(taskId);
          this.retryCounts.delete(taskId);
        } else {
          console.warn("TaskQueue: task failed, will retry.", task);
        }
      }
      this.timerEvent = undefined;
      this.startNextTask();
    };

    this.timerEvent = this.scene.time.addEvent({
      delay: this.interval,
      callback: () => {
        handleTask();
      },
      loop: false,
    });
  }

  destroy() {
    if (this.timerEvent) {
      this.timerEvent.remove();
      this.timerEvent = undefined;
    }
    this.onTask = undefined;
    this.messageQueueState?.unwatch(this.handleMessageQueueChange);
    this.taskQueueState?.unwatch(this.handleTaskQueueChange);
  }
}
