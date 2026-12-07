# 리시엔 승인판 (2026-12-07): 3D 세운 깃 + 목 없는 뒷머리 + 뒷머리 10px 내림

- strips/: thrust-{fr,fl,br,bl}.webp (7칸), walk-{fr,fl,br,bl}.webp (8칸), 칸 640x776, 발밑 y=525
  - FR 첫 칸 키: 찌르기 324, 걷기 331
- heads/: 붙인 머리 그림 (FL/FR 원래 그대로, BL/BR 목 잘라 낸 그림)

다시 만드는 법 (art/lucien3d 에서):
1. 렌더 (걷기: render_walk.py ... cel 0 28 8 / 찌르기: render_attack.py ... cel thrust), 환경 변수:
   VOLF_NOHEAD=1 VOLF_BODY_SCALE=1.0346 VOLF_BACKPROJ=concept/view_back_cut.png
   VOLF_BACKFLAT="0.09,0.36,0.55;0.118,0.50,0.55"
   VOLF_COLLAR="-0.035,0.07,0.085,0.52,0.60" VOLF_COLLAR_CAP=0.025
2. 머리 붙이기: VOLF_HEAD_DY="BL:10,BR:10" python blender/paste_attack.py <render>/nohead heads_noneck/heads <out> 0.4726
3. 띠: python art/pack_strips.py <out> thrust 7 ... / walk 8 ...
