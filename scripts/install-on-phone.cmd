@echo off
title PEN DOWN - install on phone
setlocal
if "%~1"=="run" goto main
call "%~f0" run > "%~dp0install-log.txt" 2>&1
type "%~dp0install-log.txt"
echo.
pause
exit /b
:main
set "APK=%~dp0Phone app\PEN-DOWN.apk"
set "ADB="
for /f "delims=" %%A in ('where adb 2^>nul') do if not defined ADB set "ADB=%%A"
if not defined ADB if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if not defined ADB if exist "%USERPROFILE%\AppData\Local\Android\Sdk\platform-tools\adb.exe" set "ADB=%USERPROFILE%\AppData\Local\Android\Sdk\platform-tools\adb.exe"
if not defined ADB if exist "C:\platform-tools\adb.exe" set "ADB=C:\platform-tools\adb.exe"
if not defined ADB if exist "%~dp0platform-tools\adb.exe" set "ADB=%~dp0platform-tools\adb.exe"
if not defined ADB (
  echo Could not find adb on this PC.
  echo ADB_NOT_FOUND
  exit /b 1
)
echo Using adb: %ADB%
echo.
"%ADB%" start-server
echo Phones connected:
"%ADB%" devices -l
echo.
echo Installing PEN DOWN... (if your phone asks, tap Allow / Install)
"%ADB%" install -r "%APK%"
echo.
if %ERRORLEVEL%==0 (echo DONE - PEN DOWN is installed on your phone.) else (echo INSTALL FAILED - see the message above.)
echo.
exit /b
