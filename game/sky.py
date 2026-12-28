"""The sky of the game (design/sky.md, game/README.md "Sky"): world shader and Sun lamp.

build(scene)               make_blend.py: makes the shader in the world 'Sky', sets the lamp 'Sun'
frame(scene, view, inside) main.py, every tick: moves the sky to the game time and weather
STATE                      numbers for game/look.py: sun_dir, sun_color, sun_str, horizon, fog, night, moon

During play only numbers in the shader change (nodes with a name that starts with 'LL '), so nothing
compiles again. The world is also the environment light: metal reflects this sky."""
import math, os, time
import bpy
import skymath as sm
import precip

KINDS = ('fair', 'broken', 'overcast')
RIM = 1.02                # tools/sky/clouds.py
UPDATE_S = 0.25           # shortest real time between changes of the sky; see skymath.step_due
WEATHER_S = 20.0          # real seconds to blend to a new weather
MIN_PER_S = 12 / 60       # game minutes in one real second (main.py TIME_SCALE)
CLOUD_TURN = 0.0016       # radians the clouds turn in one game minute, for wind 1
INSIDE = 0.01             # sky light in a building: the rooms are under the ground, with no real shade
STATE = {}
_s = {'t': None, 'look': None, 'turn': 0.0, 'last': None, 'next': 0.0, 'shown': None, 'lamp': None, 'inside': False, 'wind': 0.0}


# ---------- shader ----------
class _E:
    """A value or vector in the node tree, with normal operators."""
    def __init__(self, g, sock, vec=False):
        self.g, self.sock, self.vec = g, sock, vec

    def _op(self, op, *rest):
        vec = self.vec or any(isinstance(r, _E) and r.vec or isinstance(r, tuple) for r in rest)
        return self.g.vmath(op, self, *rest) if vec else self.g.math(op, self, *rest)

    def __add__(self, o): return self._op('ADD', o)
    def __sub__(self, o): return self._op('SUBTRACT', o)
    def __mul__(self, o): return self._op('MULTIPLY', o)
    __radd__, __rmul__ = __add__, __mul__
    def __rsub__(self, o): return self.g.math('SUBTRACT', o, self)
    def __truediv__(self, o): return self.g.math('DIVIDE', self, o)
    def __pow__(self, o): return self.g.math('POWER', self, o)


class _Graph:
    def __init__(self, tree):
        self.t = tree

    def new(self, kind, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if isinstance(v, _E):
            self.t.links.new(v.sock, sock)
        elif sock.type == 'VECTOR':
            sock.default_value = v if isinstance(v, tuple) else (v, v, v)
        elif sock.type == 'RGBA':
            sock.default_value = (*v, 1)
        else:
            sock.default_value = v

    def math(self, op, *a, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        for s, v in zip(n.inputs, a):
            self.put(s, v)
        return _E(self, n.outputs[0])

    def vmath(self, op, *a):
        n = self.new('ShaderNodeVectorMath', operation=op)
        for s, v in zip(n.inputs, a):
            self.put(s, v)
        one = op in ('DOT_PRODUCT', 'DISTANCE', 'LENGTH')
        return _E(self, n.outputs['Value' if one else 'Vector'], not one)

    def dot(self, a, b): return self.vmath('DOT_PRODUCT', a, b)

    def num(self, name, vec=True):
        """A number (or 3 numbers) that Python changes during play."""
        n = self.new('ShaderNodeCombineXYZ', name='LL ' + name, label=name)
        return _E(self, n.outputs[0], True) if vec else self.xyz(_E(self, n.outputs[0], True))[0]

    def xyz(self, v):
        n = self.new('ShaderNodeSeparateXYZ'); self.put(n.inputs[0], v)
        return [_E(self, o) for o in n.outputs]

    def join(self, x, y, z=0.0):
        n = self.new('ShaderNodeCombineXYZ')
        for s, v in zip(n.inputs, (x, y, z)):
            self.put(s, v)
        return _E(self, n.outputs[0], True)

    def step(self, a, b, x):
        """Smooth step from 0 at a to 1 at b."""
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for s, v in zip(n.inputs[:3], (x, a, b)):
            self.put(s, v)
        return _E(self, n.outputs[0])

    def mix(self, a, b, k):
        return a + (b - a) * k

    def tex(self, name, uv, color=False, ext='EXTEND', kind='ShaderNodeTexImage'):
        im = bpy.data.images.load(os.path.join(sm.DATA, name), check_existing=True)
        im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        im.alpha_mode = 'CHANNEL_PACKED'
        n = self.new(kind, image=im, interpolation='Linear')
        if kind == 'ShaderNodeTexImage':
            n.extension = ext
        self.put(n.inputs[0], uv)
        return _E(self, n.outputs[0], True), (_E(self, n.outputs[1]) if len(n.outputs) > 1 else None)


def _shader(world):
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    g = _Graph(tree)
    D = g.vmath('NORMALIZE', _E(g, g.new('ShaderNodeTexCoord').outputs['Generated'], True))
    dx, dy, dz = g.xyz(D)
    up = g.math('MAXIMUM', dz, 0.0)
    sun = g.num('sun')

    # clear air: two tiles of the table (one sun height below, one above)
    n, rows = sm._ATM['n'], len(sm.ROWS)
    flat = g.vmath('NORMALIZE', g.join(dx, dy)); sflat = g.vmath('NORMALIZE', g.vmath('MULTIPLY', sun, (1.0, 1.0, 0.0)))
    az = g.math('ARCCOSINE', g.math('MINIMUM', g.math('MAXIMUM', g.dot(flat, sflat), -1.0), 1.0))
    u = (g.math('SQRT', az * (1 / math.pi)) * (n - 1) + 0.5) * (1 / n)
    v = g.math('SQRT', g.math('ARCSINE', g.math('MINIMUM', up, 1.0)) * (2 / math.pi)) * (n - 1) + 0.5
    row, ga, gb = g.xyz(g.num('row'))
    a, _ = g.tex('atmosphere.exr', g.join(u, (row * n + v) * (1 / (n * rows))))
    b, _ = g.tex('atmosphere.exr', g.join(u, (row * n + v + n) * (1 / (n * rows))))
    thin = g.math('POWER', 1.0 - up, 4.0)                       # the low sky has more air
    col = (a * ga + b * gb) * g.num('tint') + g.num('dark_sky') * (thin * 0.9 + 0.8)

    # stars and Milky Way, turned to the star frame; the moon hides them
    star_dir = g.num('east') * dx + g.num('north') * dy + g.num('up') * dz
    stars, _ = g.tex('stars.png', star_dir, True, kind='ShaderNodeTexEnvironment')
    star_k, moon_k, disc_k = g.xyz(g.num('gains'))
    moon = g.num('moon')
    px, py = g.dot(D, g.num('moon_right')) * (1 / 0.00452), g.dot(D, g.num('moon_up')) * (1 / 0.00452)
    r2 = px * px + py * py
    face = g.math('LESS_THAN', r2, 1.0) * g.math('GREATER_THAN', g.dot(D, moon), 0.5)
    edge = g.step(1.0, 0.86, r2) * face
    col = col + stars * (star_k * g.step(0.0, 0.35, up) * (1.0 - face))
    pz = g.math('SQRT', g.math('MAXIMUM', 1.0 - r2, 0.0))
    sunlit = g.dot(g.join(px, py, pz), g.num('moon_sun'))
    face_tex, _ = g.tex('moon.png', g.join(px * 0.5 + 0.5, py * 0.5 + 0.5))
    phase = g.step(-0.04, 0.30, sunlit) * 1.0 + 0.012
    col = col + face_tex * (edge * phase * moon_k) * (1.0, 0.97, 0.90)

    # sun disc (0.27 deg) and the bright air near it
    ds = g.vmath('DISTANCE', D, sun)
    rr = g.math('MINIMUM', ds * (1 / 0.0047), 1.0)
    limb = g.math('SQRT', g.math('MAXIMUM', 1.0 - rr * rr, 0.0)) * 0.6 + 0.4
    cam = _E(g, g.new('ShaderNodeLightPath').outputs['Is Camera Ray'])
    sun_c = g.num('disc')
    glow = g.math('EXPONENT', ds * -28.0) * 0.55 + g.math('EXPONENT', ds * -160.0) * 2.0
    disc = sun_c * (g.step(0.0049, 0.0044, ds) * limb * disc_k * cam + glow)

    # clouds: light from 4 sides and from the top, times the sun; light of the sky
    q = g.math('DIVIDE', 0.5 / RIM, up + 1.0)
    cs, sn, _z = g.xyz(g.num('turn'))
    cu, cv = (dx * cs + dy * sn) * q + 0.5, (dy * cs - dx * sn) * q + 0.5
    uv = g.join(cu, cv)
    w3 = g.num('light_a')                                       # east, north, west
    w_s, w_t, _z = g.xyz(g.num('light_b'))                      # south, top
    dl = g.vmath('DISTANCE', D, g.num('cloud_sun'))
    fwd = g.math('EXPONENT', dl * -3.2)                         # thin cloud near the sun is bright
    ks = g.xyz(g.num('cover'))
    c_sun, c_amb = g.num('c_sun'), g.num('c_amb')
    clear = g.math('EXPONENT', g.math('DIVIDE', -0.016, up + 0.004))   # far clouds go into the haze
    left = None
    for kind, k in zip(KINDS, ks):
        A, As = g.tex('clouds_%s_a.png' % kind, uv)
        B, _ = g.tex('clouds_%s_b.png' % kind, uv)
        bt, ba, bc = g.xyz(B * B)
        light = g.dot(A * A, w3) + As * As * w_s + bt * w_t
        alpha = bc * k * clear
        ph = 0.80 + fwd * (1.0 - bc * 0.75) * 2.2
        c = c_sun * (light * ph) + c_amb * ba
        col = g.mix(col, c, alpha)
        left = (1.0 - alpha) if left is None else left * (1.0 - alpha)
    col = col + disc * (left * left)

    # haze at the horizon (same colour as the fog of game/look.py) and the ground below it
    amount, scale, _z = g.xyz(g.num('haze'))
    hz = g.math('MINIMUM', amount * g.math('EXPONENT', up * scale), 1.0)
    hor = g.num('horizon')
    col = g.mix(col, hor, hz)
    ground = g.dot(hor, (0.33, 0.34, 0.33)) * (0.17, 0.16, 0.13)   # grass and streets, for reflections
    col = g.mix(col, _E(g, ground.sock, True), g.step(-0.01, -0.16, dz))
    bg = g.new('ShaderNodeBackground', name='LL light')
    g.put(bg.inputs['Color'], col); bg.inputs['Strength'].default_value = 1.0
    out = g.new('ShaderNodeOutputWorld')
    tree.links.new(bg.outputs[0], out.inputs[0])


def _cloud_light(d, turn):
    """Parts of the 5 cloud lights (east, north, west, south, top) for a light from d."""
    c, s = math.cos(turn), math.sin(turn)
    x, y, z = d[0] * c + d[1] * s, d[1] * c - d[0] * s, d[2]
    r = x * x + y * y or 1.0
    top = sm.smooth(0.12, 0.85, z)
    side = 1 - top
    return [side * v for v in (max(x, 0) ** 2 / r, max(y, 0) ** 2 / r, min(x, 0) ** 2 / r, min(y, 0) ** 2 / r)] + [top]


def _apply(world, st, look, turn, light=1.0):
    nodes = world.node_tree.nodes

    def put(name, *v):
        # foreach_set does not start an update of the node tree (0.5 ms for each plain write)
        nodes['LL ' + name].inputs.foreach_set('default_value', (*v, 0.0, 0.0)[:3])
    mo = st['moon_data']
    put('sun', *st['sun']); put('row', st['row'], *st['row_gain']); put('tint', *st['tint'])
    put('dark_sky', *st['dark_sky'])
    for name, a in zip(('east', 'north', 'up'), st['axes']):
        put(name, *a)
    put('gains', st['stars'] * 0.9, st['moon_gain'], 14.0)
    put('moon', *mo['dir']); put('moon_right', *mo['right']); put('moon_up', *mo['up']); put('moon_sun', *mo['sun'])
    veil = look['sun'] ** 0.5 if look['tint_b'] < 0.8 else 1.0   # in smoke the sun is a red disc
    veil *= (1 - min(1.0, look['overcast'] * 1.2)) ** 2           # no sun disc under a closed cloud
    put('disc', *(c * t * t * 0.45 * veil for c, t in zip(st['disc'], st['tint'])))
    put('turn', math.cos(turn), math.sin(turn))
    lights = _cloud_light(st['cloud_dir'], turn)
    put('light_a', *lights[:3]); put('light_b', *lights[3:])
    put('cloud_sun', *st['cloud_dir'])
    put('cover', *(min(1.0, look[k]) for k in KINDS))
    put('c_sun', *st['c_sun']); put('c_amb', *st['c_amb'])
    put('haze', look['haze'], -1.0 / max(look['haze_h'], 0.01)); put('horizon', *st['horizon'])
    nodes['LL light'].inputs['Strength'].default_value = light   # one plain write: Blender sees all the changes


def _lamp(st, look):
    from mathutils import Vector
    lt = bpy.data.lights.get('Sun')
    if lt:
        lt.energy = st['sun_str']; lt.color = st['sun_color']; lt.angle = math.radians(look['soft'])
    return Vector(st['sun_dir']).to_track_quat('Z', 'Y')      # the lamp shines along its -Z


def set_time(scene, t, weather='clear', turn=0.6):
    """Show the sky of one moment (build time, dev room, pictures). Returns STATE."""
    look = weather if isinstance(weather, dict) else sm.look_of(weather)
    st = sm.sky_state(t, look)
    _apply(scene.world, st, look, turn)
    q = _lamp(st, look)
    o = bpy.data.objects.get('Sun')
    if o:
        o.rotation_mode = 'XYZ'; o.rotation_euler = q.to_euler()
    _share(st)
    return STATE


def _share(st):
    STATE.update({k: st[k] for k in ('sun_dir', 'sun_color', 'sun_str', 'horizon', 'fog', 'night', 'moon')})


def build(scene):
    """At build time: the world 'Sky' (made if it is missing) and its first look."""
    w = scene.world or bpy.data.worlds.new('Sky')
    scene.world = w
    if hasattr(w, 'sun_threshold'):
        w.sun_threshold = 0.0           # the lamp is the sun: Eevee must not make a second one
    _shader(w)
    precip.build(scene)
    set_time(scene, 8 * 60)
    for im in bpy.data.images:
        if im.filepath and 'sky_data' in im.filepath:
            im.pack()                   # the .blend works without the folder


# ---------- in the game ----------
def _turn_lamp(scene, st, look):
    q = _lamp(st, look)
    if 'Sun' in scene.objects and sm.lamp_due(_s.get('lamp_dir'), st['sun_dir']):
        _s['lamp_dir'] = tuple(st['sun_dir'])
        scene.objects['Sun'].worldOrientation = q.to_matrix()


def frame(scene, view, inside=None):
    """Every tick. Smooths the whole minutes of the rules, blends the weather. Returns STATE."""
    now = time.perf_counter()
    dt = min(now - _s['last'], 1.0) if _s['last'] is not None else 0.0
    _s['last'] = now
    goal_t = float(view['time'])
    goal = sm.look_of((view.get('weather') or {}).get('type', 'clear'))
    first = _s['t'] is None
    if first or abs(goal_t - _s['t']) > 3:              # new game, load, sleep, long action
        _s['turn'] += 0.0 if first else CLOUD_TURN * min(abs(goal_t - _s['t']), 600)
        _s['t'], _s['look'] = goal_t, goal
        _s['next'] = 0.0
    else:
        step = dt * MIN_PER_S
        _s['t'] += max(0.0, step + (goal_t + 0.5 - _s['t'] - step) * min(1.0, dt * 0.2))
        # same speed for all parts: about WEATHER_S from one weather to the next
        _s['look'] = sm.blend(_s['look'], goal, 1 - math.exp(-3 * dt / WEATHER_S))
        _s['turn'] += CLOUD_TURN * step * _s['look']['wind']
    wind = float((view.get('weather') or {}).get('wind') or 0)
    _s['wind'] = wind if first else _s['wind'] + (wind - _s['wind']) * min(1.0, dt / 5)
    precip.frame(scene, _s['look'], _s['wind'], inside, dt)
    if bool(inside) != _s['inside']:                    # through a door: change at once
        _s['inside'], _s['next'] = bool(inside), 0.0
    if _s['lamp'] and _s['next']:                       # the lamp follows one tick after the world
        q, _s['lamp'] = _s['lamp'], None
        _turn_lamp(scene, *q)
        return STATE
    if now < _s['next']:
        return STATE
    at_once = not _s['next']
    _s['next'] = now + UPDATE_S
    new = (_s['t'], _s['turn'], _s['look'], sm.sun_dir(_s['t'])[2])
    if not at_once and not sm.step_due(_s['shown'], new):
        return STATE
    _s['shown'] = new
    st = sm.sky_state(_s['t'], _s['look'])
    precip.colours(st, inside)
    light = INSIDE if inside else 1.0
    if inside:                                          # no sun, no fog in the rooms
        st.update(sun_str=0.0, fog=0.0, horizon=tuple(c * light for c in st['horizon']))
    _apply(bpy.context.scene.world, st, _s['look'], _s['turn'], light)
    if at_once:
        _s['lamp'] = None
        _turn_lamp(scene, st, _s['look'])
    else:
        _s['lamp'] = (st, _s['look'])
    _share(st)
    return STATE
