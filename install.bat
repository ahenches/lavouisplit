@echo off
echo Checking Python...
python --version >nul 2>&1
if errorlevel 1 (
    echo Python not found. Download it at https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH" during install.
    pause
    exit /b 1
)

echo Installing dependencies (first run downloads ~300MB of OCR model)...
pip install -r requirements.txt

echo.
echo Done! Run setup.bat to configure your screen regions, then run.bat to start.
pause
