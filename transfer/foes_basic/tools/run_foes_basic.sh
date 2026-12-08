#!/bin/bash
# Foe basic motions (2026-12-08). Settings = the attack strips' renders, recovered by re-rendering attack key 0 until the
# pixel difference against <foe>3d/render_keys/<attack>_FR_00.png was 0 (sentinel, warden, bellkeeper, echo).
# usage: run_foes_basic.sh <foe> [motions...]   (default: idle walk combat dash)
cd /c/Users/MSI/Documents/block-fortress/art
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
foe=$1; shift; motions=${@:-idle walk combat dash}
case $foe in
  sentinel)   ATK=punch; GLB=sentinel3d/model/sentinel_rigged.glb;     ENVS="FOE_FLIP=1 FOE_SCALE=1.235";;
  warden)     ATK=spear; GLB=warden3d/model/warden_rigged.glb;         ENVS="FOE_FLIP=1 FOE_SCALE=1.56 FOE_WEAPON_LEN=0.65";;
  bellkeeper) ATK=slam;  GLB=bellkeeper3d/model/bellkeeper_rigged.glb; ENVS="FOE_FLIP=1 FOE_SCALE=1.98 FOE_F=1.8";;
  echo)       ATK=claw;  GLB=echo3d/model/echo_v1.glb;                 ENVS="FOE_FACE_YAW=-22.5 FOE_SCALE=1.295";;
esac
for m in $motions; do
  env $ENVS FOE_BACKPROJ=${foe}3d/concept/view_back_cut.png "$B" -b --python foes_basic/tools/render_foe_basic.py -- $GLB foes_basic/$foe/$m $m:$ATK 2>&1 | grep -E "RENDER_OK|Error|Traceback" | sed "s/^/$foe $m: /" &
done
wait
