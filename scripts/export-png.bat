@echo off
chcp 65001 >nul
cd /d "%~dp0.."
python "scripts\export-png.py"
if errorlevel 1 pause
