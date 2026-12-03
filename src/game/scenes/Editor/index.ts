import Phaser, { Scene } from 'phaser';
import { SpriteEditScreen } from './screens';
import { EditorState, WorkspaceAtlasEntry } from './types';
import { ScreenHost } from './navigation/ScreenHost';
import { SCREENS } from './navigation/registry';
import { EditorApp, ScreenParams } from './navigation/types';
import { buildSpriteEditorExport, downloadBlob, downloadSpriteEditorExport } from './utils/export';
import { liveAtlasLookup } from './utils/liveAtlas';
import { removeEditorImageTextures } from './utils/texture';
import { loadEditableAtlasList } from './utils/template';
import { loadWorkspaceAtlasProject } from './utils/workspaceAtlas';
import { saveAtlasCustomization, setCustomizationActive, reloadAtlasIntoScene } from '@/game/customization';
import { getStaticData, setStaticDataPath } from '@/game/staticData';
import { saveConfigOverlay } from '@/game/configOverlay';
import { initI18n } from '@/game/utils/i18n';
import { assetUrl } from '@/utils/assetUrl';
import {
  changedFiles,
  checkGameConfig,
  GAME_CONFIG_FILES,
  GAME_CONFIG_KEYS,
  GameConfigFiles,
  IntegrityViolation,
} from '@/game/gameConfig';
import { Playback, playbackFor } from './utils/spriteFields';
import { AtlasEntry } from '@/game/assets';
import { COLORS, FONT_CJK, BANNER_AUTOHIDE_MS, hex } from './constants';
import { GameConfigProject } from './action/GameConfigProject';
import { gameConfigFromStaticData } from '@/game/gameConfig/fromStaticData';
import { transition } from '@/game/components/SceneTransition';
import { createAnimationsFromConfig, resolveAtlasAnimations } from '@/game/utils/animation';

/** Each half of the screen transition — covering, uncovering — ms. */
const TRANSITION_HALF_MS = 300;
/** No transition is shorter than this in all, so a quick one is not a flash. */
const TRANSITION_MIN_MS = 1000;

const describeError = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

interface EditorSceneStartData {
  returnSceneKey?: string;
  targetAtlasId?: string;
}

/**
 * EditorScene – Sprite Editor
 *
 * Renders at the live game canvas size (this.scale.width/height), so the UI
 * always matches whatever resolution the host game runs at — no canvas resize.
 *
 * The scene no longer decides what is on screen. It owns the *project* (the
 * atlas being edited, its images and sprite configs) and the operations on it —
 * load, apply, export — and hands them to a {@link ScreenHost}, which runs the
 * navigation described in `navigation/registry.ts`. To change which screen
 * follows which, or which buttons a screen offers, edit that file; this one only
 * gains code when the editor learns to *do* something new.
 *
 * Scene key: 'Editor'
 */
export default class EditorScene extends Scene implements EditorApp {
  private host?: ScreenHost;
  private returnSceneKey?: string;
  private targetAtlasId?: string;

  private errorBanner?: Phaser.GameObjects.Text;
  private bootText?: Phaser.GameObjects.Text;
  /** Set on SHUTDOWN so async work drops its result instead of touching a dead scene. */
  private disposed = false;

  private atlasList: WorkspaceAtlasEntry[] = [];
  /**
   * The atlas the user picked. Authoritative for APPLY: `targetAtlasId` only
   * says which atlas the caller *launched* the editor for, and the picker lets
   * them choose another.
   */
  private selectedAtlas?: WorkspaceAtlasEntry;

  private state: EditorState = { projectName: '', images: [], sprites: [] };
  /**
   * The game config the basic editor changes. Re-read from the loaded game on
   * every start; saved when the user leaves the editor (publishConfig).
   */
  private config?: GameConfigProject;
  /** The game config as the game has it now: what `config` is saved against. */
  private savedConfig?: GameConfigFiles;
  /** A sprite project is loaded and may hold edits the game has not got yet. */
  private spritesOpen = false;
  /** A screen transition is running; input waits for it. */
  private transitioning = false;

  constructor() {
    super('Editor');
  }

  init(data: EditorSceneStartData) {
    this.returnSceneKey = data?.returnSceneKey;
    this.targetAtlasId = data?.targetAtlasId;
    this.disposed = false;
    this.atlasList = [];
    this.selectedAtlas = undefined;
    this.state = { projectName: this.targetAtlasId || '', images: [], sprites: [] };
    const files = gameConfigFromStaticData();
    this.config = files ? new GameConfigProject(files) : undefined;
    this.savedConfig = files ? structuredClone(files) : undefined;
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.add.rectangle(0, 0, w, h, COLORS.BG).setOrigin(0, 0);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown, this);
    void this.boot(w, h);
  }

  update() {
    this.host?.update();
  }

  // ── Boot ───────────────────────────────────────────────────────────────────

  /**
   * The atlas list has to exist before the first screen can be built — the
   * picker *is* that list — so it is loaded here rather than inside a screen.
   */
  private async boot(w: number, h: number) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    this.showBootText(w, h);
    try {
      this.atlasList = await loadEditableAtlasList();
    } catch (error) {
      console.error('[Editor] Could not read the atlas list', error);
      this.clearBootText();
      this.showBanner(`Could not read the atlas list: ${describeError(error)}`);
      return;
    }
    if (this.disposed) return;
    this.clearBootText();

    if (this.atlasList.length === 0) {
      this.showBanner('No editable atlas in configs/assets.json');
      return;
    }

    // Not a choice, just a hint: the picker opens with the cursor on the atlas
    // the caller targeted, and the user is free to pick another.
    this.selectedAtlas = this.atlasList.find((a) => a.atlasId === (this.targetAtlasId || '').trim());

    // The basic editor previews the character's animations, which the game
    // only registers once the Pet scene has run. Registering is idempotent.
    if (this.config) {
      const atlasId = this.config.characterAtlasId;
      createAnimationsFromConfig(this, atlasId, resolveAtlasAnimations(atlasId));
    }

    this.host = new ScreenHost(
      {
        scene: this,
        width: w,
        height: h,
        registry: SCREENS,
        navModes: {},
        context: {
          scene: this,
          width: w,
          height: h,
          data: this.state,
          atlasList: this.atlasList,
          // A getter, not a snapshot: the picker sets it mid-session.
          get selectedAtlas() { return self.selectedAtlas; },
          config: this.config,
          characterAnimations: () => this.characterAnimations(),
          spritePlayback: (prefix) => this.spritePlayback(prefix),
          newSpriteRepeat: () => (this.editedAtlasHoldsPerformances() ? 0 : -1),
          characterLoops: () => this.characterLoops(),
          app: this,
          exitEditor: () => void this.exitEditor(),
          transition: (work) => this.runTransition(work),
          banner: (message, isError) => this.showBanner(message, isError),
        },
      },
      // Without a game config there is nothing for the basic editor to change,
      // so the sprite picker is the way in.
      this.config ? { screen: 'groups' } : { screen: 'picker' },
    );
  }

  // ── EditorApp — what the editor knows how to do ────────────────────────────

  /**
   * Load a picked atlas into the project and show the sprite editor.
   *
   * Failure is not fatal: fall back to the library, which can still build a
   * project by hand, and say why on the banner.
   */
  async openAtlas(atlas: WorkspaceAtlasEntry, returnTo?: ScreenParams): Promise<void> {
    await this.runTransition(async () => {
      // Already loaded: go straight back to it. Reloading would throw away
      // the edits made on an earlier visit that were not applied yet.
      if (this.selectedAtlas?.atlasId === atlas.atlasId && this.state.images.length > 0) {
        this.spritesOpen = true;
        this.host?.go({ screen: 'sprites', returnTo });
        return;
      }

      try {
        const project = await loadWorkspaceAtlasProject(this, atlas);
        if (this.disposed) return;

        this.selectedAtlas = atlas;
        this.state.projectName = project.projectName || atlas.atlasId;
        this.state.images = project.images;
        this.state.sprites = project.sprites;

        if (project.warnings.length > 0) {
          console.warn(`[Editor] ${atlas.atlasId} loaded with warnings:`, project.warnings);
        }

        this.spritesOpen = true;
        this.host?.go({ screen: 'sprites', returnTo });
      } catch (error) {
        if (this.disposed) return;
        console.error(`[Editor] Could not load ${atlas.atlasId}`, error);
        this.host?.go({ screen: 'library' });
        this.showBanner(`Could not load ${atlas.displayName || atlas.atlasId}: ${describeError(error)}`);
      }
    });
  }

  /**
   * The game's screen transition around a change of screen. Input on the
   * screen being left is paused, so a second press cannot start the same work
   * twice; if `work` stays on that screen (it failed), input comes back.
   */
  private async runTransition(work: () => Promise<void> | void): Promise<void> {
    if (this.transitioning) return;
    this.transitioning = true;
    const leaving = this.host?.activeScreen;
    leaving?.pauseInput();
    try {
      await transition(this, work, { duration: TRANSITION_HALF_MS, minTotal: TRANSITION_MIN_MS });
    } finally {
      this.transitioning = false;
      if (!this.disposed && this.host?.activeScreen === leaving) leaving?.resumeInput();
    }
  }

  commitSprites(): void {
    const screen = this.host?.activeScreen as SpriteEditScreen | undefined;
    if (screen instanceof SpriteEditScreen) this.state.sprites = screen.collectSprites();
  }

  canLeaveLibrary(): boolean {
    const screen = this.host?.activeScreen as { canProceed?: boolean } | undefined;
    return screen?.canProceed === true;
  }

  /**
   * Re-point the sprite cards at the current image pool.
   *
   * Covers the parked screen as well as the active one: the frame selector
   * deletes images while the sprite list sits behind it, and that list's preview
   * animations hold the textures being destroyed. They are rebuilt the moment
   * the pool changes, not when the user comes back — a hidden sprite still
   * advances its animation.
   */
  syncImages(): void {
    [this.host?.activeScreen, this.host?.coveredScreen()].forEach((screen) => {
      if (screen instanceof SpriteEditScreen) screen.setImages(this.state.images);
    });
  }

  applyFrames(spriteId: string, frameIds: string[]): void {
    const screen = this.host?.activeScreen as SpriteEditScreen | undefined;
    if (screen instanceof SpriteEditScreen) screen.applyFrames(spriteId, frameIds);
  }

  async exportArtifacts(): Promise<void> {
    try {
      const artifacts = await buildSpriteEditorExport(this, this.state);
      downloadSpriteEditorExport(artifacts);

      if (artifacts.renamedPrefixes.length > 0) {
        console.warn('[Editor] Duplicate prefixes were renamed for export.', artifacts.renamedPrefixes);
      }
      console.log('[Editor] Exported spritesheet.png, spritesheet.json, animations.json');
    } catch (error) {
      console.error('[Editor] Export failed', error);
      this.showBanner(`Export failed: ${describeError(error)}`);
    }
  }

  /**
   * Make the sprite edits live: write them as the atlas's customization and
   * reload the atlas into the game, animations included, so everything that
   * plays it — the basic editor's previews, the pet — shows the new art.
   *
   * There is no APPLY button: this runs whenever the user leaves the sprite
   * editor. Returns false, with a banner saying why, when it could not.
   */
  async publishSprites(): Promise<boolean> {
    if (!this.spritesOpen) return true;
    try {
      const atlasId = this.resolveApplyAtlasId();
      if (!atlasId) {
        throw new Error('No atlas to write to. Set project name to the target atlasId.');
      }

      const configuredAtlases = getStaticData<AtlasEntry[]>('assets.atlases') || [];
      if (configuredAtlases.length > 0) {
        const target = configuredAtlases.find((item) => item?.atlasId === atlasId);
        if (!target) {
          throw new Error(`Unknown atlasId: ${atlasId}. Set project name to a valid assets.atlases atlasId.`);
        }
        // The whitelist is the last line of defence: an atlas can also be reached
        // by typing its id into the project name, not just by picking it from the
        // (already filtered) list.
        if (target.editable !== true) {
          throw new Error(`Atlas "${atlasId}" is not editable.`);
        }
      }

      const artifacts = await buildSpriteEditorExport(this, this.state);
      await saveAtlasCustomization({
        atlasId,
        spritesheetPng: artifacts.spritesheetPng,
        spritesheetJson: artifacts.spritesheetJson as unknown as Record<string, unknown>,
        animations: artifacts.animations,
        displayName: this.selectedAtlas?.displayName,
        description: this.selectedAtlas?.description,
      });
      setCustomizationActive(true, atlasId);
      if (artifacts.renamedPrefixes.length > 0) {
        console.warn('[Editor] Duplicate prefixes were renamed.', artifacts.renamedPrefixes);
      }

      // The reload swaps the texture and the animation list but leaves the
      // animations unregistered — the Pet builds its own when it starts. The
      // editor plays them right away, so it builds them here.
      await reloadAtlasIntoScene(this, atlasId);
      if (this.disposed) return false;
      createAnimationsFromConfig(this, atlasId, resolveAtlasAnimations(atlasId));
      this.spritesOpen = false;
      console.log(`[Editor] Published atlas: ${atlasId}`);
      return true;
    } catch (error) {
      console.error('[Editor] Publishing the sprites failed', error);
      this.showBanner(`Could not save the animation: ${describeError(error)}`);
      return false;
    }
  }

  /**
   * Make the basic editor's edits live: save the changed files for the next
   * start (configOverlay) and put them into the running game now.
   *
   * Refused, with a banner, when the edits break the config — checked against
   * the atlases as the game has them. Only problems the edits brought count:
   * one that was there before (a sprite edit, a hand-edited file) is not the
   * user's to fix here, and must not lock them in the editor.
   */
  async publishConfig(): Promise<boolean> {
    if (!this.config || !this.savedConfig) return true;
    const next = this.config.snapshot();
    const changed = changedFiles(this.savedConfig, next);
    if (Object.keys(changed).length === 0) return true;

    const atlas = liveAtlasLookup(this);
    const id = (v: IntegrityViolation) => `${v.rule}|${v.detail}`;
    const before = new Set(checkGameConfig(this.savedConfig, atlas).map(id));
    const added = checkGameConfig(next, atlas).filter((v) => !before.has(id(v)));
    if (added.length > 0) {
      console.error('[Editor] The edits break the game config', added);
      this.showBanner(`無法儲存：${added[0].detail}`);
      return false;
    }

    try {
      saveConfigOverlay(changed);
    } catch (error) {
      console.error('[Editor] Saving the config failed', error);
      this.showBanner(`無法儲存：${describeError(error)}`);
      return false;
    }
    for (const key of GAME_CONFIG_KEYS) {
      if (changed[key] !== undefined) setStaticDataPath(GAME_CONFIG_FILES[key].path, structuredClone(changed[key]));
    }
    if (changed.locale) initI18n(changed.locale);
    this.savedConfig = next;
    console.log('[Editor] Saved config files:', Object.keys(changed));
    return true;
  }

  /**
   * Download the config files the edits make differ from the shipped ones,
   * named after where they go (`pet_character_core.json` is
   * configs/pet/character/core.json).
   */
  async exportConfig(): Promise<void> {
    if (!this.config) return;
    const next = this.config.snapshot();
    try {
      const shipped = await Promise.all(GAME_CONFIG_KEYS.map(async (key) => {
        const res = await fetch(assetUrl(GAME_CONFIG_FILES[key].file));
        if (!res.ok) throw new Error(`Could not read ${GAME_CONFIG_FILES[key].file}`);
        return [key, await res.json()] as const;
      }));
      const differ = changedFiles(Object.fromEntries(shipped) as unknown as GameConfigFiles, next);
      const keys = GAME_CONFIG_KEYS.filter((k) => differ[k] !== undefined);
      if (keys.length === 0) { this.showBanner('沒有修改', false); return; }
      for (const key of keys) {
        const name = GAME_CONFIG_FILES[key].file.replace(/^configs\//, '').replace(/\//g, '_');
        downloadBlob(name, new Blob([`${JSON.stringify(next[key], null, 2)}\n`], { type: 'application/json' }));
      }
      console.log('[Editor] Exported config files:', keys);
    } catch (error) {
      console.error('[Editor] Config export failed', error);
      this.showBanner(`Export failed: ${describeError(error)}`);
    }
  }

  // ── Private ────────────────────────────────────────────────────────────────

  private spritePlayback(prefix: string): Playback {
    const atlasId = this.selectedAtlas?.atlasId;
    return atlasId && this.config ? playbackFor(this.config.playbackRule(atlasId, prefix)) : 'free';
  }

  private editedAtlasHoldsPerformances(): boolean {
    const atlasId = this.selectedAtlas?.atlasId;
    return !!atlasId && !!this.config?.holdsPerformances(atlasId);
  }

  private characterLoops(): string[] {
    const atlasId = this.config?.characterAtlasId;
    return atlasId ? resolveAtlasAnimations(atlasId).filter((a) => (a.repeat ?? 0) < 0).map((a) => a.prefix) : [];
  }

  /** Animation names in the character's atlas, in the order the atlas lists them. */
  private characterAnimations(): string[] {
    const atlasId = this.config?.characterAtlasId;
    if (!atlasId) return [];
    // The preloader merges every atlas's animations.json in here.
    const list = getStaticData<{ prefix: string }[] | undefined>(`assets.animationsByAtlas.${atlasId}`);
    return (list ?? []).map((a) => a.prefix);
  }

  private resolveApplyAtlasId(): string {
    // What the user picked wins: `targetAtlasId` is only the atlas the caller
    // launched the editor for, and the picker lets them choose another —
    // preferring the launch hint would write the edit into the wrong atlas.
    const picked = (this.selectedAtlas?.atlasId || '').trim();
    if (picked) return picked;
    const target = (this.targetAtlasId || '').trim();
    if (target) return target;
    return this.state.projectName.trim();
  }

  /** Leave the editor — with any sprite edits made live first. */
  private async exitEditor() {
    if (!(await this.publishSprites())) return;
    if (!(await this.publishConfig())) return;
    this.scene.start(this.returnSceneKey || 'MainScene');
  }

  private showBootText(w: number, h: number) {
    if (this.bootText) return;
    this.bootText = this.add.text(w / 2, h / 2, 'Loading…', {
      fontFamily: FONT_CJK.FAMILY,
      fontSize: `${FONT_CJK.SIZE}px`, resolution: FONT_CJK.RESOLUTION,
      color: hex(COLORS.TEXT),
    }).setOrigin(0.5).setDepth(400);
  }

  private clearBootText() {
    this.bootText?.destroy();
    this.bootText = undefined;
  }

  /** In-canvas banner at the bottom of the screen; auto-hides after a moment. */
  private showBanner(message: string, isError = true) {
    if (!this.errorBanner) {
      this.errorBanner = this.add.text(this.scale.width / 2, this.scale.height - 4, '', {
        fontFamily: FONT_CJK.FAMILY,
        fontSize: `${FONT_CJK.SIZE}px`, resolution: FONT_CJK.RESOLUTION,
        color: hex(COLORS.TEXT),
        backgroundColor: '#ffffff',
        padding: { x: 4, y: 2 },
        align: 'center',
        wordWrap: { width: this.scale.width - 8 },
      }).setOrigin(0.5, 1).setDepth(1000);
    }
    this.errorBanner
      .setColor(hex(isError ? COLORS.ERROR : COLORS.TEXT))
      .setText(message)
      .setVisible(true);
    this.time.delayedCall(BANNER_AUTOHIDE_MS, () => this.errorBanner?.setVisible(false));
  }

  private handleShutdown() {
    this.disposed = true;
    this.clearBootText();
    this.host?.destroy();
    this.host = undefined;
    // Final teardown: free every editor_img_* texture. This is done here (not in
    // a screen's destroy) because screens are destroyed/recreated on navigation
    // round-trips where the textures must survive.
    removeEditorImageTextures(this);
  }
}
