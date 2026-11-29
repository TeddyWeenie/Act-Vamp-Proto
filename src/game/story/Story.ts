import type { Soundtrack } from '../../audio/Soundtrack';
import type { BuildingLook, SpriteLook } from '../../render/look';
import type { World } from '../World';
import type { CloseUpLens } from '../battle/Arena';
import type {
  BattleEffects,
  CameraCut,
  ClearanceMap,
  OcclusionWatch,
  ScreenProjector,
  ScreenShaker,
  SightMap,
  TimeFreeze,
  Updatable,
  WalkableSpace,
} from '../capabilities';
import type { ScriptedController } from '../control/ScriptedController';
import type { SwitchController } from '../control/SwitchController';
import type { CharacterController } from '../control/controller';
import type { Character } from '../entities/Character';
import type { RoomSource } from '../entities/RoomFactory';
import type { InteractInput, JournalInput } from '../input';
import type { SpriteSource, StillSource } from '../staging/Staging';
import type { ViewAngle } from '../logic/view';
import type { CameraFocus } from '../systems/CameraFocus';
import type {
  BattleScreen,
  CurtainScreen,
  DialogueScreen,
  EndingScreen,
  ForgeScreen,
  JournalScreen,
  PromptScreen,
  QuestScreen,
  ResultScreen,
  TitleScreen,
} from './screens';

/** 이야기가 플레이어에게 보여 주는 화면들. */
export interface StoryScreens {
  readonly dialogue: DialogueScreen;
  readonly result: ResultScreen;
  readonly prompt: PromptScreen;
  readonly quest: QuestScreen;
  readonly battle: BattleScreen;
  /** 문을 지날 때 화면을 덮는 막. */
  readonly curtain: CurtainScreen;
  readonly forge: ForgeScreen;
  /** 장을 마쳤을 때의 결말 화면. */
  readonly ending: EndingScreen;
  /** J로 펴는 여행 수첩. */
  readonly journal: JournalScreen;
  /** 저장한 여정이 있을 때 처음에 뜨는 이어하기 화면. */
  readonly title: TitleScreen;
}

/** 이야기를 무대에 올리는 데 필요한, 게임이 이미 만들어 둔 것들. */
export interface StoryKit {
  readonly world: World;
  readonly hero: Character<string>;
  /** 주인공의 조종을 갈아 끼우는 자리와, 거기에 끼울 플레이어 조종·연출 조종. */
  readonly control: SwitchController;
  readonly player: CharacterController;
  readonly heroLead: ScriptedController;
  readonly space: WalkableSpace & ClearanceMap;
  /** 건물이나 나무에 가려지면 그것을 옅게 해 줄 대상을 등록하는 곳. */
  readonly sight: OcclusionWatch & SightMap;
  readonly focus: CameraFocus;
  readonly lens: CloseUpLens & ScreenProjector & CameraCut;
  /** 센 타격 때 화면을 흔드는 것. 설정에서 끄면 흔들지 않는다. */
  readonly shaker: ScreenShaker;
  /** 음악과 효과음. */
  readonly sound: Soundtrack;
  /** 맞는 순간 세상을 잠깐 멈추는 것(히트 스톱). */
  readonly freeze: TimeFreeze;
  /** 전투의 시각 효과(타격 조각, 룬 탄)를 띄우는 것. */
  readonly effects: BattleEffects;
  readonly input: InteractInput & JournalInput;
  readonly look: SpriteLook & Pick<BuildingLook, 'groundShadow' | 'fadeRate'>;
  /** 인물의 동작 그림과 세워 놓을 그림을 불러오는 곳. */
  readonly art: SpriteSource & StillSource;
  /** 건물 안의 방을 세워 주는 곳. */
  readonly rooms: RoomSource;
  readonly angle: ViewAngle;
  /** 보통 때 화면 세로에 들어오는 월드 길이. */
  readonly viewHeight: number;
}

/** 이야기 한 편을 무대에 올리는 것. 다른 장(章)은 이 약속을 지키는 클래스를 더해 만든다. */
export interface Story {
  /** 인물의 그림을 불러와 무대에 올리고, 매 프레임 진행시킬 것을 돌려준다. */
  stage(kit: StoryKit): Promise<Updatable>;
}
