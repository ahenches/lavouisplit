"""
Run this script to save reference images of the timer and the game-over Twitter button.
When the timer shows 20s (or 10s), press Enter to capture it.
Then wait for the game-over screen (Twitter/share image visible) and press Enter.

Usage:
  python save_refs.py
"""

import json
import mss
from PIL import Image

CONFIG_FILE = "config.json"

try:
    with open(CONFIG_FILE) as f:
        cfg = json.load(f)
except FileNotFoundError:
    print(f"Missing {CONFIG_FILE} — run find_region.py first.")
    raise SystemExit(1)

TIMER_REGION = cfg["TIMER_REGION"]

def capture(region) -> Image.Image:
    with mss.mss() as sct:
        shot = sct.grab(region)
        return Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")

for seconds in [20, 10, 0]:
    input(f"Get the timer to show {seconds}s remaining, then press Enter...")
    img = capture(TIMER_REGION)
    fname = f"ref_{seconds}s.png"
    img.save(fname)
    print(f"  Saved {fname}\n")

print("Done. You can now run tracker.py")
