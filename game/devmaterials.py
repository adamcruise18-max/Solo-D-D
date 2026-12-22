"""Dev room material checks (game/README.md "Dev room"). Pure Python, no Blender.

check(parts, uv) sums up the PBR maps of one asset. Each part is a dict:
color, rough, metal, normal, ao, emit, alpha (True when that map is a texture) and
sizes (texture sizes in px). The dev room writes it on the back of the pedestal.
"""
CHANNELS = (('color', 'C'), ('rough', 'R'), ('metal', 'M'), ('normal', 'N'), ('ao', 'AO'),
            ('emit', 'E'), ('alpha', 'A'))
MAX_PX = 2048  # bigger textures are flagged (asset texture budget)

# Light presets (keys 1 to 5): sun strength, sun colour, sun height and direction (deg), sky colour
# and strength,
# ceiling lights on or off.
LIGHTS = {
    'sun':      {'sun': 4.0, 'sun_color': [1.0, 0.96, 0.9], 'elev': 50, 'azim': 20, 'sky': [0.55, 0.65, 0.8], 'sky_str': 1.0, 'ceiling': False},
    'overcast': {'sun': 0.6, 'sun_color': [0.9, 0.93, 1.0], 'elev': 70, 'azim': 20, 'sky': [0.7, 0.72, 0.75], 'sky_str': 1.4, 'ceiling': False},
    'sunset':   {'sun': 2.5, 'sun_color': [1.0, 0.55, 0.3], 'elev': 8, 'azim': 110, 'sky': [0.8, 0.5, 0.4], 'sky_str': 0.6, 'ceiling': False},
    'night':    {'sun': 0.25, 'sun_color': [0.6, 0.7, 1.0], 'elev': 40, 'azim': 160, 'sky': [0.03, 0.04, 0.08], 'sky_str': 0.5, 'ceiling': False},
    'interior': {'sun': 0.0, 'sun_color': [1.0, 1.0, 1.0], 'elev': 50, 'azim': 20, 'sky': [0.05, 0.05, 0.05], 'sky_str': 0.2, 'ceiling': True},
}
LIGHT_KEYS = ('sun', 'overcast', 'sunset', 'night', 'interior')


def sun_rotation(name):
    """Sun lamp rotation (x, y, z radians) for a light preset: height 'elev' and direction
    'azim' (degrees round the vertical axis) from LIGHTS."""
    import math
    p = LIGHTS[name]
    return (math.radians(90 - p['elev']), 0.0, math.radians(p['azim']))


def check(parts, uv):
    """Return {'channels': [...], 'max_px': n, 'flags': [...]} for one asset."""
    chans = [short for key, short in CHANNELS if any(p.get(key) for p in parts)]
    sizes = [max(s) for p in parts for s in p.get('sizes', [])]
    flags = []
    if not parts:
        flags.append('no material')
    flat = sum(1 for p in parts if not any(p.get(k) for k, _ in CHANNELS))
    if parts and flat == len(parts):
        flags.append('flat colour (no textures)')
    elif flat:
        flags.append('flat colour on %d of %d parts' % (flat, len(parts)))
    if chans and 'N' not in chans:
        flags.append('no normal map')
    if not uv:
        flags.append('no UVs')
    if sizes and max(sizes) > MAX_PX:
        flags.append('texture over %d px' % MAX_PX)
    return {'channels': chans, 'max_px': max(sizes) if sizes else 0, 'flags': flags}


def plate(r):
    """Back plate text: maps, biggest texture, then 'ok' or the flags in short form."""
    head = ' '.join(r['channels']) or 'flat'
    px = '%d px' % r['max_px'] if r['max_px'] else 'no textures'
    return '%s\n%s\n%s' % (head, px, ', '.join(short(f) for f in r['flags']) or 'ok')


def short(flag):
    """Short form of a flag for the plate: 'flat 2/6', 'flat', 'no N', 'no UV', 'big tex'."""
    if flag.startswith('flat colour on'):
        w = flag.split()
        return 'flat %s/%s' % (w[3], w[5])
    return {'flat colour (no textures)': 'flat', 'no normal map': 'no N', 'no UVs': 'no UV',
            'no material': 'no mat'}.get(flag, 'big tex')


def feeds_texture(nodes):
    """True when an image texture feeds these shader nodes: back along the links, through mix,
    separate and normal map nodes, and into node groups from their Group Output node. A vertex
    colour node ends a path. Works on bpy nodes (no bpy import, so tests use plain objects)."""
    def key(n):
        return n.as_pointer() if hasattr(n, 'as_pointer') else id(n)
    todo, seen = list(nodes), set()
    while todo:
        n = todo.pop()
        if key(n) in seen:
            continue
        seen.add(key(n))
        if n.type == 'TEX_IMAGE':
            return True
        if n.type == 'VERTEX_COLOR':
            continue
        if n.type == 'GROUP' and getattr(n, 'node_tree', None):
            todo += [x for x in n.node_tree.nodes if x.type == 'GROUP_OUTPUT']
        todo += [l.from_node for i in n.inputs for l in i.links]
    return False
