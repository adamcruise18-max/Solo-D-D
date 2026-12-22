"""Fill game/assets/ with the models the built interiors use, from the model library
(design/interiors-pass-plan.md). Run it before game/make_blend.py on a PC that has no
LL_ASSETS set. The copies are git-ignored: the library stays the one source.
    python tools/interiors/sync_assets.py LIBRARY_DIR
LIBRARY_DIR has fixtures/, props/, items/ (/mnt/project-files/blender in cloud sessions)."""
import os, shutil, sys
GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game')
sys.path.insert(0, GAME)
import interiors as I

lib = sys.argv[1]
names = sorted({m for d in I.built(GAME) for m in I.models(I.building_files(GAME, d)[0])})  # home and every built house
for m in names:
    dst = os.path.join(GAME, 'assets', m + '.glb')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(os.path.join(lib, m + '.glb'), dst)
print(f'{len(names)} models from {lib}')
