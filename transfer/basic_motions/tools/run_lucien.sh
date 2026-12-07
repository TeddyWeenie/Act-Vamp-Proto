#!/bin/bash
# Lucien basic motions: same settings as the approved walk/thrust (transfer/lucien_back_fix/approved/README.md)
cd /c/Users/MSI/Documents/block-fortress/art/lucien3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; O=../basic_motions/lucien
export VOLF_NOHEAD=1 VOLF_BODY_SCALE=1.0346 VOLF_BACKPROJ=concept/view_back_cut.png VOLF_BACKFLAT="0.09,0.36,0.55;0.118,0.50,0.55" VOLF_COLLAR="-0.035,0.07,0.085,0.52,0.60" VOLF_COLLAR_CAP=0.025
# map idle: rapier sheathed on the left hip (render_walk.py), idle clip frames 6..78 (best natural loop), loop-fixed
VOLF_KEYSET=idle VOLF_KEYNAME=대기 VOLF_LOOPFIX=1 "$B" -b --python blender/render_walk.py -- model/lucien_rigged.glb anim/lucien_idle.glb $O/idle/nohead cel 6 78 8 2>&1 | grep -E "RENDER_OK|Error|Traceback" 
# combat idle: thrust key 1 (전투 대기) + breath
"$B" -b --python blender/render_attack.py -- model/lucien_rigged.glb $O/combat/nohead cel combat:thrust 2>&1 | grep -E "RENDER_OK|Error|Traceback"
# combat dash: run clip one cycle 0..16, rapier in hand with the thrust key-1 grip
VOLF_CLIP=anim/lucien_run.glb VOLF_CLIP_RANGE=0,16,8 VOLF_GRIP_KEYS=thrust VOLF_KEYNAME=대쉬 "$B" -b --python blender/render_attack.py -- model/lucien_rigged.glb $O/dash/nohead cel clip:dash 2>&1 | grep -E "RENDER_OK|Error|Traceback"
for a in idle combat dash; do VOLF_HEAD_DY="BL:10,BR:10" python blender/paste_attack.py $O/$a/nohead heads_noneck/heads $O/$a/final 0.4726 | tail -1; done
echo ALLDONE
