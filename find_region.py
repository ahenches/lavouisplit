"""
Region finder — run this BEFORE tracker.py to get the pixel coords
of the score and timer on your screen.

Usage:
  python find_region.py

Move your mouse over the score / timer text in the browser and press:
  S  → save current mouse position as the SCORE anchor
  T  → save current mouse position as the TIMER anchor
  Q  → quit and print the regions to paste into tracker.py

The script will also take a screenshot of a 200×50 crop around the
saved anchors so you can verify the crop looks right.
"""

import time
import mss
from PIL import Image

try:
    from pynput import keyboard, mouse
except ImportError:
    print("Install pynput first:  pip install pynput")
    raise

anchors: dict[str, tuple[int, int]] = {}
_mouse_ctrl = mouse.Controller()


def _crop_region(cx: int, cy: int, w: int = 200, h: int = 50) -> dict:
    return {"left": cx - w // 2, "top": cy - h // 2, "width": w, "height": h}


def _snapshot(name: str, cx: int, cy: int):
    region = _crop_region(cx, cy)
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
        print("\n── Paste these into tracker.py ─────────────────────────")
        for name, (cx, cy) in anchors.items():
            r = _crop_region(cx, cy)
            key_name = f"{name.upper()}_REGION"
            print(f'{key_name} = {{"left": {r["left"]}, "top": {r["top"]}, "width": {r["width"]}, "height": {r["height"]}}}')
        print("─────────────────────────────────────────────────────────")
        return False   # stop listener


def main():
    print("Move mouse over the SCORE and press S.")
    print("Move mouse over the TIMER and press T.")
    print("Press Q when done.\n")
    with keyboard.Listener(on_press=on_press) as listener:
        listener.join()


if __name__ == "__main__":
    main()
