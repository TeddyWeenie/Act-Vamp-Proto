#!/bin/bash
# Fix 3 (2026-12-08): combat dash as stepped key poses (no Tripo run clip, no credits): render_attack.py "dash:thrust".
# Same scene/look/head/size settings as basic_motions/lucien/run.sh; keys.json carries each key's ms.
cd /c/Users/MSI/Documents/block-fortress/art/lucien3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; O=../basic_motions_fix/lucien
export VOLF_NOHEAD=1 VOLF_BODY_SCALE=1.0346 VOLF_BACKPROJ=concept/view_back_cut.png VOLF_BACKFLAT="0.09,0.36,0.55;0.118,0.50,0.55" VOLF_COLLAR="-0.035,0.07,0.085,0.52,0.60" VOLF_COLLAR_CAP=0.025
"$B" -b --python blender/render_attack.py -- model/lucien_rigged.glb $O/dash/nohead cel dash:thrust 2>&1 | grep -E "RENDER_OK|Error|Traceback"
VOLF_HEAD_DY="BL:10,BR:10" python blender/paste_attack.py $O/dash/nohead heads_noneck/heads $O/dash/final 0.4726 | tail -1
echo ALLDONE
