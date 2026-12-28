#!/bin/bash
FILE=$(python3 -c "import sys,json; print(json.load(sys.stdin).get('tool_input',{}).get('file_path',''))" 2>/dev/null)
case "$FILE" in */src/*.ts) ;; *) exit 0 ;; esac
[ -f "$FILE" ] || exit 0

if HITS=$(grep -nE 'setTintFill|preFX|postFX|setPipeline|setPostPipeline|BitmapMask|Geom\.Point|Math\.PI2' "$FILE"); then
  printf 'Phaser 3 API removed in Phaser 4:\n%s\nRead node_modules/phaser/skills/v3-to-v4-migration/SKILL.md\n' "$HITS" >&2
  exit 2
fi
exit 0
