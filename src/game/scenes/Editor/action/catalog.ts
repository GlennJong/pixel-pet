/**
 * What the basic editor offers, and nothing else.
 *
 * Not derived from core.json: the basic editor is a fixed menu of things a
 * player understands, mapped onto whatever actions implement them. To change
 * what the user can edit, edit this table — the screens read it.
 *
 * Field order on each item:
 *   label     what the user sees
 *   actions   the action keys it edits; two for a left/right pair
 *   fields    what can be changed
 */

export type CatalogField =
  | 'animation'
  | 'hp'
  | 'coin'
  | 'dialogue'
  | 'portrait';

/**
 * A number that is not an action's effect:
 *
 *   drift    how much `stat` changes each tick while in `condition`
 *            (conditions.json)
 *   trigger  the value of `stat` at which the auto action for `action`
 *            fires (autoActions.json); its comparison stays as written.
 *            `below` / `above` name another trigger it must stay under or
 *            over: dying at a value revival also fires at would loop forever.
 */
export type NumberField =
  | { kind: 'drift'; label: string; condition: string; stat: string }
  | { kind: 'trigger'; label: string; action: string; stat: string; step?: number; below?: string; above?: string };

export interface CatalogItem {
  label: string;
  /** The actions it edits; also what its cell plays in the item list. */
  actions: string[];
  fields: CatalogField[];
  /** How much one ◀/▶ press changes a stat. Absent: 1. */
  steps?: Partial<Record<'hp' | 'coin', number>>;
  numbers?: NumberField[];
}

/**
 * The expressions a speaker can wear, in the order ◀/▶ cycles through them.
 * The prefix is the animation the dialogue box shows next to the line.
 */
export const PORTRAITS = [
  { prefix: 'face-normal', label: '喜' },
  { prefix: 'face-angry', label: '怒' },
  { prefix: 'face-sad', label: '哀' },
] as const;

/** Portraits are the atlas's `face-*` animations. */
export const PORTRAIT_PREFIX = 'face-';

export const isPortrait = (prefix: string) => prefix.startsWith(PORTRAIT_PREFIX);

/** 喜/怒/哀 for a known face; otherwise the name after `face-`. */
export function portraitLabel(prefix: string | undefined): string {
  if (!prefix) return '—';
  return PORTRAITS.find((p) => p.prefix === prefix)?.label ?? prefix.replace(PORTRAIT_PREFIX, '');
}

export interface CatalogGroup {
  id: string;
  label: string;
  /** One or two lines under the group's page in the editor's first screen. */
  description: string;
  items: CatalogItem[];
}

const LR = ['left', 'right'] as const;
const pair = (key: string) => LR.map((side) => `${key}-${side}`);
const TALK: CatalogField[] = ['dialogue', 'portrait'];

export const CATALOG: CatalogGroup[] = [
  {
    id: 'idle',
    label: '閒晃',
    description: '角色靜止時的閒置行為，可修改閒置動畫',
    items: [
      { label: '站立', actions: pair('stand'), fields: ['animation'] },
      { label: '閒置1', actions: pair('idle1'), fields: ['animation'] },
      { label: '閒置2', actions: pair('idle2'), fields: ['animation'] },
      { label: '移動', actions: pair('move'), fields: ['animation'] },
    ],
  },
  {
    id: 'care',
    label: '照顧',
    description: '吃飯與工作，可修改動畫、生命、金錢與台詞',
    items: [
      { label: '吃飯', actions: ['eat'], fields: ['animation', 'hp', 'coin', ...TALK] },
      { label: '工作', actions: ['work'], fields: ['animation', 'coin', ...TALK] },
    ],
  },
  {
    id: 'rest',
    label: '作息',
    description: '睡覺與起床，也是睡眠中其他動作的過場',
    items: [
      // Their performances are also the bridge every other action uses while
      // asleep — see gameConfig/rules.ts.
      { label: '睡覺', actions: ['sleep'], fields: ['animation', ...TALK] },
      { label: '起床', actions: ['wake'], fields: ['animation', ...TALK] },
    ],
  },
  {
    id: 'shop',
    label: '購買',
    description: '升級時的演出與台詞',
    items: [
      // One action for every level: the price lives in the auto action's
      // `each` rows, and a level's own line is a character variant. Both
      // belong to the level page (docs/game/editor/roadmap.md), not here.
      { label: '升級', actions: ['buy'], fields: ['animation', ...TALK] },
    ],
  },
  {
    id: 'life',
    label: '生死',
    description: '死亡、死亡中與復活的演出與台詞',
    items: [
      { label: '死亡', actions: ['die'], fields: ['animation', ...TALK] },
      // `lock` is what every action becomes while dead (conditions.json
      // redirect). The user only ever sees it as "how the pet looks dead".
      { label: '死亡中', actions: ['lock'], fields: ['animation', ...TALK] },
      { label: '復活', actions: ['revive'], fields: ['animation', ...TALK] },
    ],
  },
  {
    id: 'numbers',
    label: '數值',
    description: '生命的增減速度，與死亡、復活的門檻',
    items: [
      { label: '平時', actions: pair('stand'), fields: [], numbers: [
        { kind: 'drift', label: '生命增減', condition: 'normal', stat: 'hp' },
      ] },
      { label: '睡覺中', actions: ['sleep'], fields: [], numbers: [
        { kind: 'drift', label: '生命增減', condition: 'sleep', stat: 'hp' },
      ] },
      { label: '死亡', actions: ['die'], fields: [], numbers: [
        { kind: 'trigger', label: '死亡門檻', action: 'die', stat: 'hp', step: 10, below: 'revive' },
      ] },
      { label: '復活', actions: ['revive'], fields: [], numbers: [
        { kind: 'drift', label: '死亡中增減', condition: 'death', stat: 'hp' },
        { kind: 'trigger', label: '復活門檻', action: 'revive', stat: 'hp', step: 10, above: 'die' },
      ] },
    ],
  },
];

/**
 * Actions the basic editor deliberately leaves out. Listed, not just absent,
 * so a new action in core.json has to be placed somewhere on purpose.
 */
export const HIDDEN_ACTIONS: string[] = [];

export const catalogActions = () => CATALOG.flatMap((g) => g.items.flatMap((i) => i.actions));
