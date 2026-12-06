# 코드 구조

이 저장소의 코드는 객체지향으로 구성하고, 객체지향의 네 가지 특성과 SOLID 원칙을 따릅니다.
새 코드를 더할 때도 이 문서의 방식을 지켜 주세요.

## 폴더

```
src/
  main.ts                  시작점. 화면(DOM)과 이야기를 만들어 GameFactory에 넘기고 게임을 실행한다
  balance/                 전투 수치 표(BalanceSheet), 저장(BalanceStore), 시뮬레이터 엔진(sim/)과 화면(ui/, /balance 주소)
  battle/                  전투 규칙: Combatant(아군 PartyMember, 적 Enemy), Command(기술), Battle(한 판의 진행), Supplies
  story/                   이야기의 수치와 진행: Campaign(일행, 물자, 단계, 야영), Conversation(대화 한 묶음)
  progress/                전투 밖의 성장과 기록: Forge(장비 강화·무기 바꿔 들기), SaveCodec(저장 글자 ↔ 상태, 검증), SaveSlot(저장·이어하기), SaveStore(저장소 약속과 구현)
  core/rules.js            3D 프로토타입의 전투 규칙 원본. 새 클래스와 결과가 같은지 견주는 기준으로 남겨 둔다
  data/                    바꿔 끼우는 내용: 대사, 스프라이트 표, 마을 배치, 전투 수치(balance.json), 캐릭터·전투 짜임, 장면 배치
  game/
    Game.ts                매 프레임의 박자(진행, 카메라, 그리기)
    GameFactory.ts         객체를 만들어 서로 이어 주는 곳
    World.ts               장면에 있는 모든 것을 맡는다
    Sequence.ts            여러 가지를 순서대로 진행시킨다(이야기 → 월드)
    capabilities.ts        객체끼리 주고받는 약속(작은 인터페이스들)
    input.ts               키보드와 포인터 입력
    entities/              장면에 놓이는 것: Entity, Character, CardinalHero, StandIn, Building, Prop, Ground, BattleGround, Room(건물 안의 방)
    states/                캐릭터의 행동 상태: 대기, 걷기, 공격
    control/               캐릭터를 조종하는 방법: 키보드, 클릭, 플레이어, 연출(Scripted), 갈아 끼우기(Switch), 따라 걷기(Trail, Escort)
    systems/               여러 객체에 걸친 규칙: 충돌 지도, 가림 검사, 카메라 초점
    staging/               카메라 구도와 그에 딸린 그림·배치의 묶음: Staging, IsoStaging(기본, 45도 돌린 아이소메트릭), TopStaging(?view=top), QuarterStaging(?view=quarter)
    story/                 이야기 진행: StoryDirector, 장면(TalkScene, ResultScene, PassageScene, ForgeScene), 자리(Hotspot), 화면 약속(screens), 제1장 조립(Chapter1Story), 대장간 조립(ForgeWing), 마을 주민·곁가지 전투 조립(VillageWing)
    battle/                그 자리 전투의 연출: BattleScene, BattleActor(아군·적), Arena, StrikeStyle(공격 방식), ImpactDirector(타격감)
    logic/                 계산만 하는 순수 함수(방향, 충돌, 가림, 프레임, 그림자 모양, 전투 대형)
  audio/                   소리: Soundtrack(약속), SoundSystem(WebAudio 효과음 + audio 요소 음악), 장식자(SoundingEffects, SoundingImpact, MusicHold), UiSounds
  settings/                플레이어 설정: GameSettings(음량·흔들림, 브라우저에 저장), ShakeGate(흔들림 끄기)
  render/                  화면 표현: 카메라, 스프라이트, 모델 보관소, fx/(이펙트 그림판 FxSheets)
    look.ts                화면 느낌의 약속(SceneLook)과 공통 뼈대(BaseLook)
    FlatLook.ts            기본 화면. 테두리 선 없이 텍스처 색을 그대로 쓴다(종이 오리기 화풍)
    InkLook.ts             비교용(?look=ink). 기본 화면에 건물 테두리 선만 더한다
    CartoonSceneLook.ts    카툰 화면. cartoon 모듈을 게임의 약속에 맞춰 잇는다
    cartoon/               카툰 렌더링 모듈(명암, 외곽선, 색 평탄화, 조명, 색 보정). 수치는 settings.ts
  ui/                      HTML로 그리는 화면: 첫 화면(FrontTitleView), 설정(SettingsView), 일시 정지(PauseView), 대화창, 전투 화면, 결과 카드, 할 일, 말 걸기 안내, 대장간 화면, 문을 지날 때의 막
tests/                     단위 테스트
```

## 객체지향의 네 가지 특성

### 추상화

- `Entity`는 장면에 놓이는 모든 것의 추상 클래스입니다. `World`는 건물인지 캐릭터인지 묻지 않고 `root`를 무대에 올리고 `update`만 부릅니다.
- `Character`는 걸어 다니는 캐릭터의 추상 클래스입니다. 위치, 방향, 상태 전환은 여기서 처리하고, "자세를 어떤 그림으로 보여 줄지"만 비워 둡니다.
- `capabilities.ts`의 인터페이스는 상대가 무엇인지 대신 무엇을 할 수 있는지만 말합니다. 길을 막는 것(`Obstacle`), 딛고 올라설 것(`Raised`), 가리는 것(`Occluder`), 걸을 수 있는 공간(`CollisionSpace`)과 바닥 높이(`Terrain`), 동작 그림(`SpriteAnimator`) 등입니다.

### 상속

```
Entity
├─ Character (추상)
│   ├─ CardinalHero    앞·뒤·왼쪽·오른쪽 그림을 가진 인물(리시엔, 볼프, 에다)
│   ├─ StandIn         자세 하나에 그림 하나를 쓰는 인물(적. 왼쪽 그림 하나를 오른쪽으로 갈 때만 뒤집는다)
│   └─ Hero            앞·뒤 3/4 그림을 뒤집어 쓰는 주인공(예전 쿼터뷰, 비교용)
├─ Building            벽은 길을 막고 계단은 밟고 올라서게 하며, 캐릭터를 가리면 옅어진다. 정면에 따로 그린 조각(문, 꽃 상자, 등불)을 단다
├─ Prop                세워 놓는 그림 한 장(나무, 울타리, 오린, 동력로)
├─ Ground              바닥
├─ BattleGround        전투가 벌어지는 자리의 바닥에 깔리는 어두운 타원
└─ MoveMarker          클릭 이동 목적지 표시

Combatant (추상)       생명력, 배리어, 행동 게이지, 방어 자세
├─ PartyMember         마력, 능력치, 장비, 성장, 가진 명령
└─ Enemy               공격력, 민첩

Command (추상)         차례가 온 아군이 고르는 행동
├─ BasicAttack, PiercingDrain(관통), BarrierBreak(파쇄), Overload(전체 공격)
└─ RallyBarrier, Mend(수복), Guard, Potion

BattleActor (추상)     전투 수치와 장면 속의 몸을 잇는다
├─ AllyActor           쓰러지면 눕고, 회복되면 일어난다
└─ FoeActor            쓰러지면 사라진다

StrikeStyle (약속)     공격 한 번을 어떻게 보여 줄지
├─ CloseStrike         근접형: 대상 앞까지 달려가 때리고 제자리로 돌아온다
└─ CastStrike          원거리형: 제자리에서 룬 탄을 쏘고, 탄이 닿으면 맞는다

CharacterState (추상)
├─ IdleState
├─ WalkState
└─ AttackState

BaseLook (추상)
├─ FlatLook            조명과 후처리 없는 화면(기본)
│  └─ InkLook          건물 테두리 선을 더한 화면(비교용)
└─ CartoonSceneLook    카툰 화면(비교용)
```

볼프와 에다는 주인공과 같은 `CardinalHero`로, 적은 `StandIn`으로 섭니다. 그리는 방식이 다른 인물이 생기면
`Character`를 상속해 `clipFor`(자세와 방향을 어떤 그림으로 보여 줄지)만 구현하면 됩니다.

### 다형성

- **행동 상태**: `Character`는 지금 상태의 `update`를 부를 뿐이고, 대기·걷기·공격이 각자 다르게 움직이며 다음 상태를 돌려줍니다. 피격, 시전, 쓰러짐은 상태 클래스를 더하면 됩니다.
- **조종**: `MoveSource`를 구현한 `KeyboardMove`와 `PointerMove`를 `PlayerController`가 우선순위대로 묶습니다. 길 찾기나 AI도 같은 인터페이스로 들어옵니다.
- **화면 느낌**: `SceneLook`을 구현한 `FlatLook`(기본. 선 없이 텍스처 색 그대로), `InkLook`(`FlatLook`을 이어받아 건물 테두리 선만 더함, `?look=ink`), `CartoonSceneLook`(비교용)을 갈아 끼웁니다. 기본 화면은 고른 화면 느낌을 `AtmosphereLook`으로 감싸 빛 효과를 덧입히고(`?air=off`로 끔), 이 조립은 `src/main.ts`에서만 합니다. 건물은 `look.dress(model)`로 겉모습을 입고 불투명도만 알려 주며, `Game`은 `look.render(...)`에 그리기를 맡깁니다. 주소에 `?look=cartoon`을 붙이면 카툰 화면으로 바뀝니다.
- **카메라 구도**: `Staging`을 구현한 `IsoStaging`(기본, 50도로 내려다보고 45도 돌린 아이소메트릭), `TopStaging`(돌리지 않은 탑뷰, `?view=top`), `QuarterStaging`(예전 45도 쿼터뷰, 비교용)을 갈아 끼웁니다. 대형, 싸움터, 이펙트, 방은 카메라를 돌린 각(`azimuth`)을 받아 화면 기준으로 자리를 잡으므로 어느 구도에서나 아군은 화면 왼쪽, 적은 오른쪽에 섭니다. 구도마다 카메라 각도, 보는 거리, 그 각도에 맞게 그린 주인공, 보기 좋은 마을 배치가 함께 바뀌므로 한 묶음으로 둡니다. 주소에 `?view=quarter`를 붙이면 쿼터뷰로 바뀝니다.
- **방향 정하기**: `FacingRule`을 구현한 `DiagonalFacing`(앞 3/4·뒤 3/4 두 그림)과 `CardinalFacing`(앞·뒤·왼쪽·오른쪽 네 그림)을 캐릭터가 넘겨받아 씁니다. 그림 이름을 고르는 일은 `Hero`와 `CardinalHero`가 각자 `clipFor`로 맡습니다.
- **월드**: 모든 `Entity`를 한 줄로 세워 같은 `update`를 부릅니다.
- **전투 명령**: `Battle`은 차례가 온 아군이 가진 `Command`의 `perform`을 부를 뿐이고, 관통인지 파쇄인지 수복인지는 각 명령 클래스가 처리합니다. 새 기술은 클래스를 더하고 `data/party.ts`의 목록에 넣습니다.
- **이야기 장면**: `StoryDirector`는 `StoryScene`의 `begin`, `update`, `next`만 부릅니다. 대화(`TalkScene`), 전투(`BattleScene`), 결과(`ResultScene`)가 각자 다르게 진행하고 다음 장면을 정합니다.
- **화면**: 장면은 `screens.ts`의 약속(`DialogueScreen`, `BattleScreen` 등)에만 기대고, 실제 화면은 `src/ui/`의 HTML 구현이 맡습니다. 테스트는 가짜 화면을 끼워 브라우저 없이 전투 장면을 끝까지 돌립니다.
- **쓰러진 모습**: `BattleActor.refresh`를 아군(`AllyActor`)은 눕는 것으로, 적(`FoeActor`)은 사라지는 것으로 구현합니다.
- **공격 방식**: `BattleScene`은 때리는 사람의 `StrikeStyle`이 준 연출 토막(다가가기, 쏘기, 돌아오기)을 그대로 줄 세울 뿐입니다. 누가 근접형인지는 `data/chapter1Scene.ts`의 `reach`가 정합니다. 새 방식(돌진기, 연타)은 클래스를 더합니다.

### 캡슐화

- 필드는 모두 `private`이고, 밖에서 필요한 값만 읽기 전용 getter로 내놓습니다(`Character.position`, `Building.opacity`, `PointerMove.destination`).
- 상태 클래스는 `CharacterActions`라는 좁은 창구로만 캐릭터를 다룹니다. 캐릭터의 스프라이트나 충돌 공간을 직접 만지지 못합니다.
- 장비 강화 단계와 무기 형태는 `PartyMember` 안에 감춰 두고, 값을 치르는 일은 `Forge`만 합니다. `Forge`는 물자(`Supplies.spend`)가 모자라면 아무것도 바꾸지 않습니다. 강화된 공격력과 배리어 한도는 `PartyMember`가 스스로 계산합니다.
- 저장 파일을 믿을 수 있는지는 `SaveCodec`만 판단합니다. 깨졌거나 말이 안 되는 값(레벨 0, 강화 +4, 일행 순서 바뀜, 선택 없이 진행된 단계)은 통째로 버리고, 불러오기는 아무것도 바꾸지 않습니다. 한도를 넘는 생명력·배리어·마력은 `PartyMember.load`가 한도로 깎습니다.
- 전투 수치(`Combatant`의 생명력, 배리어, 행동 게이지)는 밖에서 직접 고치지 못하고 `takeDamage`, `heal`, `charge` 같은 행동으로만 바뀝니다. 전투에서 지면 `Campaign.save()`로 떠 둔 상태를 `load()`로 되돌립니다.
- 대화가 어디까지 왔는지는 `Conversation`만 알고, 대화창(`DialogueView`)은 그것을 그리기만 합니다.
- 캐릭터는 "왼쪽을 본다"는 사실만 스프라이트에 알립니다(`SpriteAnimator.faceLeft`). 그림이 원래 어느 쪽을 보고 그려졌는지(`SpriteClip.faces`)와 실제로 뒤집을지는 `SpriteView`만 압니다. 그림을 다시 그려 방향이 바뀌어도 표의 값 하나만 고치면 됩니다.
- 모델 캐시(`ModelLibrary`), 그림 캐시(`TextureLibrary`), 그림자 텍스처(`FlatLook`)처럼 함께 쓰는 자원은 전역 변수가 아니라 맡은 객체 안에 둡니다.

## SOLID

| 원칙            | 적용                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 단일 책임       | 저장은 글자 바꾸기(`SaveCodec`), 두는 곳(`SaveStore`), 둘을 잇기(`SaveSlot`)로 나눴고, 언제 저장할지는 이야기 쪽이 정합니다. `Game`은 박자, `World`는 등록과 진행, `CollisionMap`은 충돌, `OcclusionSystem`은 가림, `GameFactory`는 조립만 맡습니다. 불러오기(`SpriteFactory`, `ModelLibrary`)와 보여 주기(`SpriteView`, `Building`)도 나눴습니다. 전투는 규칙(`Battle`), 연출의 박자(`BattleScene`), 싸움터 꾸미기(`Arena`), 화면 표시(`BattleView`)를 서로 다른 클래스가 맡습니다. |
| 개방-폐쇄       | 새 물체는 `Entity`를 상속해 `world.add()`하면 끝입니다. `World`가 능력(`isObstacle`, `isRaised`, `isOccluder`)을 보고 알맞은 곳에 등록하므로 기존 클래스를 고치지 않습니다. 새 행동은 상태 클래스, 새 조종은 `MoveSource`, 새 화면 느낌은 `SceneLook` 구현을 더합니다. 새 기술은 `Command`, 새 장면은 `StoryScene`, 새로 말을 걸 사람이나 조우는 `Hotspot`, 새 장(章)은 `Story` 구현을 더하고, `Battle`과 `StoryDirector`는 고치지 않습니다.                                         |
| 리스코프 치환   | `Entity`가 필요한 곳에는 어떤 하위 클래스든, `SpriteAnimator`가 필요한 곳에는 실제 스프라이트든 테스트용 가짜든 그대로 들어갑니다. 테스트가 이것을 확인합니다.                                                                                                                                                                                                                                                                                                                       |
| 인터페이스 분리 | 입력은 `AxisInput`, `ActionInput`, `InteractInput`, `PointerInput`, `ZoomInput`으로, 이야기 화면은 `DialogueScreen`, `BattleScreen`, `ResultScreen`, `PromptScreen`, `QuestScreen`으로, 화면 느낌은 `SpriteLook`, `BuildingLook`, `GroundLook`, `FrameLook`으로 나눠 쓰는 쪽이 필요한 것만 받습니다.                                                                                                                                                                                 |
| 의존성 역전     | `Character`는 `CollisionSpace`, `CharacterController`, `SpriteAnimator` 인터페이스에만 기대고, 실제 구현은 `GameFactory`가 생성자로 넣어 줍니다. 그래서 캐릭터 로직을 브라우저 없이 테스트할 수 있습니다. 이야기도 같습니다. `Chapter1Story`는 화면 약속과 `StoryKit`을 넘겨받고, 어떤 화면 구현을 쓸지는 `main.ts`만 정합니다. `SaveSlot`은 `SaveStore` 약속에만 기대므로 브라우저 저장소 대신 메모리 저장소를 끼워 검사합니다.                                                     |

## 한 프레임의 흐름

1. `Game`이 휠 입력으로 확대·축소를 반영합니다.
2. 이야기(`StoryDirector`)가 먼저 돕니다.
   - 탐색 중이면 주인공 가까이의 자리(`Hotspot`)를 살펴 안내를 띄우거나 장면을 엽니다.
   - 장면 중이면 그 장면을 진행시키고, 끝나면 다음 장면으로 넘기거나 탐색으로 돌아갑니다. 장면 중에는 주인공의 조종이 연출(`ScriptedController`)로 넘어가 있습니다.
   - `Escort`가 주인공이 지나온 길을 기록해 동료가 따라 걷게 합니다.
3. `World.update`가 모든 `Entity.update`를 부릅니다.
   - 캐릭터(주인공, 동료, 적): 현재 상태가 조종자에게 의사를 묻고, 걷거나 공격하고, 스프라이트를 갱신합니다.
   - `Building`과 `Prop`: 가리는 중이면 옅어지고, 아니면 조금씩 돌아옵니다.
4. `OcclusionSystem`이 주인공, 동료, 적 가운데 누구라도 가리는 건물과 소품을 찾아 알려 줍니다.
5. 카메라가 초점(`CameraFocus`: 보통은 주인공, 전투 중에는 대형의 가운데)을 따라가고, 화면 느낌(look)이 장면을 그립니다.

## 클릭 이동

- 바닥을 누르면 `PointerMove`가 `logic/pathfind.ts`의 `findPath`로 길을 찾고, 그 점들을 차례로 따라 걷습니다. 곧장 갈 수 있으면 곧장 갑니다.
- 길 찾기는 바닥을 0.4 칸으로 나눈 A*입니다. 칸이 비었는지는 `CollisionMap.isClear`(건물 벽, 소품, 계단, 구역 경계)에 주인공 발밑 반지름(`Staging.heroRadius`)을 넣어 묻고, 필요한 칸만 잽니다. 대각선은 양옆이 비었을 때만 지나 모서리를 깎지 않습니다.
- 찾은 칸은 곧장 갈 수 있는 구간끼리 이어 붙여(`isPathClear`) 꺾이는 곳만 남깁니다.
- 누른 곳이 계단 위처럼 설 수 없는 자리여도 가까운 빈 칸까지 가서 마지막은 곧장 걸어 들어갑니다(대장간 문 계단). 건물 한가운데처럼 멀면 그 앞 빈자리에서 멈춥니다.

## 그 자리에서 벌어지는 전투

전투는 화면을 바꾸지 않고 걷던 자리에서 벌어집니다. `BattleScene`이 시작되면 다음 순서로 진행합니다.

1. `Campaign.save()`로 지금 상태를 떠 두고 `Campaign.engage()`로 전투(`Battle`)를 엽니다.
2. 주인공과 적 무리의 가운데에서 가장 가까운 빈자리를 `findClearFormation`으로 찾습니다. 모든 자리가 `CollisionMap.isClear`를 통과해야 하므로, 건물·소품·계단과 겹치는 대형은 고르지 않습니다.
   그중에서도 아무도 나무나 건물 뒤에 가리지 않는 자리(`OcclusionSystem.isInSight`)를 먼저 고르고, 그런 자리가 없을 때만 겹치지만 않는 자리에 섭니다.
3. 모두 자기 자리로 걸어갑니다(`GoTo`). 길이 막혀 못 닿은 사람은 정해진 시간이 지나면 자리로 바로 옮깁니다.
4. `Arena`가 바닥에 어두운 타원을 깔고 카메라를 대형에 모읍니다. 위아래 검은 띠는 전투 화면(`BattleView`)이 답니다.
5. `Battle.tick`과 `Battle.act`가 내놓는 일(`BattleEvent`)을 연출 토막으로 바꿔 차례로 보여 줍니다. 연출이 도는 동안에는 규칙의 시간을 흘리지 않습니다.
6. 이기면 `Campaign.claim`으로 보상을 받고, 지면 떠 둔 상태로 되돌린 뒤 다시 도전합니다.

대형은 아군이 왼쪽, 적이 오른쪽에 서는 것으로 정했습니다(`DEFAULT_FORMATION`). 그래서 전투 동작 그림은 아군은 오른쪽을 보는 것, 적은 왼쪽을 보는 것만 있으면 됩니다.

### 공격과 타격감

- 근접형(리시엔, 볼프, 파수기, 잔향)은 대상 앞, 무기가 닿는 자리까지 평소의 3배쯤 빠르게 달려가 때리고 돌아옵니다. 그 자리는 대상보다 조금 화면 앞쪽이라 때리는 쪽이 늘 앞에 보입니다.
  가는 길에 나무나 건물이 있으면 `logic/route.ts`의 `planRoute`가 옆으로 비켜선 자리를 하나 거쳐 가는 길을 찾습니다(`FollowRoute`). 캐릭터는 벽이나 나무를 뚫고 지나가지 않습니다.
- 원거리형(에다)은 제자리에서 술식을 그리고, 대상마다 룬 탄이 하나씩 날아갑니다. 탄이 닿은 다음에 맞습니다.
- 맞는 순간은 `ImpactDirector`가 맡습니다. 맞은 무게(`weighHit`: 스침, 보통, 센 타격)에 따라 크기만 달리해서 넷을 함께 씁니다.
  1. 종이 조각과 오려 낸 별(`PaperEffects`): 몸에 들어가면 흰색·붉은색 조각, 배리어에만 맞으면 푸른 조각, 배리어가 깨지면 유리 조각과 고리.
  2. 히트 스톱(`HitStop`): 월드의 시간만 0.03~0.13초 멈춥니다. 이야기와 카메라는 그대로 흐르고, 겹쳐 멈추면 가장 긴 것 하나만 지킵니다.
  3. 번쩍임과 넉백: 맞은 그림 위에 하얀 실루엣을 잠깐 겹치고(`SpriteView.flash`), 보이는 자리만 뒤로 밀었다가 종이처럼 흔들리며 돌아옵니다(`logic/recoil.ts`). 실제 자리는 그대로라 충돌·대형 계산과 다투지 않습니다.
  4. 화면 흔들림(`QuarterCamera.shake`): 배리어 파괴나 쓰러뜨린 한 방처럼 센 타격에만 씁니다. 자주 흔들면 어지럽고 오히려 덜 세 보이기 때문입니다.
- 효과 그림은 Higgsfield로 만든 종이 오리기 그림판(`public/assets/fx/*.webp`, 3×2칸 6장면)을 넘겨 보여 줍니다(`FxSheets`, `PaperEffects.Flipbook`). 월드 시간으로 넘기므로 히트 스톱 동안 함께 멈춥니다. 근접 공격이 맞는 순간에는 베기 자국(`slash`), 회복·배리어·방어에는 피어나는 그림(`mend`)이 뜹니다.
- 근접형이 적에게 달려들고 돌아올 때는 걷기가 아니라 달리기 그림을 씁니다. 걷는 속도의 `RUN_PACE`(1.6)배 이상으로 움직이면 걷기 상태가 `run` 자세를 고르고, 달리기 그림이 없는 인물(에다, 대장장이)은 하위 클래스가 걷기 그림으로 바꿔 보여 줍니다.
- 적이 쓰러지면 넉백과 번쩍임을 다 보여 준 뒤 `ImpactFeedback.dissolve`가 찢어진 종이 구름(`vanish` 그림판, 종이 찢는 소리)을 띄우고 몸을 구겨지듯 주저앉히며 옅게 한 다음 감춥니다(`Character.vanish`). 때린 쪽이 돌아가는 동안 함께 진행됩니다. 진 전투를 다시 하면 `Character.restore`로 되돌립니다.
- 공격 방식(`StrikeStyle`)은 사람마다 하나를 기본으로 갖고, 기술마다 따로 정할 수도 있습니다(`Performer.skills`). `BattleScene`은 내린 명령의 이름을 함께 넘기고 `BattleActor.styleFor`가 고릅니다. 전투 규칙은 건드리지 않고 보이는 것만 바뀝니다.
  - 리시엔의 혈월 찌르기(`BloodMoonThrust`): 달려가 찌르는 순간 대상 뒤로 붉은 초승달과 베인 자국이 뜨고, 제자리로 돌아온 뒤 대상에게서 붉은 기운이 리시엔에게 날아옵니다. 흡혈한 양은 리시엔 머리 위에 "흡혈 +N"으로 뜹니다.
  - 재의 종지기의 내려치기(`BellSlam`): 맞는 사람의 발밑에서 주황·잿빛 충격 고리가 퍼지고 불티가 튑니다.
- 맞는 그림(`rightHurt`)은 리시엔만 있습니다. 맞으면 `Character.wince`가 맞는 자세(`HurtState`)로 바꾸고 그림이 끝나면 다시 섭니다. 그림이 없는 인물과 방향에서는 자세를 바꾸지 않고 번쩍임과 넉백만 씁니다.

### 핵심부 보스전

- 첫 전투를 이긴 뒤(진행 단계 2) 동력로 옆 핵심부 입구(`CORE_GATE`)에 다가가 `E`를 누르면, 숨어 있던 재의 종지기와 혈정석 파수기가 나타나고 대화(`REACTOR_CORE`) 뒤에 싸움이 붙습니다.
- 이기면 `AFTER_BOSS` 대화와 고른 길에 맞는 맺음말이 이어집니다. 지면 다시 도전합니다. 전투 하나는 `Chapter1Story`의 `fight`가 만들고, 이긴 뒤에는 여정을 저장합니다.
- 보스의 키는 3.9로 일행(2.4)보다 훨씬 크고, 카메라는 대형에서 가장 큰 사람에 맞춰 화면에 담습니다.

### 전투 화면의 배치

정보와 명령은 모두 캐릭터 곁에 둡니다. 눈이 캐릭터를 떠나지 않아도 누가 얼마나 버티는지, 지금 누구 차례인지 알 수 있게 하려는 것입니다.

- `BattleScene`은 매 프레임 모든 전투원의 발밑과 머리 위가 화면 어디에 보이는지(`Standing`)를 `BattleScreen.arrange`로 알려 줍니다. 장면은 이름표가 어떻게 생겼는지 모릅니다.
- 화면은 `src/ui/battle/`의 부품으로 나뉘고, `BattleView`는 부품을 놓고 잇기만 합니다.
  - `StatusPlate`(정보창): 평소에는 발밑의 막대 두 줄(HP, 배리어)만 보입니다. 차례가 오거나, 겨눠지거나, 마우스를 올리거나, `Shift`를 누르고 있으면 캐릭터 옆에 이름과 숫자가 적힌 이름표로 펼쳐집니다. 아군(`AllyPlate`)은 몸 왼쪽에 펼쳐지고 MP를 더 보여 주며, HP가 30% 아래로 내려가면 줄인 상태에서도 숫자가 붙고 테두리가 깜빡입니다. 적(`FoePlate`)은 몸 오른쪽에 펼쳐지고, 쓰러지면 사라집니다. 머리 위는 피해 숫자가 떠오르는 자리라 비워 둡니다.
  - `ArcMenu`(부채꼴 명령 메뉴): 차례가 온 캐릭터의 앞쪽에 명령이 호를 그리며 펼쳐집니다. 이름은 늘 보이고 가리키는 명령만 설명이 펼쳐집니다. 앞에 선 동료의 몸과 발밑 막대를 가리지 않게 위나 아래로 비킵니다(`BattleView.arcRoom`).
  - `TurnTimeline`(시간 막대): 액티브 턴이 눈에 보이도록 모두의 행동 게이지를 한 줄의 시간 위에 늘어놓습니다. 아군은 선 위, 적은 선 아래를 달리고, 시간이 흐르는 동안 저마다의 빠르기로 오른쪽 끝 "행동" 문을 향해 나아갑니다. 문에 닿은 아군 앞에서 시간이 멈추고, 왼쪽 표시가 "시간 흐름", "시간 정지", "행동 중"을 알려 줍니다. 행동을 마치면 왼쪽 끝으로 돌아가고, 파쇄나 룬 과부하로 게이지가 밀리면 뒤로 미끄러지며 "지연"이 뜹니다. 살짝 들썩이는 말은 `Battle.upcoming`이 내다본 다음 차례입니다. 판, 말의 테두리(아군은 금빛·붉은 테, 적은 가시 돋친 보랏빛 테), 모래시계, "행동" 문은 종이 오리기 그림이고(`data/timelineArt.ts`), 말 안의 얼굴은 게임 속 서 있는 그림에서 머리만 오려 낸 것입니다. 게이지 비율은 `Battle.readiness`가 주고, 막대는 `TimelineSource` 약속에만 기댑니다.
  - `CommandPicker`(고르는 흐름): 명령 고르기, 대상 겨누기, 전달의 순서를 맡습니다. 화면 요소를 전혀 모르기 때문에 브라우저 없이 검사합니다(`tests/commandPicker.test.ts`).
- 명령이 누구를 향하는지는 명령 자신이 압니다(`Command.aim`: 적 하나, 적 전체, 대상 없음). 적 하나를 향하는 명령이고 살아 있는 적이 여럿일 때만 대상 확인 단계가 생기고, 그때 적 둘레에 표적이 뜹니다. 새 명령을 더해도 화면 코드는 고치지 않습니다.
- 전투 화면의 크기는 모두 화면 높이에 맞춘 em 단위라, 창 크기가 달라져도 캐릭터와 이름표의 비율이 같습니다.
- 화면 아래를 비워 둘 필요가 없어져서 `FieldArena`는 대형을 화면 가운데에 크게 담습니다.

## 결말, 여행 수첩, 이어하기

- 보스를 쓰러뜨리면 `EndingScene`이 결말 화면(`EndingView`)을 엽니다. 첫 선택(주민, 군단, 귀족)마다 그림(`public/assets/endings/`)과 첫 문장이 다릅니다. 고를 수 있는 것은 마을로 돌아가기, 수첩 보기(닫으면 결말로 돌아옴), 새로운 여정(두 번 눌러야 저장을 지움)입니다. 보스를 쓰러뜨린 뒤에는 핵심부 입구에서 결말을 다시 볼 수 있습니다.
- 여행 수첩(`J`)은 `StoryDirector`의 단축키(`Shortcut`)로 열립니다. 단축키는 장면이 도는 동안에도 읽어서 비우므로, 대화 중에 누른 `J`가 나중에 수첩을 여는 일은 없습니다.
- 수첩의 쪽은 `JournalBook`이 엮습니다: 여정 기록(지금 할 일, 지나온 일, 일행의 레벨과 장비, 물자), 세계와 인물, 안내. 지나온 일은 `Chronicle`이 진행 단계와 첫 선택에서 그때그때 다시 쓰므로 저장 형식을 늘리지 않았습니다. 문구는 `data/journal.ts`에 있습니다.
- 저장한 여정이 있으면 시작할 때 `TitleScene`이 이어하기 화면(`TitleView`)을 엽니다(`StoryDirector.open`). 이어서 하면 `JourneyArchive.restore`(실제로는 `SaveSlot`)로 여정을 덮고, 첫 전투 전이면 동력로 앞의 적을 다시 세웁니다. 처음부터 하면 저장을 지웁니다. 저장이 없으면 화면 없이 바로 시작합니다.

## 건물 안(대장간)

- 건물 안의 방(`Room`)은 마을에서 멀리 떨어진 곳(z −80 부근)에 같은 월드 안에 세웁니다. 인형의 집처럼 앞벽이 없어 카메라가 앞쪽 위에서 방 안을 내려다봅니다. 앞벽이 있으면 방 안의 캐릭터를 가립니다.
- 방은 `WalkArea`를 알려 주고, 월드가 그것을 충돌 지도(`CollisionMap.addArea`)에 따로 떨어진 구역으로 등록합니다. 걸을 때는 지금 선 구역 밖으로 나가지 못하므로 방과 마을 사이를 걸어서 오가는 일은 없습니다.
- 문을 지날 때는 `PassageScene`이 화면을 검게 덮고, 다 덮인 순간에 주인공을 옮기고(`placeAt`), 일행을 다시 세우고(`Escort.regroup`), 카메라를 바로 옮긴 뒤(`CameraCut.cutTo`) 다시 걷습니다. 방 안에서는 카메라가 방 한가운데에 머뭅니다(`CameraFocus.hold`).
- `ForgeWing`이 방, 소품, 대장장이, 문 두 곳, 대장장이 자리를 무대에 올립니다. 대장장이에게 말을 걸면 인사(`TalkScene`) 뒤에 강화 화면(`ForgeScene`)이 열리고, 화면을 닫으면 여정을 저장합니다(`JourneyRecorder`, 실제로는 `SaveSlot`).
- 강화 화면(`ForgeView`)은 `ForgeDesk` 약속만 압니다. 값 계산은 `Forge`, 물자와 일행은 `Campaign`이 맡고, 둘을 잇는 것은 `ForgeCounter`입니다. 강화가 되면 `Workshop.hammer()`로 대장장이(`Smithy`)가 모루를 내리칩니다.
- 배치(방 크기, 소품 자리, 문 자리, 들어온 뒤 서는 자리)는 `data/forgeScene.ts`, 마을 쪽 건물 자리는 `data/town.ts`의 `FORGE_SITE`에 있습니다. 문 앞 계단 높이는 `?debug`로 발 높이를 재어 잡았습니다.

## 마을 주민과 곁가지 전투

- `VillageWing`이 주민 넷(`data/townsfolk.ts`의 `TOWNSFOLK`)을 집 앞에 세우고 말을 거는 자리를 만듭니다. 주민은 진행 단계(0~3)마다 다른 말을 하고, 처음 만나면(방앗간 아이는 곁가지 전투를 이긴 뒤) 한 번만 선물을 줍니다.
- 한 번만 일어나는 일은 `Campaign.mark(id)`로 적고 `has(id)`로 묻습니다(`met:<주민>`, `gift:<주민>`, `won:riverside`). 저장에는 `marks` 목록으로 들어가고, 이 목록이 없는 옛 저장도 그대로 읽습니다.
- 곁가지 전투(`ENCOUNTERS.riverside`)는 첫 선택 뒤부터 보스 전까지 물레방앗간 서쪽 빈터에서 열립니다. 다음 단계(`nextStage`)가 없어 이겨도 진행 단계는 그대로입니다. 전투는 `Chapter1Story`가 빌려준 `fight`로 열어, 본 줄거리 전투와 같은 대형·연출·저장을 씁니다.
- 수첩은 만난 주민만 「세계와 인물」에 올리고(`JournalBook`), 여정 기록은 표시마다 정해 둔 줄을 덧붙입니다(`Chronicle`).

## 성능을 위해 지키는 것

- 매 프레임 불리는 곳에서는 객체를 새로 만들지 않고 계산용 벡터를 다시 씁니다(`Building`, `QuarterCamera`).
- 가림 검사는 주인공이 움직였을 때만 다시 합니다. 몸 가운데와 좌우 끝을 살피되, 먼저 상자로 걸러 내고 걸린 건물만 실제 메시로 확인합니다.
- 바닥 높이는 건물의 겉 상자 안에 들어섰을 때만 메시에 선을 쏘아 잽니다.
- 스프라이트는 프레임이 바뀔 때만 텍스처 좌표를 다시 씁니다.
- 같은 모델 파일은 한 번만 내려받고, 그림자 텍스처는 한 장을 함께 씁니다.
- 상태 객체는 자기 데이터가 없어서 모든 캐릭터가 같은 객체를 함께 씁니다.
- 카메라 각도가 고정이라 조명 방향과 그림자 위치는 한 번만 계산합니다(`CartoonSceneLook.track`).
- 건물이 땅에 드리우는 그림자의 모양은 `logic/shadow.ts`의 순수 함수가 계산하고, 건물을 만들 때 한 번만 도형으로 만듭니다.

## 순수 함수로 남긴 것

`game/logic/`의 방향 계산, 충돌 밀어내기, 반직선과 상자의 교차, 프레임 번호 계산은 상태가 없는 수학이라 함수로 두었습니다.
클래스가 이 함수를 불러 쓰며, 입력과 출력만으로 테스트합니다.

`core/rules.js`는 3D 프로토타입의 전투 규칙 원본입니다. 게임은 이제 `src/battle/`의 클래스를 쓰고,
`tests/battle.test.ts`가 옛 규칙과 새 클래스를 같은 입력으로 한 걸음씩 돌려 결과가 같은지 확인합니다.
강화, 휴식, 저장처럼 아직 옮기지 않은 부분을 2단계에서 옮기고 나면 원본은 지웁니다.

## 인물 그림

인물마다 어떤 그림 파일을 어떤 동작으로 쓰는지는 `data/sprites.ts`의 표(`SpriteSheet`)가 정하고, 누가 어디에 서는지는
`data/chapter1Scene.ts`가 그 표를 가리킵니다. 이야기는 무대에 오를 때(`Story.stage`) 그림을 모두 불러온 뒤 인물을 세웁니다.

- 동료(볼프, 에다)는 대기·걷기를 네 방향으로 따로 그렸고, 공격은 오른쪽 하나만 그렸습니다. 전투 대형에서 아군은 늘 오른쪽을 보기 때문입니다.
- 적은 왼쪽을 보는 그림 하나씩만 있고, 오른쪽으로 걸을 때만 뒤집습니다(무기 든 손이 없는 기계와 유령이라 어색하지 않습니다).
- 오린과 동력로는 움직이지 않는 그림 한 장(`Prop`)입니다.
- 그림은 `tools/slice.py`로 512px 칸에 잘라 `public/assets/sprites/<이름>/`에 webp로 넣습니다. 띠마다 그려진 크기가 조금씩 달라 `scale`로 키를 맞춥니다.

## 카툰 렌더링 모듈

`src/render/cartoon/`은 모델 뷰어에서 수치를 맞춘 카툰 렌더링 모듈을 그대로 가져온 것입니다(설명은 그 폴더의 README).
게임 코드는 이 모듈을 직접 부르지 않고 `CartoonSceneLook`을 거칩니다. 수치를 바꿀 때는 `cartoon/settings.ts`만 고치고,
모듈을 새 판으로 바꿀 때는 폴더를 통째로 교체합니다. 이 폴더는 원본과 비교하기 쉽도록 prettier 대상에서 뺐습니다.

## 전투 수치와 밸런스 시뮬레이터

전투에 쓰이는 숫자는 모두 `src/data/balance.json` 한 파일에 있습니다(능력치, 기술 계수, 시간 막대 속도, 피해 규칙,
성장, 첫 선택의 보탬, 대장간 강화 값, 제1장 전투 세 판의 적과 보상, 시작 물자). 이름·대사·기술의 종류는 코드(`data/party.ts`, `data/encounters.ts`)에 두고,
`heroSpecs(sheet)`와 `encounterSpecs(sheet)`가 표의 숫자를 넣어 아군과 전투를 만듭니다. 기술 설명의 숫자도 표에서 만듭니다.

- 규칙 숫자는 상수 대신 생성자로 받습니다: `Battle`은 `BattleRules`, `Combatant`는 `DamageRules`, `PartyMember`는
  `GrowthRules`, `Campaign`은 넷을 묶은 `RuleSheet`를 받아 나눠 줍니다. 기본값은 `DEFAULT_BALANCE`라 기존 검사는 그대로 돕니다.
- 게임은 켜질 때 `ACTIVE_BALANCE`(`BalanceStore`가 브라우저 저장 공간에서 읽은 표, 없으면 기본 표)를 씁니다.
- 시뮬레이터(`/balance`, `balance.html`)는 표를 고치고, 게임과 같은 `Campaign`·`Battle`로 전투를 수백 판 돌립니다.
  플레이어 대신 `PartyPolicy` 구현(상황 판단, 고유 기술 연타, 기본 공격만, 무작위, 방어만)이 명령을 고릅니다.
  판마다 프레임 길이를 조금씩 흔들어 적이 노리는 대상이 게임처럼 바뀌고, 씨앗이 같으면 결과도 같습니다.
- 제1장 순서(첫 전투 → 곁가지 전투 → 보스전)를 따라 앞 전투를 이기고 보상을 받은 뒤 뒤 전투를 돌립니다.
  전투 사이의 일은 `Journey`가 맡습니다: 길(`Route`)에 따라 주민 선물을 받고(`data/townsfolk.ts`),
  보스전 직전에 게임과 같은 `Forge` 규칙으로 가진 물자만큼 싼 강화부터 삽니다.
- 「게임에 적용」은 표를 브라우저 저장 공간에 넣고, 게임은 다음에 켜질 때 그 표로 싸웁니다(화면 구석에 `BalanceBadge`가 알려 줌).
  모두에게 반영하려면 「파일로 내보내기」로 받은 `balance.json`을 `src/data/balance.json` 자리에 넣습니다.
- 새 플레이 방식은 `PartyPolicy`를 구현해 `PARTY_POLICIES`에 넣고, 새 기술의 계수는 `balance.json`과
  `balance/ui/fields.ts`(칸 이름)에 더합니다. 표의 모든 숫자가 화면에 한 번씩 나오는지는 `tests/balance.test.ts`가 확인합니다.

## 소리, 첫 화면, 설정, 일시 정지

- 소리는 `Soundtrack` 약속(`cue`, `music`)만 거칩니다. 이야기와 전투 연출은 소리를 모르고, 장식자가 같은 순간에 소리를 더합니다.
  - `SoundingEffects`: 이펙트마다 효과음(맞음, 배리어, 깨짐, 룬 시전·명중, 혈월, 흡혈, 종 울림, 회복). 룬 탄은 `landed`가 처음 참으로 읽히는 순간 명중음을 냅니다.
  - `SoundingImpact`: 쓰러뜨린 한 방에 쓰러지는 소리. `ScoredScene`: 전투가 시작될 때 전투곡(보스면 보스곡)과 시작음.
  - `MusicHold`: 첫 화면이 떠 있는 동안 타이틀 곡을 틀고, 이야기가 바란 곡(마을)은 첫 화면을 닫을 때 틉니다.
  - `UiSounds`: 단추를 누르면 고르는 소리, Esc는 물러나는 소리, 창이 떠 있을 때 메뉴 키는 넘김 소리.
- 소리 파일과 크기는 `data/audio.ts`에 모여 있습니다. 같은 파일을 빠르기만 바꿔 다른 소리로 쓰기도 합니다(보상 = 높은 고르는 소리).
- 브라우저는 처음 누르기 전에는 소리를 막습니다. 그래서 첫 화면은 "아무 키나 눌러 시작"으로 열고, 그 누름에서 소리를 엽니다.
- 첫 화면(`FrontTitleView`)이 이어하기 화면(`TitleScreen`)도 맡습니다. 저장이 있으면 "이어서 하기"와 요약이 붙고, "새 여정"은 저장을 지우므로 두 번 눌러야 합니다. 첫 화면이 걷히기 전에는 게임 시간이 흐르지 않습니다(`Game.setPaused`). `?title=off`로 건너뛸 수 있습니다.
- 일시 정지(`PauseView`): 오른쪽 위 단추, P, 또는 다른 창이 없을 때 Esc. 멈춘 동안 키는 메뉴만 받고, 음악은 낮아집니다.
- 설정(`SettingsView`, `GameSettings`): 전체·음악·효과음 크기, 화면 흔들림, 전체 화면. 바꾸는 즉시 적용되고 브라우저에 남습니다(`nocturne.settings.v1`).
- 키를 받는 순서: 설정 → 일시 정지 → 첫 화면이 창 전체의 캡처 단계에서 먼저 받고, 자기 것이면 뒤로 넘기지 않습니다.
