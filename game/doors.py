"""Street doors (game/README.md, "Doors and rooms"). Pure Python, no UPBGE: which door the
player looks at, the prompt text, and where to stand after leaving."""
import json
import math
import os
import re

REACH = 3.0                     # metres from the door point (you see the whole door from here)
FACING = math.radians(60)       # the door must be this close to the view direction
OUT = 1.5                       # stand this far outside after leaving
HOUSE_KINDS = (0, 3)


def looks_at(px, py, yaw, tx, ty):
    """True when point (tx, ty) is within FACING of the view direction (yaw 0 looks +Y)."""
    dx, dy = tx - px, ty - py
    dist = math.hypot(dx, dy)
    if dist <= 0.05:
        return True
    return (dx * -math.sin(yaw) + dy * math.cos(yaw)) / dist >= math.cos(FACING)


def door_ahead(doors, px, py, yaw, reach=REACH):
    """Nearest door within reach that the player stands outside of and looks at, or None.
    yaw 0 looks +Y; forward = (-sin yaw, cos yaw)."""
    fx, fy = -math.sin(yaw), math.cos(yaw)
    best, best_d = None, reach
    for d in doors:
        dx, dy = d['x'] - px, d['y'] - py
        dist = math.hypot(dx, dy)
        if dist > best_d:
            continue
        if (px - d['x']) * d['nx'] + (py - d['y']) * d['ny'] <= 0:
            continue  # behind the door (inside the wall)
        if dist > 0.05 and (dx * fx + dy * fy) / dist < math.cos(FACING):
            continue  # not looking at it
        best, best_d = d, dist
    return best


def outside_spot(d):
    """(x, y, yaw) 1.5 m outside the door, looking away from it."""
    x, y = d['x'] + d['nx'] * OUT, d['y'] + d['ny'] * OUT
    return x, y, math.atan2(-d['nx'], d['ny'])  # forward (-sin yaw, cos yaw) = (nx, ny)


def opens(d):
    """True for the doors that open in this step: houses (not shops or named places)."""
    return d.get('kind') in HOUSE_KINDS and not d.get('place') and not d.get('name')


def prompt(d, home, visited):
    """Text at the bottom middle of the screen when the player looks at door d."""
    if home:
        return 'E  Go inside your home'
    if not opens(d):
        return 'Locked. Nothing to find here yet'
    if visited:
        return 'E  Go back into the house'
    return 'E  Go into the house (most doors are locked)'


def dna_rooms(folder, door_id):
    """search_rooms of <folder>/<door id>.json, or None (no file, bad file). folder may be a
    list: the first folder with the file wins (houses: interiors/dna, shops, school and civic
    buildings: interiors/places). The rules check the list again (3 to 12 names)."""
    if not re.fullmatch(r'[A-Za-z0-9_-]+', str(door_id)):
        return None
    for d in ([folder] if isinstance(folder, str) else folder):
        p = os.path.join(d, door_id + '.json')
        if not os.path.exists(p):
            continue
        try:
            with open(p, encoding='utf8') as f:
                rooms = json.load(f).get('search_rooms')
        except (OSError, ValueError, AttributeError):
            return None
        return rooms if isinstance(rooms, list) else None
    return None
