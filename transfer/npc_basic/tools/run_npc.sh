#!/bin/bash
# Renders one NPC: bash run_npc.sh <who> <idle|strike> [outroot]   (DIRS env optional, e.g. DIRS='{"FR":135}')
# Same settings as the companions' idle (eda3d basic_motions: ortho 2.1, RESK 2, NOHEAD, back projection,
# clip frames 6..78 in 8 steps, loop-fixed, 83 ms). Heads pasted at 0.52 (Eda/Volf paste scale).
# Body scale = 0.539 / body height (Eda's scaled body = 0.601 x 0.8965), so every NPC has the companions' head:body 1.097.
cd /c/Users/MSI/Documents/block-fortress/art/npc3d
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; A=$(pwd -W); W=$1; M=$2; O=${3:-$A/$W/render}
BODY=$("$B" -b --python tools/measure_body.py -- $W/model/${W}_rigged.glb 2>/dev/null | grep BODY | cut -d' ' -f2)
SC=$(python -c "print(round(0.539/$BODY,4))")
export VOLF_HEADS=$A/$W/heads VOLF_BACKPROJ=$A/$W/concept/view_back_cut.png VOLF_ORTHO=2.1 VOLF_RESK=2 VOLF_BODY_SCALE=$SC VOLF_NOHEAD=1
[ -n "$DIRS" ] && export VOLF_DIRS="$DIRS"
echo "$W body=$BODY scale=$SC"
if [ "$M" = idle ]; then
  VOLF_CLIP=$A/$W/anim/${W}_idle.glb VOLF_CLIP_RANGE=6,78,8 VOLF_LOOPFIX=1 VOLF_KEYNAME=대기 "$B" -b --python tools/render_npc.py -- $W/model/${W}_rigged.glb $O/idle/nohead cel idle:$W 2>&1 | grep -E "RENDER_OK|Error|Traceback"
  python tools/paste_npc.py $O/idle/nohead $W/heads $O/idle/final 0.52 | tail -1
else
  "$B" -b --python tools/render_npc.py -- $W/model/${W}_rigged.glb $O/strike/nohead cel strike 2>&1 | grep -E "RENDER_OK|Error|Traceback"
  python tools/paste_npc.py $O/strike/nohead $W/heads $O/strike/final 0.52 | tail -1
fi
