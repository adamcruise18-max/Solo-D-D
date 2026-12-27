"""Numbers of the sound (design/sound.md). Pure Python, tested by game/test_sound.py, used by
game/sound.py: when a step sounds, on which surface, and how loud each loop is."""
import math
import random

import skymath as sm

# ---------- files (game/sounds/<name>.ogg) ----------
LOOPS = ('rain', 'rain_heavy', 'rain_roof', 'wind', 'wind_strong', 'wind_in', 'room', 'fire')
SURFACES = ('concrete', 'grass', 'wood', 'carpet', 'snow')
SHOTS = {'door_open': 2, 'door_close': 4, 'door_locked': 2, 'creak': 3,
         'cloth': 4, 'match': 2, 'wood': 3, 'cook': 2, 'pot': 3, 'water': 3, 'chop': 2, 'switch': 1, **{'step_' + s: 5 for s in SURFACES}}
# loudness of one-shot sounds (the files of one kind have the same loudness)
GAIN = {'door_open': .75, 'door_close': .8, 'door_locked': .7, 'creak': .22,
        'cloth': .45, 'match': .5, 'wood': .5, 'cook': .5, 'pot': .4, 'water': .5, 'chop': .7, 'switch': .4,
        'step_concrete': .34, 'step_grass': .36, 'step_wood': .40, 'step_carpet': .28, 'step_snow': .40}
STEP_GAIN = {'walk': 1.0, 'run': 1.5, 'land': 1.9}


def files():
    """Names of all sound files."""
    return list(LOOPS) + ['%s_%d' % (k, i) for k, n in SHOTS.items() for i in range(n)]


# ---------- steps ----------
WALK_M, RUN_M = 0.75, 1.25   # metres for one step
RUN_AT = 2.4                 # m/s: faster than this is a run (movemath: walk 1.4, run 3.5)
FIRST = 0.7                  # the first step comes after this part less of a step
TICK_M = 1.5                 # more in one tick is a door or a load, not a walk
SLOW_TICK_S = 0.4            # ... but a very slow frame (cloud tests) can hold more
STAND_S = 0.3                # after this time with no move, the next step is a first step
AIR_S = 0.22                 # shorter than this in the air is a stair, not a fall


class Steps:
    """Counts the metres of the player and says when a foot comes down."""

    def __init__(self):
        self.part, self.still, self.air = FIRST, 0.0, 0.0

    def move(self, metres, dt, ground=True):
        """metres moved in this tick of dt seconds -> 'walk', 'run', 'land' or None."""
        if metres > TICK_M and (dt < SLOW_TICK_S or metres > 6 * dt):
            self.__init__()
            return None
        if not ground:
            self.air += dt
            return None
        if self.air:
            fell, self.air = self.air > AIR_S, 0.0
            if fell:
                self.part = 0.0
                return 'land'
        if metres < 0.05 * dt:
            self.still += dt
            return None
        if self.still > STAND_S:
            self.part = max(self.part, FIRST)
        self.still = 0.0
        run = metres / max(dt, 1e-6) > RUN_AT
        self.part += metres / (RUN_M if run else WALK_M)
        if self.part < 1:
            return None
        self.part %= 1.0
        return 'run' if run else 'walk'


# ---------- surfaces ----------
# part of the material name (game/build_yard.py ground_mat: 'yard_<key>') -> surface; the first match wins
GROUND = (('grass', 'grass'), ('moss', 'grass'), ('mulch', 'grass'), ('needles', 'grass'), ('leaves', 'grass'),
          ('dirt', 'grass'), ('mud', 'grass'), ('soil', 'grass'), ('deck', 'wood'), ('wood', 'wood'), ('plank', 'wood'))
FLOOR = {'living room': 'wood', 'hall': 'wood', 'bedroom': 'carpet', 'second bedroom': 'carpet',
         'kitchen': 'concrete', 'bathroom': 'concrete', 'garage': 'concrete'}   # finish keys of interiors/finishes.json
SNOW_AT = 0.4                # snow on the ground (look_model.Ground, 0..1) that you hear


def ground_surface(material, snow=0.0):
    """Surface under the player outside, from the material name of the ground."""
    if snow >= SNOW_AT:
        return 'snow'
    name = (material or '').lower()
    return next((s for k, s in GROUND if k in name), 'concrete')


def floor_surface(layout, o, pos):
    """Surface of the floor finish under pos = (x, y, feet z) in a layout with origin o."""
    if not layout:
        return 'wood'
    px, pz, py = pos[0] - o[0], -(pos[1] - o[1]), pos[2] - o[2]
    best = None
    for p in layout['parts']:
        if p['kind'] != 'floor' or p.get('group') != 'finish' or p['y'] > py + 0.4:
            continue
        if abs(px - p['x']) <= p['w'] / 2 and abs(pz - p['z']) <= p['d'] / 2 and (best is None or p['y'] > best['y']):
            best = p
    return FLOOR.get(best.get('finish'), 'wood') if best else 'wood'


# ---------- what the player does ----------
# event name (game/sound.py event(), ids of interiors/home_actions.json) -> [(seconds later, kind in SHOTS)]
EVENTS = {
    'locked': [(0, 'door_locked')],
    'sleep': [(0, 'cloth'), (.7, 'cloth'), (4.2, 'cloth')], 'rest': [(0, 'cloth')],
    'cook': [(0, 'cook')], 'add_wood': [(0, 'wood'), (.6, 'wood')], 'break_furniture': [(0, 'chop')],
    'heater': [(0, 'switch')],
    'dry_clothes': [(0, 'cloth'), (.6, 'cloth'), (1.3, 'cloth')], 'store_all': [(0, 'cloth'), (.5, 'wood')],
    'boil': [(0, 'water'), (2.7, 'pot')], 'filter_water': [(0, 'water')], 'purify': [(0, 'water')],
    'drink_safe': [(0, 'water')], 'drink_raw': [(0, 'water')],
    'drink_tank': [(0, 'water')], 'fill_jug': [(0, 'water')], 'collect_tap': [(0, 'water')], 'collect_toilet': [(0, 'water')],
}
# home actions with no sound yet: an engine and a dog need good recordings
SILENT = {'run_generator', 'feed_stray', 'play_dog', 'treat_dog', 'dog_follow'}
MATCH_S = 1.2     # a new fire: the match comes this long after the wood
SLEEP_S = 4.0     # the loops go down and come back in this time


def sounds_for(name, fire_burns):
    """[(seconds later, kind)] for an event; an unknown name is silent."""
    out = list(EVENTS.get(name, ()))
    if name == 'add_wood' and not fire_burns:
        out.append((MATCH_S, 'match'))
    return out


def dip(t):
    """Loudness factor of the loops t seconds after you go to sleep."""
    if not 0 < t < SLEEP_S:
        return 1.0
    return 1.0 - 0.9 * sm.smooth(0, 1.2, t) * (1 - sm.smooth(SLEEP_S - 1.5, SLEEP_S, t))


# ---------- loops ----------
FIRE_ROOM = 'living room'     # the fireplace


def _ramp(a, b, x):
    return min(max((x - a) / (b - a), 0.0), 1.0)


def levels(view, inside, room=None):
    """{loop: loudness 0..1} for the weather and the fire of the rules view. room: label of the room
    you are in, or None."""
    w = view.get('weather') or {}
    rain = sm.look_of(w.get('type', 'clear'))['rain']      # the same number that shows the drops
    mph = float(w.get('wind') or 0)
    out = dict.fromkeys(LOOPS, 0.0)
    if inside:
        out['rain_roof'] = 0.75 * rain
        out['wind_in'] = 0.05 + 0.60 * _ramp(5, 45, mph)
        out['room'] = 0.50
        if view.get('fire', 0) > 0 and (view.get('location') or {}).get('kind') == 'home':
            out['fire'] = 0.70 if room == FIRE_ROOM else 0.15
        return out
    out['rain'] = 0.70 * min(1.0, rain * 1.6)
    out['rain_heavy'] = 0.60 * _ramp(0.45, 1.0, rain)
    out['wind'] = 0.10 + 0.55 * _ramp(0, 25, mph)
    out['wind_strong'] = 0.75 * _ramp(15, 50, mph)
    return out


DOOR_S, WEATHER_S = 0.2, 4.0


def fade(now, goal, dt, fast):
    """Move a loudness to its goal: fast through a door, slow for the weather."""
    new = goal + (now - goal) * math.exp(-dt / (DOOR_S if fast else WEATHER_S))
    return goal if abs(goal - new) < 1e-4 else new


# ---------- variations ----------
class Pick:
    """A number 0..n-1 for a kind of sound, not the same one twice in a row."""

    def __init__(self, rnd=None):
        self.rnd, self.last = rnd or random.Random(), {}

    def __call__(self, kind, n):
        i = self.rnd.randrange(n - 1) if n > 1 and kind in self.last else self.rnd.randrange(n)
        if kind in self.last and n > 1 and i >= self.last[kind]:
            i += 1
        self.last[kind] = i
        return i
