"""Street doors of the 9 home cells for the UPBGE game (game/README.md, "Doors and rooms").
Reads the street export (doors.json, game axes x, z; normal nx, nz) and writes game/world/doors.json
in Blender axes (x, y = -z; normal nx, ny = -nz). Cars are left out (they are not doors).
  python3 tools/blender/game_doors.py [/mnt/project-files/blender/streets/doors.json]"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/blender/streets/doors.json'
CELLS = {'%d,%d' % (cx, cz) for cx in (-1, 0, 1) for cz in (-1, 0, 1)}

out = []
with open(SRC) as f:
    src = json.load(f)
for d in src:
    if d.get('cell') not in CELLS or d.get('kind') == 'car':
        continue
    out.append({'id': d['id'], 'x': round(d['x'], 3), 'y': round(-d['z'], 3),
                'nx': round(d['nx'], 4), 'ny': round(-d['nz'], 4), 'kind': d['kind'],
                'street': d.get('street'), 'place': d.get('placeId'), 'name': d.get('name')})
path = os.path.join(ROOT, 'game', 'world', 'doors.json')
os.makedirs(os.path.dirname(path), exist_ok=True)
with open(path, 'w') as f:
    json.dump(out, f, separators=(',', ':'))
print(len(out), 'doors ->', path)
