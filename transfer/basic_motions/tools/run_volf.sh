#!/bin/bash
# Volf basic motions: same settings as his current slash (render_keys_backfix): render_keys.py, ORTHO 2.1, RESK 2, backproj, drawn heads
cd /c/Users/MSI/Documents/block-fortress/art/volf3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W)/..; O=../basic_motions/volf
export VOLF_BACKPROJ=$A/volf3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_NOHEAD=1
# map: greatsword on the back (idle, walk); combat: held in the slash ready grip (combat idle, dash)
VOLF_LOOPFIX=1 VOLF_BREATH_DROP=0.008 VOLF_BREATH_BEND=2 "$B" -b --python blender/render_keys.py -- model/volf_rigged_anim.glb "$A/basic_motions/volf/nohead" cel idle:8:6:78 walk:8:0:28 combat:6 dash:8:0:16 2>&1 | grep -E "RENDER_OK|Error|Traceback"
python blender/paste_keys.py $O/nohead heads $O/final 0.52 | tail -1
echo ALLDONE
