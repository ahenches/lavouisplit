"""
Flash game score tracker
Saves a screenshot of the score region when the timer image matches a reference.

Setup:
  1. Run `python find_region.py` to get pixel coordinates.
  2. Fill in SCORE_REGION and TIMER_REGION below.
  3. Run `python save_refs.py` to capture timer reference images at 20s and 10s.
  4. Run `python tracker.py`.

Dependencies:
  pip install mss pillow
"""

import mss
from PIL import Image
import time
import os
from datetime import datetime

# ── CONFIGURATION ─────────────────────────────────────────────────────────────
SCORE_REGION = {"left": 855, "top": 85, "width": 245, "height": 127}
TIMER_REGION = {"left": 1138, "top": 122, "width": 80,  "height": 53}

CHECKPOINTS        = [20, 10]   # must have a ref_20s.png and ref_10s.png
CAPTURE_HZ         = 10         # captures per second
CONFIRM_FRAMES     = 3          # consecutive identical frames required before triggering
# ──────────────────────────────────────────────────────────────────────────────


def _capture(sct, region) -> Image.Image:
    shot = sct.grab(region)
    return Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")


def _same(a: Image.Image, b: Image.Image) -> bool:
    return a.tobytes() == b.tobytes()


def _load_refs() -> dict[int, Image.Image]:
    refs = {}
    for cp in CHECKPOINTS:
        fname = f"ref_{cp}s.png"
        if not os.path.exists(fname):
            print(f"Missing reference image: {fname}")
            print("Run save_refs.py first.")
            raise SystemExit(1)
        refs[cp] = Image.open(fname).convert("RGB").resize(
            (TIMER_REGION["width"], TIMER_REGION["height"])
        )
    return refs


def main():
    refs = _load_refs()
    os.makedirs("captures", exist_ok=True)

    attempt  = 1
    hit      = set()          # checkpoints already triggered this attempt
    streaks  = {cp: 0 for cp in CHECKPOINTS}   # consecutive match counter per checkpoint

    print("Score tracker running — Ctrl+C to stop.")
    print(f"Watching for: {sorted(CHECKPOINTS, reverse=True)}s remaining\n")

    interval = 1.0 / CAPTURE_HZ

    first_cp = max(CHECKPOINTS)  # 20s — the checkpoint that signals a new attempt

    with mss.mss() as sct:
        while True:
            try:
                timer_img = _capture(sct, TIMER_REGION)

                for cp in sorted(CHECKPOINTS, reverse=True):  # 20 before 10
                    ref = refs[cp]
                    if _same(timer_img, ref):
                        streaks[cp] += 1
                    else:
                        streaks[cp] = 0

                    if cp in hit:
                        # If 20s is re-confirmed it means a new attempt started
                        # while the previous one failed (never reached 10s)
                        if cp == first_cp and streaks[cp] == CONFIRM_FRAMES:
                            attempt += 1
                            hit = set()
                            streaks = {c: 0 for c in CHECKPOINTS}
                            score_img = _capture(sct, SCORE_REGION)
                            fname = f"captures/attempt{attempt:03d}_{cp}s.png"
                            score_img.save(fname)
                            print(f"[Attempt {attempt}] {cp:2d}s remaining → saved {fname} (prev attempt failed)")
                            hit.add(cp)
                            streaks[cp] = CONFIRM_FRAMES + 1  # prevent immediate re-trigger
                        continue

                    if streaks[cp] == CONFIRM_FRAMES:
                        score_img = _capture(sct, SCORE_REGION)
                        fname = f"captures/attempt{attempt:03d}_{cp}s.png"
                        score_img.save(fname)
                        print(f"[Attempt {attempt}] {cp:2d}s remaining → saved {fname}")
                        hit.add(cp)

                # Reset for next attempt once all checkpoints hit
                if hit == set(CHECKPOINTS):
                    attempt += 1
                    hit = set()
                    # Set above CONFIRM_FRAMES so lingering frames can't re-trigger
                    streaks = {cp: CONFIRM_FRAMES + 1 for cp in CHECKPOINTS}

                time.sleep(interval)

            except KeyboardInterrupt:
                break

    print(f"\nCaptures saved in ./captures/")


if __name__ == "__main__":
    main()
