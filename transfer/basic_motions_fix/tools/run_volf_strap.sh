#!/bin/bash
# Fix 1b (2026-12-08): the greatsword stays strapped to the back (offset 0.11 as in the original, not 0.165).
# It rides on Spine02 (turns and leans with the chest) and swings about the shoulder strap point with the gait:
# when the right arm swings back the lower sheath moves away from it (VOLF_BACK_SWING deg per unit stride, about +-5 deg).
# Blade a bit steeper (BACK_DIR) and the lower end 2 deg toward the back; both upper arms 7 deg out (elbows only).
# VOLF_OVERLAP=1 writes nohead/overlap.txt: arm faces crossing the blade/sheath (must be 0) and sheath-to-back gaps.
cd /c/Users/MSI/Documents/block-fortress/art/volf3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W)/..; O=../basic_motions_fix/volf_strap
export VOLF_BACKPROJ=$A/volf3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_NOHEAD=1 VOLF_OVERLAP=1
export VOLF_BACK_BONE=Spine02 VOLF_BACK_SWING=-25 VOLF_BACK_TILT0=-2 VOLF_ARM_OUT=7
export VOLF_BACK_OFF="(0.11, -0.02, -0.01)" VOLF_BACK_DIR="(0.0, -0.50, -0.87)"
VOLF_LOOPFIX=1 "$B" -b --python blender/render_keys.py -- model/volf_rigged_anim.glb "$A/basic_motions_fix/volf_strap/nohead" cel idle:8:6:78 walk:8:0:28 2>&1 | grep -E "RENDER_OK|Error|Traceback"
python blender/paste_keys.py $O/nohead heads $O/final 0.52 | tail -1
echo ALLDONE
