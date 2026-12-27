#!/bin/sh
# Builds game/native/softcore.c for Windows (needs gcc-mingw-w64-x86-64) and Linux (needs gcc).
set -e
cd "$(dirname "$0")/../game/native"
F="-O3 -std=c99 -Wall -shared -fno-math-errno"
x86_64-w64-mingw32-gcc $F -static-libgcc -s -o softcore.dll softcore.c
gcc $F -fPIC -fvisibility=hidden -s -o softcore.so softcore.c -lm
ls -l softcore.dll softcore.so
