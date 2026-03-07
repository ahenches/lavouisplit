"""
Region finder — run this BEFORE tracker.py to get the pixel coords
of the score and timer on your screen.

Usage:
  python find_region.py

Move your mouse over the relevant element in the browser and press:
  S  → save current mouse position as the SCORE anchor
  T  → save current mouse position as the TIMER anchor
  Q  → quit, save config.json, and print a summary

The script will also take a screenshot of a crop around the
saved anchors so you can verify the crop looks right.
"""

import json
import mss
from PIL import Image

try:
    from pynput import keyboard, mouse
except ImportError:
    print("Install pynput first:  pip install pynput")
    raise

CONFIG_FILE = "config.json"

anchors: dict[str, tuple[int, int]] = {}
_mouse_ctrl = mouse.Controller()


REGION_SIZES = {
    "score": (250, 120),
    "timer": (180,  70),
}


def _crop_region(cx: int, cy: int, w: int = 200, h: int = 50) -> dict:
    return {"left": cx - w // 2, "top": cy - h // 2, "width": w, "height": h}


def _snapshot(name: str, cx: int, cy: int):
    w, h = REGION_SIZES.get(name, (200, 50))
    region = _crop_region(cx, cy, w, h)
    with mss.mss() as sct:
        shot = sct.grab(region)
        img  = Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")
    fname = f"preview_{name}.png"
    img.save(fname)
    print(f"  Preview saved → {fname}  (region: {region})")


def on_press(key):
    try:
        ch = key.char.upper() if hasattr(key, "char") and key.char else None
    except AttributeError:
        ch = None

    if ch == "S":
        pos = _mouse_ctrl.position
        anchors["score"] = pos
        print(f"Score anchor set at {pos}")
        _snapshot("score", *pos)

    elif ch == "T":
        pos = _mouse_ctrl.position
        anchors["timer"] = pos
        print(f"Timer anchor set at {pos}")
        _snapshot("timer", *pos)

    elif ch == "Q":
        config = {}
        for name, (cx, cy) in anchors.items():
            w, h = REGION_SIZES.get(name, (200, 50))
            config[f"{name.upper()}_REGION"] = _crop_region(cx, cy, w, h)
        with open(CONFIG_FILE, "w") as f:
            json.dump(config, f, indent=2)
        print(f"\nConfig saved to {CONFIG_FILE}:")
        for k, v in config.items():
            print(f"  {k}: {v}")
        return False   # stop listener


def main():
    print("Move mouse over the SCORE and press S.")
    print("Move mouse over the TIMER and press T.")
    print("Press Q when done.\n")
    with keyboard.Listener(on_press=on_press) as listener:
        listener.join()


if __name__ == "__main__":
    main()
