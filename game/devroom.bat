@echo off
rem Dev room (game/README.md "Dev room"): build game\devroom.blend from the newest asset files,
rem then play it. Usage: devroom.bat "C:\path\to\UPBGE" ["C:\path\to\assets"]
rem The asset folder holds items\, props\, fixtures\ (.glb). Default: game\devroom-assets.txt.
set UPBGE=%~1
if not "%~2"=="" set LL_ASSETS=%~2
"%UPBGE%\blender.exe" --factory-startup --python "%~dp0make_devroom.py" || exit /b 1
"%UPBGE%\blenderplayer.exe" "%~dp0devroom.blend"
