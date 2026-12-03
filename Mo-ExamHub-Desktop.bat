@echo off
setlocal
set "PYTHONUTF8=1"
set "APP_DIR=%~dp0"

where pythonw >nul 2>&1
if %errorlevel%==0 (
    start "" pythonw "%APP_DIR%ExamHubDesktop.pyw" %*
    exit /b 0
)

if exist "C:\Users\hs207\AppData\Local\Programs\Python\Python313\pythonw.exe" (
    start "" "C:\Users\hs207\AppData\Local\Programs\Python\Python313\pythonw.exe" "%APP_DIR%ExamHubDesktop.pyw" %*
    exit /b 0
)

where python >nul 2>&1
if %errorlevel%==0 (
    start "" python "%APP_DIR%ExamHubDesktop.pyw" %*
    exit /b 0
)

echo Khong tim thay Python (pythonw.exe / python.exe) tren may.
pause
exit /b 1
