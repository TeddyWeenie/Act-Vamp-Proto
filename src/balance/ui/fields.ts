import { DEFAULT_BALANCE } from '../BalanceSheet';
import { ENCOUNTER_ORDER, encounterSpecs, encounterTitle } from '../../data/encounters';
import { HERO_ORDER, heroSpecs } from '../../data/party';

/** 시뮬레이터 화면의 입력 칸 하나. path는 수치 표 안의 자리다("heroes.wolf.hp"). */
export interface Field {
  readonly path: string;
  readonly label: string;
  readonly help?: string;
}

/** 입력 칸 묶음(화면의 카드 하나). */
export interface FieldGroup {
  readonly title: string;
  readonly subtitle?: string;
  readonly fields: readonly Field[];
}

/** 화면의 큰 칸(탭 하나). */
export interface FieldSection {
  readonly id: string;
  readonly title: string;
  readonly groups: readonly FieldGroup[];
}

const STAT_LABELS: Record<string, [string, string?]> = {
  hp: ['생명력 HP', '0이 되면 쓰러집니다.'],
  bp: ['배리어 BP', '보통 피해는 배리어부터 깎입니다. 깨지면 행동 게이지가 밀립니다.'],
  mp: ['마력 MP', '고유 기술과 지원 기술에 씁니다.'],
  atk: ['공격력', '기본 공격 피해 = 공격력 − 상대 방어력'],
  mag: ['마법력', '혈월 찌르기·룬 과부하의 피해에 들어갑니다.'],
  def: ['방어력', '받는 피해에서 이만큼 뺍니다(최소 1).'],
  spd: ['민첩', '행동 게이지가 차는 빠르기. 높을수록 자주 행동합니다.'],
  startAp: ['시작 게이지', '전투를 시작할 때 이미 찬 행동 게이지(100이면 바로 행동).'],
};

/** 명령 계수의 이름. 같은 이름이라도 명령마다 뜻이 조금 달라 도움말은 명령별로 단다. */
const COMMAND_LABELS: Record<string, Record<string, [string, string?]>> = {
  attack: { mpGain: ['때릴 때 MP 회복'] },
  guard: { barrier: ['방어 시 BP 회복', '방어 자세와 함께 배리어를 이만큼 채웁니다.'] },
  potion: { amount: ['회복약 HP 회복량', '가장 위급한 동료를 회복하고, 쓰러졌으면 일으킵니다.'] },
  'vampire.skill': {
    cost: ['MP 비용'],
    attackRatio: [
      '공격력 반영 비율',
      '피해 = 마법력 + 공격력 × 이 값. 배리어를 무시하고 생명력에 바로 들어갑니다.',
    ],
    drainRatio: ['흡혈 비율', '준 HP 피해 중 이만큼을 자기 생명력으로 되찾습니다.'],
  },
  'vampire.support': { cost: ['MP 비용'], amount: ['아군 전체 BP 회복량'] },
  'wolf.skill': {
    cost: ['MP 비용'],
    bonus: [
      '추가 피해',
      '피해 = 공격력 + 이 값, 배리어에는 파쇄 배율만큼 곱해 들어갑니다. 생명력은 깎지 않습니다.',
    ],
  },
  'wolf.support': { cost: ['MP 비용'], amount: ['아군 전체 BP 회복량', '쓴 사람은 방어 자세도 잡습니다.'] },
  'human.skill': {
    cost: ['MP 비용'],
    magicRatio: ['마법력 배율', '적 하나마다 피해 = 마법력 × 이 값 + 무기 강화 단계 × 아래 값'],
    weaponBonus: ['무기 강화당 추가 피해'],
    gaugeDelay: ['적 게이지 밀기', '맞은 적의 행동 게이지를 이만큼 뒤로 밉니다.'],
  },
  'human.support': {
    cost: ['MP 비용'],
    amount: ['HP 회복량', '가장 위급한 동료를 회복하고, 쓰러졌으면 일으킵니다.'],
  },
};

const field = (path: string, [label, help]: [string, string?]): Field => ({ path, label, help });

function heroGroups(): FieldGroup[] {
  const specs = heroSpecs(DEFAULT_BALANCE);
  return HERO_ORDER.map((id, i) => {
    const spec = specs[i]!;
    const numbers = DEFAULT_BALANCE.heroes[id]!;
    const stats = (['hp', 'bp', 'mp', 'atk', 'mag', 'def', 'spd'] as const).map((stat) =>
      field(`heroes.${id}.${stat}`, STAT_LABELS[stat]!),
    );
    const commands = spec.commands.flatMap((command) => {
      const table = COMMAND_LABELS[`${id}.${command.id}`] ?? COMMAND_LABELS[command.id] ?? {};
      return Object.keys(numbers[command.id]).map((key) => {
        const [label, help] = table[key] ?? [key];
        return field(`heroes.${id}.${command.id}.${key}`, [`${command.name} · ${label}`, help]);
      });
    });
    return { title: spec.name, subtitle: spec.role, fields: [...stats, ...commands] };
  });
}

function encounterGroups(): FieldGroup[] {
  const specs = encounterSpecs(DEFAULT_BALANCE);
  return ENCOUNTER_ORDER.flatMap((id) => {
    const enemies = specs[id].enemies.map((enemy) => ({
      title: enemy.name,
      subtitle: `${encounterTitle(id)}${enemy.boss ? ' · 보스' : ''}`,
      fields: (['hp', 'bp', 'atk', 'def', 'spd', 'startAp'] as const).map((stat) =>
        field(`encounters.${id}.enemies.${enemy.id}.${stat}`, STAT_LABELS[stat]!),
      ),
    }));
    const reward: FieldGroup = {
      title: `${encounterTitle(id)} 보상`,
      subtitle: '이기면 받는 것. 경험치가 모이면 레벨이 오릅니다.',
      fields: [
        field(`encounters.${id}.reward.xp`, ['경험치']),
        field(`encounters.${id}.reward.potions`, ['회복약']),
        field(`encounters.${id}.reward.gold`, ['은화']),
        field(`encounters.${id}.reward.shards`, ['혈정석']),
      ],
    };
    return [...enemies, reward];
  });
}

const RULE_GROUPS: FieldGroup[] = [
  {
    title: '시간 막대(액티브 턴)',
    fields: [
      field('rules.battle.gaugeRate', [
        '게이지 속도',
        '초당 민첩 × 이 값만큼 행동 게이지가 찹니다. 크면 전투 전체가 빨라집니다.',
      ]),
      field('rules.battle.gaugeFull', ['게이지 한도', '이만큼 차면 행동합니다.']),
      field('rules.battle.partyStartAp', ['아군 첫 사람 시작 게이지']),
      field('rules.battle.partyStartStep', ['뒷사람마다 시작 게이지 감소']),
      field('rules.battle.barrierRegen', ['아군 배리어 자연 회복(초당)']),
    ],
  },
  {
    title: '피해 규칙',
    fields: [
      field('rules.damage.guardRatio', ['방어 중 받는 피해 배율', '0.5면 절반만 받습니다.']),
      field('rules.damage.breakerRatio', ['파쇄의 배리어 배율', '강철 파쇄가 배리어에 주는 피해 배율.']),
      field('rules.damage.breakDelay', ['배리어 파괴 시 게이지 밀림']),
    ],
  },
  {
    title: '첫 선택의 보탬',
    subtitle: '오린 앞에서 고른 쪽에 따라 받습니다. 선택지 문구도 함께 바뀝니다.',
    fields: [
      field('rules.choice.potions', ['주민 대피(인간): 회복약']),
      field('rules.choice.barrier', ['방호선(늑대인간): 전원 배리어 한도']),
      field('rules.choice.gold', ['계약 조사(뱀파이어): 은화']),
    ],
  },
  {
    title: '성장과 장비',
    subtitle:
      '레벨과 강화는 뒤 전투 시뮬레이션에 반영됩니다(앞 전투 보상으로 레벨이 오르고 대장간에서 강화한 뒤 싸움).',
    fields: [
      field('rules.growth.xpPerLevel', ['레벨업 경험치', '다음 레벨까지 필요한 경험치 = 지금 레벨 × 이 값.']),
      ...(['hp', 'bp', 'mp', 'atk', 'mag', 'def', 'spd'] as const).map((stat) =>
        field(`rules.growth.perLevel.${stat}`, [`레벨업 시 ${STAT_LABELS[stat]![0]}`]),
      ),
      field('rules.growth.weaponStep', ['무기 강화 1단계 공격력']),
      field('rules.growth.armorStep', ['방어구 강화 1단계 배리어']),
      field('rules.growth.heavyAtk', ['중량형 무기 공격력 덤']),
      field('rules.growth.heavySpd', ['중량형 무기 민첩 손해']),
    ],
  },
  {
    title: '룬 대장간',
    subtitle:
      '단계 n에서 n+1로 올리는 값 = 기본값 + n × 늘어나는 값. 보스전 시뮬레이션의 대장간 강화에 반영됩니다.',
    fields: [
      field('rules.forge.baseGold', ['+1 강화 은화']),
      field('rules.forge.goldStep', ['단계마다 더 드는 은화']),
      field('rules.forge.baseShards', ['+1 강화 혈정석']),
      field('rules.forge.shardStep', ['단계마다 더 드는 혈정석']),
      field('rules.forge.maxLevel', ['최대 강화 단계']),
    ],
  },
  {
    title: '시작 물자',
    fields: [
      field('supplies.potions', ['회복약']),
      field('supplies.gold', ['은화']),
      field('supplies.shards', ['혈정석']),
    ],
  },
];

/** 시뮬레이터 화면에 늘어놓는 입력 칸 전부. 수치 표의 모든 숫자가 한 번씩 나온다(검사로 확인). */
export const FIELD_SECTIONS: readonly FieldSection[] = [
  { id: 'heroes', title: '아군', groups: heroGroups() },
  { id: 'enemies', title: '적과 보상', groups: encounterGroups() },
  { id: 'rules', title: '전투 규칙', groups: RULE_GROUPS },
];
