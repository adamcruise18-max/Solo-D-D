"""Draw distance by kind of object (design/speed-techniques.md, "Level of detail").

Small parts stop drawing first: the yard parts of a house (house_<id>_soft, game/build_join.py)
past SMALL_M, the street trees (tiles street_plants_<i>_<j>, or single street_plant_<n> with
LL_TREE_INSTANCES) past TREES_M, everything past the
camera far distance FAR_M. The fog of game/look.py goes to the horizon colour from 75% of FAR_M,
so the edge is not seen. Grass has its own radius (game/grass.py).

UPBGE 0.50 object LOD levels (Object.lod_levels) did not switch by distance in a cloud test
(2026-12-28: level 1 at every distance), so this module shows and hides objects itself.

    drawdist.start(scene)               # once: camera far distance
    drawdist.frame(scene, (x, y))       # each tick: does nothing until the player moves STEP_M
"""
FAR_M = 900.0     # camera far distance (Adam 2026-12-28 speed list; fog thread agreed 900 m)
SMALL_M = 150.0   # yard plants and other small house parts
TREES_M = 600.0   # street tree tiles (128 m each, distance to the tile origin)
HYST_M = 10.0     # an object must come this far inside its limit to show again (no flicker)
STEP_M = 4.0      # check again after the player moves this far
_cache = {}


def limit(name):
    """Draw distance in m for an object name, or None (camera far distance only)."""
    if name.startswith('house_') and name.endswith('_soft'):
        return SMALL_M
    if name.startswith('street_plants_') or name.startswith('street_plant_'):  # tiles, or single trees
        return TREES_M
    return None


def reset():
    """Forget the object list (after objects are added or removed: streaming)."""
    _cache.clear()


def start(scene, far=FAR_M):
    cam = getattr(scene, 'active_camera', None)
    if cam is not None:
        cam.far = far


def frame(scene, player_xy):
    """Show or hide the objects with a limit by their distance to the player at Blender (x, y).
    Returns the number hidden."""
    c = _cache.get(id(scene))
    if c is None:
        obs = []
        for ob in scene.objects:
            lim = limit(ob.name)
            if lim is not None:
                p = ob.worldPosition
                obs.append((ob, float(p[0]), float(p[1]), lim))
        c = _cache[id(scene)] = {'obs': obs, 'at': None, 'hidden': 0}
    px, py = float(player_xy[0]), float(player_xy[1])
    if c['at'] is not None and (px - c['at'][0]) ** 2 + (py - c['at'][1]) ** 2 < STEP_M * STEP_M:
        return c['hidden']
    c['at'] = (px, py)
    hidden = 0
    for ob, x, y, lim in c['obs']:
        d2 = (x - px) ** 2 + (y - py) ** 2
        if ob.visible:
            vis = d2 < lim * lim
        else:
            vis = d2 < (lim - HYST_M) ** 2
        if ob.visible != vis:
            ob.visible = vis
        hidden += not vis
    c['hidden'] = hidden
    return hidden
