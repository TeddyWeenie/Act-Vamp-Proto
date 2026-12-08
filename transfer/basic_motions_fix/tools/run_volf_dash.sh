#!/bin/bash
# Fix 3 (2026-12-08): combat dash as stepped key poses (no Tripo run clip, no credits): render_keys.py "dash:5" (DASH_KEYS).
# Same camera/look/size/head settings as basic_motions/volf/run.sh. keys.json carries each key's ms.
cd /c/Users/MSI/Documents/block-fortress/art/volf3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W)/..; O=../basic_motions_fix/volf
export VOLF_BACKPROJ=$A/volf3d/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_NOHEAD=1
"$B" -b --python blender/render_keys.py -- model/volf_rigged_anim.glb "$A/basic_motions_fix/volf/dash/nohead" cel dash:5 2>&1 | grep -E "AIR|RENDER_OK|Error|Traceback"
python blender/paste_keys.py $O/dash/nohead heads $O/dash/final 0.52 | tail -1
echo ALLDONE
