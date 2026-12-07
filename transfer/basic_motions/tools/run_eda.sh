#!/bin/bash
# Eda basic motions: same settings as her current cast (render_keys_backfix); staff in the right hand with the cast key-1 grip
cd /c/Users/MSI/Documents/block-fortress/art/eda3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W)/..; O=../basic_motions/eda
export VOLF_BACKPROJ=$A/eda3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_BODY_SCALE=0.8965 VOLF_NOHEAD=1
VOLF_CLIP=anim/eda_idle.glb VOLF_CLIP_RANGE=6,78,8 VOLF_LOOPFIX=1 VOLF_GRIP_KEYS=cast VOLF_KEYNAME=대기 "$B" -b --python blender/render_attack.py -- model/eda_rigged.glb $O/idle/nohead cel clip:idle 2>&1 | grep -E "RENDER_OK|Error|Traceback"
VOLF_CLIP=anim/eda_walk.glb VOLF_CLIP_RANGE=0,28,8 VOLF_GRIP_KEYS=cast VOLF_KEYNAME=걷기 "$B" -b --python blender/render_attack.py -- model/eda_rigged.glb $O/walk/nohead cel clip:walk 2>&1 | grep -E "RENDER_OK|Error|Traceback"
"$B" -b --python blender/render_attack.py -- model/eda_rigged.glb $O/combat/nohead cel combat:cast 2>&1 | grep -E "RENDER_OK|Error|Traceback"
for a in idle walk combat; do python blender/paste_attack.py $O/$a/nohead heads $O/$a/final 0.52 | tail -1; done
echo ALLDONE
