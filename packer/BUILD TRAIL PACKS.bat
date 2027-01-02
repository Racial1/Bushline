@echo off
setlocal
title Bushline trail pack builder
cd /d "%~dp0"
if not exist build_pack.py (echo Right-click the zip, choose Extract All, then run this from the new folder. & pause & exit /b 1)
set "PY="
for %%V in (3.13 3.12 3.11 3.10) do if not defined PY py -%%V -c "import struct,sys;sys.exit(struct.calcsize('P')!=8)" >nul 2>&1 && set "PY=py -%%V"
if not defined PY if exist "%LocalAppData%\Programs\Python\Python312\python.exe" set "PY="%LocalAppData%\Programs\Python\Python312\python.exe""
if defined PY goto have
echo Installing Python 3.12...
winget install -e --id Python.Python.3.12 --scope user --accept-source-agreements --accept-package-agreements
set "PY="%LocalAppData%\Programs\Python\Python312\python.exe""
%PY% -V >nul 2>&1 || (echo Python did not install. Get Python 3.12 from python.org, then run this again. & pause & exit /b 1)
:have
if not exist env\Scripts\python.exe %PY% -m venv env
env\Scripts\python.exe -m pip install -q --disable-pip-version-check osmium numpy shapely rasterio pyogrio || (echo Could not install the map tools. Check your internet and run this again. & pause & exit /b 1)
echo.
echo Which trail regions do you want? Separate them with spaces. Examples:
echo    ontario quebec          utah new-york          canada          usa          mexico
set "WANT="
set /p "WANT=Regions: "
if not defined WANT set "WANT=ontario"
env\Scripts\python.exe build_pack.py work %WANT%
if errorlevel 1 (echo. & echo It stopped early. Run this file again and it picks up where it left off. & echo If it stops again, report it on the GitHub Issues page with a picture of this window. & pause & exit /b 1)
echo.
echo Finished. Copy the .blp files from the regions folder to your phone, then in Bushline tap Offline, Trail regions, Load from file.
explorer "%~dp0regions"
pause
