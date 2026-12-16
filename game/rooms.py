"""Room scenes in UPBGE (game/README.md, "Doors and rooms"). Builds the room of the current
place from LL.room() boxes as two meshes with bpy at runtime (solid, and see-through fixtures),
1000 m below the home ground, and moves the RoomLamp into it. build() / clear().
Rooms are never deleted while the game runs: removing bpy data then crashes UPBGE 0.50
(idtype.cc:359). clear() hides the room and suspends its physics; build() shows it again
for the same place."""
import json
import bpy
import bge

ORIGIN = (0.0, 0.0, -1000.0)   # the front door, inside; the room goes toward +Y (game -z)
MATS = {'floor': 'RoomFloor', 'wall': 'RoomWall', 'ceiling': 'RoomCeiling',
        'fixture': 'RoomFixture', 'door': 'RoomDoor', 'frame': 'RoomFrame'}
_rooms = {}   # place key -> [kx game objects]
_shown = None  # place key of the room on show


def to_blender(x, z, y0=0.0):
    """Game axes (x, z south, y up) in the room -> Blender world axes."""
    ox, oy, oz = ORIGIN
    return ox + x, oy - z, oz + y0


def _mesh(name, boxes, solid):
    """One mesh object from boxes, converted to a game object. Returns the game object."""
    verts, faces, mat_of = [], [], []
    names = list(MATS.values())
    for b in boxes:
        x0, x1 = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2
        z0, z1 = b['z'] - b['d'] / 2, b['z'] + b['d'] / 2
        y0, y1 = b['y0'], b['y0'] + b['h']
        o = len(verts)
        for (x, z, y) in ((x0, z0, y0), (x1, z0, y0), (x1, z1, y0), (x0, z1, y0),
                          (x0, z0, y1), (x1, z0, y1), (x1, z1, y1), (x0, z1, y1)):
            verts.append(to_blender(x, z, y))
        for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            faces.append(tuple(o + i for i in f))
            mat_of.append(names.index(MATS.get(b['kind'], 'RoomFixture')))
    used = sorted(set(mat_of))  # only the materials this mesh uses (no empty slots)
    slot = {m: i for i, m in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for m in used:
        me.materials.append(bpy.data.materials.get(names[m]))
    for p, m in zip(me.polygons, mat_of):
        p.material_index = slot[m]
    me.update()
    ob = bpy.data.objects.new(name, me)
    ob.game.physics_type = 'STATIC' if solid else 'NO_COLLISION'
    bpy.context.scene.collection.objects.link(ob)
    sc = bge.logic.getCurrentScene()
    kx = sc.convertBlenderObject(ob)
    return kx if kx is not None else sc.objects.get(ob.name)


def build(room, place):
    """Show the room of a place (LL.room() result; built on the first visit, and again when
    the boxes change, for example a home project was built). Returns the inside door
    {x, y, nx, ny} in Blender axes."""
    global _shown
    clear()
    key = '%s:%x' % (place, hash(json.dumps(room, sort_keys=True)) & 0xffffffff)
    if key in _rooms:
        for kx in _rooms[key]:
            kx.visible = True
            kx.restorePhysics() if hasattr(kx, 'restorePhysics') else kx.resumePhysics()
    else:
        boxes = room['boxes']
        solid = [b for b in boxes if b.get('solid', True)]
        loose = [b for b in boxes if not b.get('solid', True)]
        made = [_mesh('RoomSolid', solid, True)]
        if loose:
            made.append(_mesh('RoomLoose', loose, False))
        _rooms[key] = [kx for kx in made if kx is not None]
    _shown = key
    sz = room['size']
    lamp = bge.logic.getCurrentScene().objects.get('RoomLamp')
    if lamp:
        lamp.worldPosition = to_blender(0, -sz['d'] / 2, sz['h'] - 0.3)
    ox, oy, _ = ORIGIN
    return {'id': 'inside', 'x': ox, 'y': oy, 'nx': 0.0, 'ny': 1.0, 'kind': 'inside'}


def clear():
    """Hide the room on show and suspend its physics (nothing is deleted)."""
    global _shown
    for kx in _rooms.get(_shown, []):
        try:
            kx.visible = False
            kx.suspendPhysics()
        except Exception as e:
            print('rooms: hide', e)
    _shown = None
    lamp = bge.logic.getCurrentScene().objects.get('RoomLamp')
    if lamp:
        lamp.worldPosition = (0, 0, -2000)
