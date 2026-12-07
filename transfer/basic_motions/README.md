# 기본 동작 (2026-12-08): 리시엔·볼프·에다

## 게임 띠 strips/<who>/<act>-{fr,fl,br,bl}.webp
칸 640×776, 가로로 이어 붙임, 발밑 footY 525 (공격 띠와 같은 규격, art/pack_strips.py)
- lucien: idle 8칸, combat-idle 6칸, dash 8칸 (걷기·찌르기는 transfer/lucien-back-check 승인판)
- wolf: idle 8칸, walk 8칸, combat-idle 6칸, dash 8칸
- eda: idle 8칸, walk 8칸, combat-idle 6칸
- 속도: idle·walk·dash 83ms(12fps), combat-idle 150ms

## 만든 방법 (세 캐릭터 같은 방식)
- 대기·걷기·대쉬: Tripo 프리셋(idle/walk/run)을 지금 공격 그림에 쓴 바로 그 뼈대에 입힌 동작에서 한 주기를 8장으로 뽑음.
  골반 수평 이동은 빼고 제자리(높이 흔들림은 유지). 걷기 0–28, 대쉬 0–16, 대기 6–78(24fps 동작 프레임).
  대기는 Tripo idle이 짧게 반복되지 않아, 끝 자세를 첫 자세로 조금씩 맞춰 이어지게 함(loop fix).
- 전투 대기: 각자 공격 첫 칸(전투 대기 자세) 그대로 + 숨쉬기(골반 0.008 내려감, 가슴 2° 숙임) 6장 반복.
  첫 칸이 공격 첫 칸과 화소까지 같음(review/*_combat_compare.png, 차이 0).
- 대쉬: 다리·몸 기울기는 Tripo run, 두 팔과 무기는 전투 대기 자세를 가슴 기준으로 고정(무기가 휘둘리지 않게).
- 카메라·화소·칸·몸 크기·머리 붙이기·등 텍스처(backproj)·리시엔 깃/등 펴기·뒷머리 10px는 지금 공격·걷기와 같음.
- 무기: 리시엔 맵(대기)은 칼집 왼쪽 허리·빈손, 전투는 오른손 찌르기 쥐는 법 / 볼프 맵은 대검 등에, 전투는 베기 첫 칸 쥐는 법 /
  에다는 맵 기록이 없어 대기·걷기도 시전 첫 칸과 같은 오른손 지팡이.

## 확인 그림 review/
- <who>_<act>_sheet.png: 4방향 × 프레임 시트, <who>_<act>_real.gif: 실제 속도, _slow3x.gif: 3배 느리게
- <who>_<act>_compare.png: 공격 첫 칸 vs 이 동작 첫 칸, 4방향, 키·폭·선 비율·평균색 숫자
- 칸 잘림: 모든 프레임이 896 렌더 테두리에서 107px 이상 떨어짐, 게임 띠 칸 밖으로 나간 것 없음

## Tripo 작업 (동작 입히기만)
리시엔 대기 01a25122-3861-73de-80c9-84c4028bf19a, 대쉬 01a25122-3a16-7610-ba65-4a6ef212cdee,
에다 대기 01a25128-3c7f-7eba-bd86-ad592d1aa711, 걷기 01a25128-3e50-71e5-927f-85ac2fb82096.
볼프 idle/walk/run은 12월 5일 이미 입혀 둔 volf_rigged_anim.glb 사용(새 작업 없음).

## tools/
쓴 렌더러(render_attack.py: combat:/clip: 모드 추가, render_walk_lucien.py, render_keys_volf.py: idle/walk/dash 제자리 모드 추가),
compare.py, run_*.sh(실행한 명령 그대로).
