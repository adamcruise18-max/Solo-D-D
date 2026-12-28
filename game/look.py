"""Render look for UPBGE (design/render-look.md): contrast, contact shadows, fog, clean edges,
and the effects of design/graphics-effects.md: scattering, colour grade, lit air, plane reflection.
make_blend.py calls build(scene) once; main.py calls frame(scene, view, inside, sky) each tick.
The World and the Sun belong to game/sky.py: this module only reads its state."""
import math, os, time
import look_model as model

_st = {'q': None, 'last': None, 'fog': None, 'edge': None,
       'lamps': None, 'on': set(), 'place': 0, 'gain': None,
       'mirror': '', 'seen': None}
OFF = os.environ.get('LL_LOOK') == 'off'

FOG = """
uniform vec4 u_lens;    // half width and half height of the view at 1 m, near, far
uniform vec4 u_fog;     // colour, density per metre
uniform vec4 u_sun;     // direction to the sun in view space, glow strength
uniform vec4 u_glow;    // sun colour, saturation
uniform vec4 u_dark;    // colour grade: factor for dark parts, brightness (the eye opens in the dark)
uniform vec4 u_bright;  // colour grade: factor for bright parts, part of the fog that is clear air
uniform vec4 u_up;      // world up in view space, camera height over the fog floor
// the part of an object's own colour that is left at depth z on this ray (1 m of ray depth = ray)
vec3 clear_at(float z, vec3 ray, out float len)
{
  float n = u_lens.z, f = u_lens.w;
  vec3 p = ray * (2.0 * n * f / (f + n - (2.0 * z - 1.0) * (f - n)));
  len = length(p);
  // more fog near the ground: mean of exp(-h / 25 m) along the ray
  float h0 = max(u_up.w, 0.0) / 25.0, dh = dot(p, u_up.xyz) / 25.0;
  float low = exp(-h0) * (abs(dh) < 0.001 ? 1.0 : (1.0 - exp(-dh)) / dh);
  // clear air takes blue light first (Rayleigh); water and smoke take all colours (Mie)
  vec3 most = mix(vec3(1.0), vec3(0.62, 0.95, 1.75), u_bright.w);
  // the far edge of the map is always hidden
  float edge = 1.0 - smoothstep(0.75, 0.98, len / f);
  return exp(-u_fog.w * most * len * clamp(low, 0.0, 2.0)) * edge;
}
uniform vec4 u_beam;    // place of the sun in the picture (0..1), sun shafts (0 = off), flashlight beam (0 = off)
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// the light in the air on the ray through uv: sun shafts and the flashlight beam
float lit_air(vec2 uv)
{
  float lit = 0.0;
  float start = hash(floor(gl_FragCoord.xy));
  if (u_beam.z > 0.0) {
    // walk to the sun: each step that sees the sky lets light through the air
    vec2 way = u_beam.xy - uv, p = uv;
    way *= min(1.0, 0.75 / max(length(way), 1e-4)) / float(24);
    float w = 1.0, sum = 0.0, all = 0.0;
    p += way * start;
    for (int i = 0; i < 24; i++) {
      if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) sum += step(1.0, textureLod(bgl_DepthTexture, p, 0.0).x) * w;
      all += w; w *= 0.96; p += way;
    }
    vec2 off = (uv - u_beam.xy) * vec2(u_lens.x / u_lens.y, 1.0);
    lit = u_beam.z * sum / all * exp(-dot(off, off) * 1.6);
  }
  if (u_beam.w > 0.0) {
    // the spot lamp is a hand's way from the eye: add the light of the air along the view ray
    float z = textureLod(bgl_DepthTexture, uv, 0.0).x, n = u_lens.z, f = u_lens.w;
    float d = min(2.0 * n * f / (f + n - (2.0 * z - 1.0) * (f - n)), 9.0);
    vec3 ray = vec3((uv * 2.0 - 1.0) * u_lens.xy, -1.0);
    float sum = 0.0;
    for (int i = 0; i < 12; i++) {
      float t = d * (float(i) + start) / 12.0;
      vec3 q = ray * t - vec3(0.12, -0.12, 0.0);
      float r = max(length(q), 0.3);
      sum += smoothstep(0.914, 0.985, -q.z / r) / (r * r + 0.6);
    }
    lit += u_beam.w * sum * d / 12.0;
  }
  return lit;
}
void main(void)
{
  vec2 uv = bgl_TexCoord.xy;
  vec3 c = textureLod(bgl_RenderedTexture, uv, 0.0).rgb;
  float z = textureLod(bgl_DepthTexture, uv, 0.0).x;
  if (z >= 1.0) {
    // a sky pixel on an edge holds some colour of the object next to it: fog it like the object
    vec2 px = 1.0 / vec2(textureSize(bgl_DepthTexture, 0));
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.0944 + float(i / 3) * 0.5236;  // 4 rings of 3
      z = min(z, textureLod(bgl_DepthTexture, uv + vec2(cos(a), sin(a)) * px * (1.0 + float(i / 3) * 0.6), 0.0).x);
    }
  }
  if (z < 1.0 && u_fog.w > 0.0) {
    vec3 ray = vec3((uv * 2.0 - 1.0) * u_lens.xy, -1.0);
    float len, other;
    vec3 t = clear_at(z, ray, len);
    if (t.g < 0.8) {
      // The depth is one sample but the colour is a mean. In a small hole between leaves the depth is
      // far and the colour is leaf: use no more fog than the mean of the pixels round it.
      vec2 px = 1.0 / vec2(textureSize(bgl_DepthTexture, 0));
      vec3 sum = vec3(0.0); float count = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        float q = textureLod(bgl_DepthTexture, uv + vec2(x, y) * px, 0.0).x;
        if (q < 1.0) { sum += clear_at(q, ray, other); count += 1.0; }
      }
      if (count > 0.5) t = max(t, sum / count);
    }
    vec3 dir = normalize(ray);
    float m = dot(dir, u_sun.xyz);
    // haze sends the sun light forward (Henyey-Greenstein, g = 0.7); clear air to the front and the back
    float mie = 0.51 / pow(max(1.49 - 1.4 * m, 1e-3), 1.5);
    float ray_l = mix(1.0, 0.8 + 0.3 * m * m, u_bright.w);
    c = c * t + (u_fog.rgb * ray_l + u_glow.rgb * mie * u_sun.w * 0.25) * (1.0 - t);
  }
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, u_glow.w), 0.0) * u_dark.w;
  l = max(l * u_dark.w, 0.0);
  c *= mix(u_dark.rgb, u_bright.rgb, l / (l + 0.18));   // 0.18: middle grey
  // Lit air at half resolution (design/graphics-effects.md): the engine gives no second picture to a
  // filter, so the left lower quarter of the alpha channel holds the half-size picture. EDGE reads it.
  vec2 half_uv = uv * 2.0;
  bool on = u_beam.z + u_beam.w > 0.0 && half_uv.x < 1.02 && half_uv.y < 1.02;
  fragColor = vec4(c, on ? lit_air(min(half_uv, 1.0)) : 0.0);
}
"""

# FXAA (short form) on a compressed brightness, then a small sharpen where there is no edge.
EDGE = """
uniform float u_smooth;  // 1 inside buildings: smooth the light grain on plain walls
float lum(vec3 c) { float l = dot(max(c, 0.0), vec3(0.299, 0.587, 0.114)); return sqrt(l / (1.0 + l)); }
uniform vec4 u_air;     // colour of the lit air, 1 = on
float air_at(vec2 uv)
{
  // the half-size picture of FOG in the alpha channel: mean of 5 places takes the grain away
  vec2 px = 1.0 / vec2(textureSize(bgl_RenderedTexture, 0)), h = uv * 0.5, top = vec2(0.5) - px;
  float a = 2.0 * textureLod(bgl_RenderedTexture, min(h, top), 0.0).a;
  a += textureLod(bgl_RenderedTexture, clamp(h + px * vec2(1.5, 0.5), px, top), 0.0).a;
  a += textureLod(bgl_RenderedTexture, clamp(h + px * vec2(-0.5, 1.5), px, top), 0.0).a;
  a += textureLod(bgl_RenderedTexture, clamp(h + px * vec2(-1.5, -0.5), px, top), 0.0).a;
  a += textureLod(bgl_RenderedTexture, clamp(h + px * vec2(0.5, -1.5), px, top), 0.0).a;
  return a / 6.0;
}
vec3 at(vec2 uv) { return textureLod(bgl_RenderedTexture, uv, 0.0).rgb; }
void main(void)
{
  vec2 px = 1.0 / vec2(textureSize(bgl_RenderedTexture, 0));
  vec2 uv = bgl_TexCoord.xy;
  vec3 m = at(uv);
  vec3 nw = at(uv + vec2(-1.0, 1.0) * px), ne = at(uv + px), sw = at(uv - px), se = at(uv + vec2(1.0, -1.0) * px);
  float lm = lum(m), a = lum(nw), b = lum(ne), c = lum(sw), d = lum(se);
  float lo = min(lm, min(min(a, b), min(c, d))), hi = max(lm, max(max(a, b), max(c, d)));
  vec3 o;
  if (hi - lo > max(0.03, hi * 0.11)) {
    vec2 dir = vec2((a + b) - (c + d), (b + d) - (a + c));  // along the edge
    float k = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03125, 0.0078));
    dir = clamp(dir * k, -8.0, 8.0) * px;
    vec3 r1 = 0.5 * (at(uv - dir / 6.0) + at(uv + dir / 6.0));
    vec3 r2 = 0.5 * r1 + 0.25 * (at(uv - dir * 0.5) + at(uv + dir * 0.5));
    float l2 = lum(r2);
    o = (l2 < lo || l2 > hi) ? r1 : r2;
  }
  else if (u_smooth > 0.5) {
    // mean of the near pixels of the same brightness (walls have no fine detail to lose)
    vec3 sum = m; float w = 1.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec3 q = at(uv + vec2(x, y) * 1.5 * px);
      float k = max(0.0, 1.0 - abs(lum(q) - lm) * 18.0);
      sum += q * k; w += k;
    }
    o = sum / w;
  }
  else {
    o = max(m + (m - 0.25 * (nw + ne + sw + se)) * 0.35, 0.0);
  }
  if (u_air.w > 0.0) o += u_air.rgb * air_at(uv);
  fragColor = vec4(o, 1.0);
}
"""


def build(scene):
    """Settings that are saved in the .blend. `scene` is the bpy scene."""
    if OFF:
        return
    import detail, weathered
    print('render look: noise on %d materials, soft light in %d' % detail.build(scene))
    print('render look: weather on %d materials' % weathered.build(scene))
    _build_mirror(scene)
    _build_shadows()
    v = scene.view_settings
    v.view_transform = 'AgX'
    v.look = 'AgX - Medium High Contrast'
    apply_level(scene, model.DEFAULT)


def stream_piece(col):
    """The stream export calls this for each inside before it writes the file."""
    if not OFF:
        import detail
        detail.stream_piece(col)
        for o in col.all_objects:
            o.hide_probe_plane = True       # a room is never in the reflection of the street


SHADOW_M = 0.006                 # metres of one shadow pixel: the default 1 mm costs much and shows nothing


def _build_mirror(scene):
    """The plane that catches the reflection for puddles; frame() lays it on the wet street."""
    import bpy
    if 'LL_mirror' in bpy.data.objects:
        return
    d = bpy.data.lightprobes.new('LL_mirror', 'PLANE')
    d.influence_distance, d.clip_start = 0.35, 0.001
    ob = bpy.data.objects.new('LL_mirror', d)
    ob.scale, ob.location = (18.0, 18.0, 1.0), (0, 0, -3000)
    scene.collection.objects.link(ob)
    for o in scene.objects:     # the reflection is a second picture of the world: draw only big things in it
        o.hide_probe_plane = not _reflects(o)


def _reflects(o):
    """True for a tree, a house part or a car: a thing that a puddle can show."""
    mats = ' '.join(m.name for m in getattr(o.data, 'materials', None) or () if m)
    return o.type == 'MESH' and model.reflects(o.name, mats, max(o.dimensions), o.matrix_world.translation.z)


def _reflect_near(x, y):
    """Draw only the things near the player in the reflection. Changes an object only when it must."""
    import bpy
    from mathutils import Vector
    if _st['seen'] is None:     # (object, centre x, centre y, radius)
        _st['seen'] = []
        for o in bpy.data.objects:
            if o.type == 'MESH' and not o.hide_probe_plane:
                c = o.matrix_world @ (sum((Vector(b) for b in o.bound_box), Vector()) / 8)
                _st['seen'].append((o, c.x, c.y, max(o.dimensions) / 2))
    for o, cx, cy, r in _st['seen']:
        far = math.hypot(cx - x, cy - y) - r > model.MIRROR_M
        if o.hide_probe_plane != far:
            o.hide_probe_plane = far


def _build_shadows():
    """Soft shadows from every lamp; the sun shadow has no more pixels than the eye sees."""
    import bpy
    sun, flash = bpy.data.lights.get('Sun'), bpy.data.lights.get('LL_flashlight')
    if sun:
        sun.shadow_maximum_resolution = SHADOW_M
    if flash:
        flash.shadow_soft_size, flash.shadow_maximum_resolution = 0.035, 0.003
    if 'Player' in bpy.data.objects:    # it moves each frame, so Eevee must draw its shadow again each frame
        bpy.data.objects['Player'].visible_shadow = False


def apply_level(scene, level):
    """Set the Eevee options of a quality level on the bpy scene."""
    p, e = model.LEVELS[level], scene.eevee
    e.use_raytracing = e.use_fast_gi = True
    e.fast_gi_method = 'GLOBAL_ILLUMINATION' if p['gi'] == 'light' else 'AMBIENT_OCCLUSION_ONLY'
    e.fast_gi_resolution = p['gi_size']
    e.fast_gi_ray_count = p['gi_rays']
    e.fast_gi_step_count = p['gi_steps']
    e.fast_gi_distance = 6.0
    e.ray_tracing_options.trace_max_roughness = 0.2  # rough parts use the fast GI only
    e.shadow_ray_count, e.shadow_step_count = p['shadow_rays'], p['shadow_steps']


def _add(sc, i, text):
    import bge
    return sc.filterManager.addFilter(i, bge.logic.RAS_2DFILTER_CUSTOMFILTER, text)


def frame(sc, view, inside=None, sky=None):
    """Update the fog from the sky state and watch the frame rate. `sc` is the bge scene."""
    if OFF:
        _lamps(sc, sc.active_camera, sky, inside)  # main.py leaves the lamps to this module
        return
    now = time.perf_counter()
    if _st['q'] is None:
        _st['q'] = model.Levels(os.environ.get('LL_LOOK'))
        _st['fog'], _st['edge'] = _add(sc, 0, FOG), _add(sc, 1, EDGE)
    dt = now - _st['last'] if _st['last'] else 0.0
    _st['last'] = now
    if _st['q'].tick(dt, inside):
        import bpy
        apply_level(bpy.context.scene, _st['q'].level)
        print('Last Light: look level', _st['q'].level, 'inside' if inside else 'outside', flush=True)

    if view and not inside:
        import weathered
        weathered.frame(view)
    p, cam, f = model.params(sky, inside), sc.active_camera, _st['fog']
    m = cam.projection_matrix
    inv = cam.worldOrientation.transposed()  # world to view
    sun, up = inv @ _vec(p['sun_dir']), inv.col[2]
    day = 1.0 - min(1.0, max(0.0, p['night']))
    f.setUniform4f('u_lens', 1.0 / m[0][0], 1.0 / m[1][1], cam.near, cam.far)
    f.setUniform4f('u_fog', *p['horizon'], p['density'])
    f.setUniform4f('u_sun', sun.x, sun.y, sun.z, min(p['sun_str'], 4.0) * 0.08 * day)
    f.setUniform4f('u_glow', *p['sun_color'], model.saturation(sky))
    goal, g = model.eye_gain(sky, inside), _st['gain']
    _st['gain'] = g = goal if g is None else g + (goal - g) * min(1.0, dt / model.GAIN_S)
    dark, bright = model.grade(sky, inside)
    f.setUniform4f('u_dark', *dark, g)
    f.setUniform4f('u_bright', *bright, model.CLEAR / max(p['density'], model.CLEAR))
    f.setUniform4f('u_up', up.x, up.y, up.z, 1.65)
    _st['edge'].setUniform1f('u_smooth', 1.0 if inside else 0.0)
    level = model.LEVELS[_st['q'].level]
    _air(sc, cam, sky, inside, level['air'], [g * x for x in bright])
    _mirror(sc, cam, level['mirror'] and not inside)
    _lamps(sc, cam, sky, inside)


def _air(sc, cam, sky, inside, on, grade):
    """Sun shafts and the flashlight beam (half resolution, no work when there is nothing to see)."""
    import bpy
    s, m = dict(model.DAY, **(sky or {})), cam.projection_matrix
    d = cam.worldOrientation.transposed() @ _vec(s['sun_dir'])
    lamp = bpy.data.lights.get('LL_flashlight')
    at = (0.5 - 0.5 * d.x / d.z * m[0][0], 0.5 - 0.5 * d.y / d.z * m[1][1]) if d.z < -0.05 else (9.0, 9.0)
    shaft, beam = model.air(sky, inside, at, lamp.energy if lamp else 0.0) if on else (0.0, 0.0)
    colour = model.BEAM_COLOR if beam > shaft else s['sun_color']
    _st['fog'].setUniform4f('u_beam', *at, shaft, beam)
    _st['edge'].setUniform4f('u_air', *[c * k for c, k in zip(colour, grade)], float(shaft + beam > 0))


def _mirror(sc, cam, on):
    """Lay the reflection plane on the street in front of the eye when it is wet."""
    import weathered
    if 'LL_mirror' not in sc.objects:
        return
    ob = sc.objects['LL_mirror']
    g = weathered._st['ground']
    on = bool(on and g and g.wet > 0.3 and g.snow < 0.5)
    e = cam.worldPosition
    front = -cam.worldOrientation.col[2]
    k = max((front.x ** 2 + front.y ** 2) ** 0.5, 1e-6)
    fx, fy = front.x / k, front.y / k
    key = (round(e.x), round(e.y), round(fx * 4), round(fy * 4)) if on else None
    if key == _st['mirror']:
        return
    _st['mirror'] = key
    if not on:
        ob.blenderObject.hide_viewport = True      # a plane that is only out of view still costs 10% of the frame
        return
    if ob.blenderObject.hide_viewport:
        ob.blenderObject.hide_viewport = False
    _reflect_near(e.x, e.y)
    pts = []
    for a, b in ((0.5, 0), (4, 2.5), (4, -2.5), (9, 0)):    # metres to the front and to the side
        x, y = e.x + fx * a - fy * b, e.y + fy * a + fx * b
        hit = cam.rayCast((x, y, e.z - 8), (x, y, e.z), 0)
        if hit[0]:
            pts.append(tuple(hit[1]))
    if len(pts) >= 3:
        at, n = model.plane_through(pts)
        ob.worldOrientation = _vec(n).to_track_quat('Z', 'Y').to_matrix()
        ob.worldPosition = (at[0] + fx * 6, at[1] + fy * 6, at[2] - (n[0] * fx + n[1] * fy) / n[2] * 6 + 0.06)


def refresh(sc):
    """Read the room lamps of the scene again. Call it after an inside is loaded or freed."""
    _st['lamps'] = None


def _lamps(sc, cam, sky, inside):
    """Room lamps: only those of this house are on (hundreds of lamps with shadows are slow and
    grainy), and they follow the daylight."""
    if _st['lamps'] is None:
        lamps = [o for o in sc.objects if '_light' in o.name and o.blenderObject.type == 'LIGHT']
        for o in lamps:  # the strength as built stays on the lamp, so that a second read is right
            data = o.blenderObject.data
            if 'll_power' not in data:
                data['ll_power'] = data.energy
        _st['lamps'] = [(o.name, tuple(o.worldPosition)) for o in lamps]
        _st['on'] = {o.name for o in lamps}
        _st['place'] = 0
    level, colour = model.room_light(sky)
    place = (inside, round(level, 2))
    if place == _st['place']:
        return
    _st['place'] = place
    on = model.near_lamps(_st['lamps'], cam.worldPosition) if inside else set()
    for name, _ in _st['lamps']:
        if (name not in on and name not in _st['on']) or name not in sc.objects:
            continue
        o = sc.objects[name]
        o.visible = name in on
        data = o.blenderObject.data  # a hidden lamp still shines in Eevee, so the energy goes to 0
        data.energy, data.color = data['ll_power'] * level * (name in on), colour
    _st['on'] = on


def _vec(v):
    from mathutils import Vector
    return Vector(v).normalized()
