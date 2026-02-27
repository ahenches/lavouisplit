@echo off
echo === SETUP ===
echo This will find your game regions and save reference images.
echo Have the game open before continuing.
echo.
echo Step 1: Finding screen regions...
python find_region.py
echo.
echo Step 2: Saving timer reference images...
python save_refs.py
echo.
echo Setup complete! Run run.bat to start tracking.
pause
