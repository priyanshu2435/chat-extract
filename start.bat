@echo off
title WhatsApp Group Extractor & Analytics
echo ========================================================
echo  Launching WhatsApp Group Member Message Extractor
echo  100%% Private - 100%% Ban-Risk Free - Runs Locally
echo ========================================================
echo.
echo Starting local web server...
start "" "http://localhost:8080"
python -m http.server 8080
if %ERRORLEVEL% NEQ 0 (
    echo Python was not found, opening index.html directly in browser...
    start "" index.html
)
pause
