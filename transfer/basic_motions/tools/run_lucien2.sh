#!/bin/bash
cd /c/Users/MSI/Documents/block-fortress/art/lucien3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; O=../basic_motions/lucien
export VOLF_NOHEAD=1 VOLF_BODY_SCALE=1.0346 VOLF_BACKPROJ=concept/view_back_cut.png VOLF_BACKFLAT="0.09,0.36,0.55;0.118,0.50,0.55" VOLF_COLLAR="-0.035,0.07,0.085,0.52,0.60" VOLF_COLLAR_CAP=0.025
"$B" -b --python blender/render_attack.py -- model/lucien_rigged.glb $O/combat/nohead cel combat:thrust 2>&1 | grep -E "RENDER_OK|Error|Traceback"
VOLF_CLIP=anim/lucien_run.glb VOLF_CLIP_RANGE=0,16,8 VOLF_GRIP_KEYS=thrust VOLF_KEYNAME=대쉬 "$B" -b --python blender/render_attack.py -- model/lucien_rigged.glb $O/dash/nohead cel clip:dash 2>&1 | grep -E "RENDER_OK|Error|Traceback"
for a in combat dash; do VOLF_HEAD_DY="BL:10,BR:10" python blender/paste_attack.py $O/$a/nohead heads_noneck/heads $O/$a/final 0.4726 | tail -1; done
echo LUCIEN_DONE
bash ../basic_motions/volf/run.sh
bash ../basic_motions/eda/run.sh
