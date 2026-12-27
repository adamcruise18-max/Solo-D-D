"""Build the animal meshes and the empty animal objects (design/animals.md). bpy only.
game/make_blend.py calls build(scene). The shapes come from game/animalshape.py.

Meshes: 'An_<model><coat>_<picture>_<i>' (kept without a user). Objects: POOL objects 'Animal_<i>' far
under the map; game/animals.py gives them a mesh and moves them."""
import time

import bpy
import numpy as np

import animalshape as S

POOL = 24
FACES = {'cow': 2600, 'bear': 2400, 'deer': 2400}   # others: 1900
HIDE = -3000.0
MAT = 'AnimalFur'
UNDER = -15.0       # insides are deeper than this under the map
# metres; slope in radians. Low enough for a coyote, wide enough for a deer.
NEEDLE = .01        # height / longest side of a path triangle that is too thin for the engine
RECAST = {'cell_size': .4, 'cell_height': .2, 'agent_height': .9, 'agent_radius': .35, 'climb_max': .45, 'slope_max': .75}


def fur():
    """One material: the painted colour with fine hair noise fixed to the skin ('rest')."""
    m = bpy.data.materials.get(MAT)
    if m:
        return m
    m = bpy.data.materials.new(MAT)
    m.use_fake_user = True
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = .85
    col = nt.nodes.new('ShaderNodeAttribute'); col.attribute_name = 'Col'
    rest = nt.nodes.new('ShaderNodeAttribute'); rest.attribute_name = 'rest'
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (260, 45, 120)   # hair runs along the body
    no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.0; no.inputs['Detail'].default_value = 2.0
    rg = nt.nodes.new('ShaderNodeMapRange')
    rg.inputs['From Min'].default_value, rg.inputs['From Max'].default_value = .3, .7
    rg.inputs['To Min'].default_value, rg.inputs['To Max'].default_value = .62, 1.35
    mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'
    nt.links.new(rest.outputs['Vector'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], no.inputs['Vector'])
    nt.links.new(no.outputs[0], rg.inputs['Value'])
    nt.links.new(col.outputs['Color'], mx.inputs[0])
    nt.links.new(rg.outputs['Result'], mx.inputs['Scale'])
    nt.links.new(mx.outputs['Vector'], b.inputs['Base Color'])
    return m


def _mesh(name, v, f, col, rest):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in v], [], f)
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([col, np.ones((len(col), 1))], axis=1).astype('f').ravel())
    r = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    r.data.foreach_set('vector', rest.astype('f').ravel())
    me.shade_smooth()
    me.materials.append(fur())
    me.use_fake_user = True
    return me


def skin(kind):
    """Melt the limbs into one skin: (points, faces, normals) at rest."""
    v, f = S.join(S.body_parts(kind))
    me = bpy.data.meshes.new('tmp')
    me.from_pydata([tuple(p) for p in v], [], f)
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    thin = S.Q[kind]['leg'][2]
    rm = ob.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = min(thin * .55, S.Q[kind]['H'] * .02)
    sm = ob.modifiers.new('s', 'LAPLACIANSMOOTH'); sm.iterations = 3; sm.lambda_factor = .6
    dg = bpy.context.evaluated_depsgraph_get()
    n = len(ob.evaluated_get(dg).data.polygons) * 2
    de = ob.modifiers.new('d', 'DECIMATE'); de.ratio = min(1.0, FACES.get(kind, 1900) / n)
    dg.update()
    e = ob.evaluated_get(dg).data
    p = np.empty(len(e.vertices) * 3, 'f'); e.vertices.foreach_get('co', p)
    nr = np.empty(len(e.vertices) * 3, 'f'); e.vertices.foreach_get('normal', nr)
    faces = [tuple(q.vertices) for q in e.polygons]
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return p.reshape(-1, 3).astype(float), faces, nr.reshape(-1, 3).astype(float)


def quadruped(kind):
    pts, faces, nrm = skin(kind)
    names, w = S.weights(kind, pts)
    det = S.details(kind)
    head = names.index('head')
    P, F, Wt = [pts], list(faces), [w]
    o = len(pts)
    for v, f, _bone, _c in det.values():
        P.append(v); F += [tuple(i + o for i in t) for t in f]
        x = np.zeros((len(v), len(names))); x[:, head] = 1
        Wt.append(x); o += len(v)
    P, Wt = np.concatenate(P), np.concatenate(Wt)
    out = {}
    for coat in range(len(S.COATS[kind])):
        col = np.concatenate([S.paint(kind, coat, pts, nrm, names, w)] +
                             [np.tile(S.part_colour(kind, coat, c), (len(v), 1)) for v, _f, _b, c in det.values()])
        for pose, i in S.pictures(kind):
            n = 'An_%s%d_%s_%d' % (kind, coat, pose, i)
            out[n] = _mesh(n, S.deform(kind, P, names, Wt, pose, i), F, col, P)
    return out


def bird(kind):
    out = {}
    for coat in range(len(S.COATS[kind])):
        for pose, i in S.pictures(kind):
            ps = S.bird(kind, 'stand' if pose == 'walk' else pose, i)
            v, f = S.join([(a, b) for a, b, _ in ps])
            col = np.concatenate([np.tile(S.part_colour(kind, coat, c), (len(a), 1)) for a, _b, c in ps])
            col *= (.85 + .3 * S._noise(v, 40, 3))[:, None]
            n = 'An_%s%d_%s_%d' % (kind, coat, pose, i)
            out[n] = _mesh(n, v, f, col, v)
    return out


def meshes(kinds=None):
    out = {}
    for k in kinds or list(S.Q) + list(S.B):
        out.update(bird(k) if k in S.B else quadruped(k))
    return out


def _islands(polys):
    """Groups of faces that share edges, the largest first."""
    edge, up = {}, list(range(len(polys)))

    def top(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i
    for i, p in enumerate(polys):
        for a, b in zip(p, p[1:] + p[:1]):
            k = (min(a, b), max(a, b))
            if k in edge:
                up[top(i)] = top(edge[k])
            else:
                edge[k] = i
    out = {}
    for i in range(len(polys)):
        out.setdefault(top(i), []).append(i)
    return sorted(out.values(), key=len, reverse=True)


def _clean(me):
    """Keep the largest joined area of a path mesh, with no needle triangles. Returns the number of faces.
    UPBGE refuses the whole mesh ("can't find vertex in polygon") for one triangle with its points
    almost on a line. Turned edges remove most of them; the last few (< NEEDLE) go."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    for _ in range(3):
        bmesh.ops.beautify_fill(bm, faces=bm.faces[:], edges=[e for e in bm.edges if len(e.link_faces) == 2],
                                method='ANGLE')
    thin = [f for f in bm.faces if 2 * f.calc_area() < NEEDLE * max(e.calc_length() for e in f.edges) ** 2]
    bmesh.ops.delete(bm, geom=thin, context='FACES')
    bm.verts.index_update()
    bm.faces.ensure_lookup_table()
    keep = set(_islands([tuple(v.index for v in f.verts) for f in bm.faces])[0])
    bmesh.ops.delete(bm, geom=[f for i, f in enumerate(bm.faces[:]) if i not in keep], context='FACES')
    ids = bm.faces.layers.int['.recast_data']
    for i, f in enumerate(bm.faces):
        f[ids] = i + 1
    bm.to_mesh(me)
    bm.free()
    return len(me.polygons)


def path_map(sc, log=print):
    """The path map of the streets (Recast, which is part of UPBGE): object S.PATHS, physics NAVMESH.
    All solid outside meshes go into one mesh first: with 760 objects the operator takes minutes,
    with one it takes seconds. Only the largest joined area stays: no roofs, no closed yards."""
    t = time.time()
    bpy.context.view_layer.update()     # the build moved objects: their matrices are old
    vs, fs, n = [], [], 0
    for o in sc.objects:
        if o.type != 'MESH' or o.game.physics_type != 'STATIC' or not o.data.polygons:
            continue
        m = np.array(o.matrix_world)
        v = np.empty(len(o.data.vertices) * 3, 'f')
        o.data.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        if v[:, 2].max() < UNDER:       # an inside, under the map
            continue
        fs += [tuple(i + n for i in p.vertices) for p in o.data.polygons]
        vs.append(v)
        n += len(v)
    if not vs:
        return None
    ts = bpy.data.scenes.new('nav')     # an own small scene: the operator updates the whole scene
    rd = ts.game_settings.recast_data
    for k, x in RECAST.items():
        setattr(rd, k, x)
    me = bpy.data.meshes.new('nav')
    me.from_pydata([tuple(p) for p in np.concatenate(vs).tolist()], [], fs)
    ob = bpy.data.objects.new('nav', me)
    ts.collection.objects.link(ob)
    win = bpy.context.window or bpy.context.window_manager.windows[0]
    old, win.scene = win.scene, ts      # the operator reads the scene of the window
    with bpy.context.temp_override(window=win, scene=ts, view_layer=ts.view_layers[0], selected_objects=[ob],
                                   selected_editable_objects=[ob], active_object=ob, object=ob):
        bpy.ops.mesh.navmesh_make()
    win.scene = old
    nav = next((o for o in ts.objects if o.game.physics_type == 'NAVMESH'), None)
    if nav and nav.data.polygons:
        n = len(nav.data.polygons)
        keep = _clean(nav.data)
        nav.name = S.PATHS
        ts.collection.objects.unlink(nav)
        sc.collection.objects.link(nav)
        nav.hide_render = True
        log('animals: path map of %d areas (%d with roofs and closed yards), %.1f s' % (keep, n, time.time() - t))
    else:
        log('animals: no path map (no walkable ground)')
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.scenes.remove(ts)
    return nav


def build(sc, log=print):
    path_map(sc, log)
    ms = meshes()
    col = bpy.data.collections.new('Animals')
    sc.collection.children.link(col)
    first = ms['An_dog0_stand_0']
    for i in range(POOL):
        ob = bpy.data.objects.new('Animal_%d' % i, first)
        col.objects.link(ob)
        ob.location = (i * 3.0, 0, HIDE)
        ob.rotation_mode = 'XYZ'
        ob.game.physics_type = 'NO_COLLISION'
    log('animals: %d meshes, %d faces in the largest, %d objects' % (len(ms), max(len(m.polygons) for m in ms.values()), POOL))
