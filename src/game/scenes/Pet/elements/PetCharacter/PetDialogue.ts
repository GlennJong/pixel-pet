import { setRuntimeData } from "@/game/runtimeData";
import { resolveCharacter } from "../../utils/resolveCharacter";
import {
  PrimaryDialogue,
} from "@/game/components/PrimaryDialogue";
import { selectFromPriority } from "@/game/utils/selectFromPriority";
import { t } from "@/game/utils/i18n";
import { getStaticData } from "@/game/staticData";
import { DialogItem } from "./types";


export class PetDialogue extends Phaser.GameObjects.Container {
  private dialogue: PrimaryDialogue;

  constructor(scene: Phaser.Scene) {
    super(scene);

    // Window
    const dialogueConfig = getStaticData<any>("global.dialogue") || {};
    this.dialogue = new PrimaryDialogue(scene);
    this.dialogue.initDialogue(
      {
        ...dialogueConfig,
        sceneWidth: scene.scale.width,
        sceneHeight: scene.scale.height,
      },
      {
        onDialogueStart: () => setRuntimeData("global.is_paused", true),
        onDialogueEnd: () => setRuntimeData("global.is_paused", false),
      }
    );
  }

  public async runDialogue(
    dialogues: DialogItem[],
    replacement?: { [key: string]: string | number },
  ) {
    if (dialogues && replacement) {
      const { atlasId } = resolveCharacter();
      
      const selectedDialog = selectFromPriority<DialogItem>(dialogues);
      const selectedSentences = selectedDialog.sentences.map((_sentence) => {
        let portrait = `${atlasId}_${_sentence.portrait}`;
        let text = _sentence.scriptId ? t(_sentence.scriptId, replacement, _sentence.text) : (_sentence.text || "");
        return {
          ..._sentence,
          portrait,
          text,
        };
      });
      await this.dialogue.runDialogue(selectedSentences);
    }
  }

  public destroy() {
    this.dialogue.destroy();
    super.destroy();
  }
}
