#!/bin/sh
# Renders the two faceplate textures from the Calc-U-1600 faceplate generator (only needed after the art changes):
#   assets/plate.webp  the plate without display and keys;  assets/face.webp  everything (key caps and bezel are cut from it)
# and copies the 5x7 LCD font to assets/font.json. Needs uv, Google Chrome, cwebp or ImageMagick, and the Calc-U checkout.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
CALCU=${CALCU:-$HERE/../../../Calc-U}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
export PYTHONDONTWRITEBYTECODE=1
uv run "$CALCU/products/calc-u-1600/faceplate/build_svg_1600.py" --keep-svg --no-png -o "$TMP/face.svg"
uv run --with lxml python - "$TMP" "$CALCU" "$HERE" <<'PY'
import sys, json
from lxml import etree
tmp, calcu, here = sys.argv[1:]
t = etree.parse(f"{tmp}/face.svg", etree.XMLParser(huge_tree=True))
for ident in ("display", "keys"):
    for g in t.xpath(f'//*[@id="{ident}"]'):
        g.getparent().remove(g)
t.write(f"{tmp}/plate.svg")
sys.path.insert(0, f"{calcu}/tools/faceplate")
from lcdfont import FONT
json.dump({k: ["".join(str(int(b)) for b in r) if not isinstance(r, str) else r for r in v] for k, v in FONT.items()},
          open(f"{here}/assets/font.json", "w"), ensure_ascii=False)
PY
for n in face plate; do
  "$CALCU/tools/faceplate/render.sh" "$TMP/$n.svg" "$TMP/$n.png"
  magick "$TMP/$n.png" -background '#b9bdc1' -alpha remove -quality 86 "$HERE/assets/$n.webp"
done
