#!/bin/bash
# Fix 2b (2026-12-08): staff held at a slant instead of upright (owner: "약간 비스듬하게"), arm swing back up from 25% to 40%.
# Staff axis foot->top (-0.40, 0.20, 0.89): top forward and out, foot back beside the leg, about 27 deg off upright;
# VOLF_HOLD_FOLLOW=0.4: 40% of the hand's turn is applied to the staff, so its lean moves with the arm swing.
# Same render as basic_motions/eda/run.sh (idle, walk), only the map grip changes (VOLF_HOLD=side, render_attack.py):
# right hand out at her side past the leg, staff foot never below the ground. Left arm, legs, body = Tripo clip as before.
# VOLF_OVERLAP=1 writes nohead/overlap.txt: body/leg triangles crossing the staff per frame (must be 0).
cd /c/Users/MSI/Documents/block-fortress/art/eda3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W)/..; O=../basic_motions_fix/eda_diag
export VOLF_BACKPROJ=$A/eda3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_BODY_SCALE=0.8965 VOLF_NOHEAD=1 VOLF_OVERLAP=1
export VOLF_HOLD=side VOLF_HOLD_DIR="(-0.10, 0.85, -0.50)" VOLF_HOLD_REACH=0.95 VOLF_HOLD_AX="(-0.40, 0.20, 0.89)" VOLF_HOLD_SWING=0.4 VOLF_HOLD_FOLLOW=0.4
VOLF_CLIP=anim/eda_idle.glb VOLF_CLIP_RANGE=6,78,8 VOLF_LOOPFIX=1 VOLF_GRIP_KEYS=cast VOLF_KEYNAME=대기 "$B" -b --python blender/render_attack.py -- model/eda_rigged.glb $O/idle/nohead cel clip:idle 2>&1 | grep -E "RENDER_OK|Error|Traceback"
VOLF_CLIP=anim/eda_walk.glb VOLF_CLIP_RANGE=0,28,8 VOLF_GRIP_KEYS=cast VOLF_KEYNAME=걷기 "$B" -b --python blender/render_attack.py -- model/eda_rigged.glb $O/walk/nohead cel clip:walk 2>&1 | grep -E "RENDER_OK|Error|Traceback"
for a in idle walk; do python blender/paste_attack.py $O/$a/nohead heads $O/$a/final 0.52 | tail -1; done
echo ALLDONE
