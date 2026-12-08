# 기본 동작 수정 (2026-12-08): transfer/basic_motions 에 대한 지적 3가지

칸 규격·카메라·머리·크기는 transfer/basic_motions 와 같음 (칸 640×776, 발밑 footY 525, 공격 띠와 같은 잘라내기).
바뀐 띠만 strips/ 에 있음. 나머지 띠는 transfer/basic_motions/strips 그대로 씀.

## 1) 볼프 걷기·대기: 팔이 등의 대검을 뚫음
- 원인: 등 대검(칼집 포함)이 등뼈에서 0.11 떨어져 있어 몸 안에 묻혀 있었음(대검-몸통 겹치는 삼각형 150~650쌍).
  그래서 걷기·대기에서 오른팔 윗부분, 걷기 뒤쪽에서 왼손이 칼날·칼집을 지나감.
- 고침: 대검 위치만 등 쪽으로 0.11 → 0.165 (VOLF_BACK_OFF="(0.165, 0.04, -0.03)"), 각도·크기·팔 동작은 그대로.
  걷기·대기 모든 프레임·4방향에 같은 설정(3D 자리이므로 방향마다 따로 손댄 것 없음).
- 확인(3D 메시 교차, tools/meshcheck.py): review/volf_idle_walk_overlap.txt
  - pairs = 팔(소매·팔뚝·손·손가락) 삼각형과 칼날·칼집 삼각형이 교차하는 쌍 수: 고치기 전 프레임당 2~333 → 고친 뒤 16프레임 모두 0
  - min_dist = 팔과 대검 사이 가장 가까운 거리: 0.015~0.065 (몸 키 1.0 기준)
  - back_gap = 대검과 등 사이 거리 0~0.017: 등에 붙어 있고 떠 보이지 않음
- 띠: strips/wolf/idle-*.webp, walk-*.webp (8칸, 83ms)
- 확인 그림: review/volf_walk_ba_sheet.png·volf_idle_ba_sheet.png (방향마다 위 전 / 아래 후), *_ba_real.gif (실제 속도, 위 전 아래 후),
  *_after_sheet.png / *_after_real.gif / *_after_slow3x.gif
- 전투 대기·베기·대쉬의 등 칼집은 지적 범위가 아니어서 0.11 그대로 둠.

## tools/
- render_keys_volf.py: VOLF_OVERLAP=1 (프레임마다 팔-대검 교차 수·거리 → overlap.txt) 추가, 대쉬 키 포즈 모드
- meshcheck.py: 포즈 적용된 메시끼리 삼각형 교차(BVH)·최소 거리
- ba_sheet.py: 전/후 시트와 GIF
- run_volf_idle_walk.sh: 실행한 명령 그대로
