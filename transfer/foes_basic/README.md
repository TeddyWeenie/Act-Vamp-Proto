# 녹턴 적 4종 기본 동작 (2026-12-08): 대기 · 걷기 · 전투 대기 · 대쉬

폭주한 파수기(sentinel), 혈정석 파수기(warden), 균열의 잔향(echo), 재의 종지기(bellkeeper, 보스).
동료(리시엔·볼프·에다) 기본 동작과 같은 방식: Tripo 모델을 Blender에서 키 포즈로 움직여 50° 정사영 카메라로 FL·FR·BL·BR 렌더,
EEVEE 2단 명암 + 외곽선. 적은 머리 그림 붙이기 없음. **크레딧 쓴 작업 없음** (Tripo 생성·뼈대·동작·retarget 모두 안 씀).

## 공격 띠와 같은 설정 (화소 차 0으로 확인)
공격 띠를 만든 렌더 설정을 그대로 써야 해서, 공격 첫 칸을 다시 렌더해 `<foe>3d/render_keys/<attack>_FR_00.png` 와
**화소 차 0** 이 나올 때까지 값을 맞춤. 4종 모두 차 0 (평균 0.0, 다른 화소 0개).

| 적 | 모델 | 설정 (tools/run_foes_basic.sh) |
|---|---|---|
| sentinel | sentinel_rigged.glb (Tripo 뼈대) | FOE_FLIP=1 FOE_SCALE=1.235 |
| warden | warden_rigged.glb (Tripo 뼈대) | FOE_FLIP=1 FOE_SCALE=1.56 FOE_WEAPON_LEN=0.65 |
| bellkeeper | bellkeeper_rigged.glb (Tripo 뼈대) | FOE_FLIP=1 FOE_SCALE=1.98 FOE_F=1.8 |
| echo | echo_v1.glb (**뼈대 없음**, 다리 없이 떠 있음) | FOE_FACE_YAW=-22.5 FOE_SCALE=1.295 |

모두 FOE_BACKPROJ=`<foe>3d/concept/view_back_cut.png`. 카메라·명암·외곽선·몸 크기·발 기준점은 공격 렌더(art/foes_tools/render_foe.py)와 같은 코드.

## 게임 띠: strips/&lt;foe&gt;/{idle,walk,combat-idle,dash}-{fr,fl,br,bl}.webp
칸 크기·footY는 공격 띠와 같음 (같은 잘라내기 상자, pack_foe.py 규칙). keyPoses.ts 에 넣을 값:

| 적 | 칸 (w×h) | footY | 잘라내기 상자 (렌더 → 칸) | 공격 띠 |
|---|---|---|---|---|
| sentinel | 640×776 | 525 | 128 60 768 836 (896 렌더) | attack 6칸 |
| warden | 768×776 | 585 | 64 0 832 776 (896 렌더) | attack 7칸 |
| bellkeeper | 1120×1248 | 861 | 246 192 1366 1440 (1613 렌더) | attack 7칸 |
| echo | 680×776 | 525 | 108 60 788 836 (896 렌더) | attack 6칸 |

| 동작 | 칸 | ms | 비고 |
|---|---|---|---|
| idle | 8 | 83 (12fps) 루프 | 숨쉬기 |
| walk | 8 | 83 (12fps) 루프 | 왼발·오른발 번갈아, 제자리 (골반 수평 이동 0) |
| combat-idle | 6 | 150 루프 | 0번 칸 = 그 적 공격 첫 칸 자세(화소 같음) + 숨쉬기 |
| dash | 5 | holds [0.08, 0.14, 0.07, 0.06, 0.1] s | launch 4 = 날기 칸(0부터), 대상에 닿을 때까지 유지 → 공격 1번 칸 |

모든 띠가 상자 안에 들어감 (pack_review.py 의 OUTSIDE BOX 경고 0).

## 동작 내용 (4방향 모두 같은 표, 방향마다 고친 것 없음)
- 뼈대 있는 3종: render_foe.py 의 IK 그대로 (골반 높이·발 위치·팔 방향 표). 걷기 = 걸음 주기 8칸:
  앞뒤 발 = ±보폭·cos, 앞으로 가는 발만 들림, 발 닿을 때 골반 내려감, 팔은 반대발과 엇갈려 흔듦, 가슴이 조금 비틀림.
  - sentinel: 두 주먹 늘어뜨림. 보폭 0.10, 들림 0.06
  - warden: 오른손 창을 몸 옆에서 앞·아래로 겨눠 듦(공격 첫 칸처럼, 4방향 모두 창이 보임. 세워 들면 FR에서 몸 뒤로 숨어서 바꿈), 왼팔 방패 앞. 창 든 팔은 흔들림 35%
  - bellkeeper(보스, 무겁고 느리게): 보폭 0.075·들림 0.035로 짧고 낮게, 발 닿을 때 더 깊게 가라앉음(0.032), 숨 더 크게.
    철퇴는 오른손에 늘어뜨림(공격 첫 칸과 같은 쥐는 법)
- echo (뼈대 없음): 발 IK 대신 몸 루트 통째 이동, 망토는 몸에 고정.
  대기 = 위아래 둥실(0.03~0.055) + 아주 작은 늘어남, 이동 = 앞으로 10° 기울어 둥실 + 좌우 5° 흔들림(제자리)
- 대쉬: 동료 basic_motions_fix 대쉬와 같은 키 포즈 5장, 몸 숫자(숙임·골반 높이·발 위치·pitch·발 들림)도 같은 표.
  0 전투 대기(=공격 첫 칸) → 1 웅크림 → 2 박차기 → 3 뻗기 → 4 날기(유지).
  공격에서 내딛는 발이 앞발 (sentinel·warden 왼발, bellkeeper 오른발).
  - sentinel: 오른 주먹 뒤로 당기고 왼팔 앞으로 / warden: 창을 허리에 끼고 앞으로 겨눔, 방패 앞 / bellkeeper: 철퇴를 몸 뒤로 끎,
    보스라 pitch ×0.75, 발 들림 ×0.6 (낮고 무거운 돌진)
  - echo: 웅크림(눌림) → 앞으로 기울며 늘어남(뻗기 24°, 날기 28°). 30° 넘기면 뒷모습(BL·BR)에서 머리가 칸 위로 나가서 28°로 정함

## 확인 그림 review/
- `<foe>_<동작>_sheet.png`: 줄 FR FL BR BL, 칸마다 번호·ms, 맨 끝 = 공격 띠 첫 칸, 가는 선 = 땅(footY)
- `<foe>_<동작>.gif`: 4방향 나란히 실제 ms (대쉬는 날기 400ms 유지 후 공격 첫 칸 300ms)
- `<foe>_vs_attack.png`: 전투 대기 0칸 · 대쉬 0칸 · 공격 띠 첫 칸 나란히 (4방향)

## tools/
- render_foe_basic.py: art/foes_tools/render_foe.py 복사 + 키 세트 `idle|walk|combat|dash:<attack>` (공격 키 표·장면·명암은 원본 그대로)
- run_foes_basic.sh: 실행한 명령 그대로 (`bash run_foes_basic.sh <foe> [동작...]`)
- pack_review.py: 띠 묶기(공격 띠와 같은 상자) + 확인 그림
