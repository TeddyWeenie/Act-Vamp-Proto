#!/bin/bash
# Fix 1 (2026-12-08): greatsword on the back sat inside the body (blade/sheath cut through the back and the swinging arms).
# Same render as basic_motions/volf/run.sh (idle, walk), only the back offset changes: 0.11 -> 0.165 off the spine (VOLF_BACK_OFF).
# VOLF_OVERLAP=1 writes nohead/overlap.txt: arm faces crossing the blade/sheath per frame (must be 0) and the blade's gap to the back.
cd /c/Users/MSI/Documents/block-fortress/art/volf3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W)/..; O=../basic_motions_fix/volf
export VOLF_BACKPROJ=$A/volf3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_NOHEAD=1 VOLF_OVERLAP=1
export VOLF_BACK_OFF="(0.165, 0.04, -0.03)"
VOLF_LOOPFIX=1 "$B" -b --python blender/render_keys.py -- model/volf_rigged_anim.glb "$A/basic_motions_fix/volf/nohead" cel idle:8:6:78 walk:8:0:28 2>&1 | grep -E "RENDER_OK|Error|Traceback"
python blender/paste_keys.py $O/nohead heads $O/final 0.52 | tail -1
echo ALLDONE
