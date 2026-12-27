@echo off
rem Play Last Light: Portland (game/README.md "Play"). Double-click this file.
rem It finds blenderplayer.exe of UPBGE: first in the UPBGE folder named on the command line,
rem then in a folder named UPBGE (or upbge-*) here or in up to 4 parent folders.
setlocal enabledelayedexpansion
set "HERE=%~dp0"
set "PLAYER="
if not "%~1"=="" if exist "%~1\blenderplayer.exe" set "PLAYER=%~1\blenderplayer.exe"
set "D=%HERE%"
for /l %%i in (0,1,4) do (
  if not defined PLAYER (
    for /d %%u in ("!D!UPBGE" "!D!upbge-*") do (
      if not defined PLAYER if exist "%%~u\blenderplayer.exe" set "PLAYER=%%~u\blenderplayer.exe"
      if not defined PLAYER for /d %%v in ("%%~u\upbge-*") do (
        if not defined PLAYER if exist "%%~v\blenderplayer.exe" set "PLAYER=%%~v\blenderplayer.exe"
      )
    )
    set "D=!D!..\"
  )
)
if not defined PLAYER (
  echo Could not find UPBGE ^(blenderplayer.exe^).
  echo Put this game folder next to your UPBGE folder, or run: play.bat "C:\path\to\upbge-0.50-windows-x64"
  pause
  exit /b 1
)
echo Starting the game with !PLAYER!
"!PLAYER!" "%HERE%last-light.blend"
