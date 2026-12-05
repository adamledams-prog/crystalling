"""One-off: clean Rodeo skin PNGs (checkerboard / flat bg -> proper PNG)."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SKINS = ROOT / "public" / "images" / "persos" / "skins"


def remove_checkerboard(src: Path, dst: Path) -> None:
    im = Image.open(src).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            # AI checkerboard grays (~180-240 equal channels)
            if a < 16:
                continue
            spread = max(r, g, b) - min(r, g, b)
            avg = (r + g + b) / 3
            if spread < 12 and 168 <= avg <= 248:
                px[x, y] = (r, g, b, 0)
    im.save(dst, "PNG", optimize=True)


def white_to_alpha(src: Path, dst: Path, threshold: int = 248) -> None:
    im = Image.open(src).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if r >= threshold and g >= threshold and b >= threshold:
                px[x, y] = (r, g, b, 0)
            elif r >= 235 and g >= 235 and b >= 235:
                soft = min(255, (255 - min(r, g, b)) * 3)
                px[x, y] = (r, g, b, int(255 - soft))
    im.save(dst, "PNG", optimize=True)


def black_to_alpha(src: Path, dst: Path, threshold: int = 28) -> None:
    im = Image.open(src).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if max(r, g, b) <= threshold:
                px[x, y] = (0, 0, 0, 0)
    im.save(dst, "PNG", optimize=True)


def main() -> int:
  hd_in = Path(sys.argv[1]) if len(sys.argv) > 1 else SKINS / "rodeo-sentinelle-lame.png"
  px_in = Path(sys.argv[2]) if len(sys.argv) > 2 else SKINS / "rodeo-sentinelle-lame-pixel.png"
  hd_out = SKINS / "rodeo-sentinelle-lame.png"
  px_out = SKINS / "rodeo-sentinelle-lame-pixel.png"

  if hd_in.exists():
      remove_checkerboard(hd_in, hd_out)
      print("HD ->", hd_out)
  if px_in.exists():
      im = Image.open(px_in)
      px = im.convert("RGBA").load()
      sample = px[0, 0][:3]
      if sum(sample) > 600:
          white_to_alpha(px_in, px_out)
      else:
          black_to_alpha(px_in, px_out)
      print("Pixel ->", px_out)
  return 0


if __name__ == "__main__":
    raise SystemExit(main())