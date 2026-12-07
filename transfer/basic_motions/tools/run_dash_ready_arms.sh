#!/bin/bash
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
cd /c/Users/MSI/Documents/block-fortress/art/lucien3d; O=../basic_motions/lucien
rm -rf $O/dash
VOLF_NOHEAD=1 VOLF_BODY_SCALE=1.0346 VOLF_BACKPROJ=concept/view_back_cut.png VOLF_BACKFLAT="0.09,0.36,0.55;0.118,0.50,0.55" VOLF_COLLAR="-0.035,0.07,0.085,0.52,0.60" VOLF_COLLAR_CAP=0.025 \
VOLF_CLIP=anim/lucien_run.glb VOLF_CLIP_RANGE=0,16,8 VOLF_GRIP_KEYS=thrust VOLF_ARMS=ready VOLF_KEYNAME=대쉬 "$B" -b --python blender/render_attack.py -- model/lucien_rigged.glb $O/dash/nohead cel clip:dash 2>&1 | grep -E "RENDER_OK|Error|Traceback"
VOLF_HEAD_DY="BL:10,BR:10" python blender/paste_attack.py $O/dash/nohead heads_noneck/heads $O/dash/final 0.4726 | tail -1
cd ../volf3d; A=$(pwd -W)/..; rm -f ../basic_motions/volf/nohead/dash_* ../basic_motions/volf/final/dash_*
cp ../basic_motions/volf/nohead/feet.txt ../basic_motions/volf/feet_main.txt
VOLF_BACKPROJ=$A/volf3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_NOHEAD=1 "$B" -b --python blender/render_keys.py -- model/volf_rigged_anim.glb "$A/basic_motions/volf/dash_nohead" cel dash:8:0:16 2>&1 | grep -E "RENDER_OK|Error|Traceback"
python blender/paste_keys.py ../basic_motions/volf/dash_nohead heads ../basic_motions/volf/final 0.52 | tail -1
echo DONE
