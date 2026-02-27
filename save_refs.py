"""
Run this script to save reference images of the timer.
When the timer shows 20s (or 10s), press Enter to capture it.

Usage:
  python save_refs.py
"""

import mss
from PIL import Image

TIMER_REGION = {"left": 1138, "top": 122, "width": 80, "height": 53}

def capture(region) -> Image.Image:
    with mss.mss() as sct:
        shot = sct.grab(region)
        return Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")

for seconds in [20, 10]:
    input(f"Get the timer to show {seconds}s remaining, then press Enter...")
    img = capture(TIMER_REGION)
    fname = f"ref_{seconds}s.png"
    img.save(fname)
    print(f"  Saved {fname}\n")

print("Done. You can now run tracker.py")
