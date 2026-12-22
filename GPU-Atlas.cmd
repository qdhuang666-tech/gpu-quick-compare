@echo off
cd /d "%~dp0"
python -m server.main --open
if errorlevel 1 pause
