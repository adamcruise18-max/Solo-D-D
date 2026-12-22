"""Render look for UPBGE (design/render-look.md): contrast, contact shadows, fog, clean edges.
make_blend.py calls build(scene) once; main.py calls frame(scene, view, inside, sky) each tick.
The World and the Sun belong to game/sky.py: this module only reads its state."""
import os, time
import look_model as model

_st = {'q': None, 'last': None, 'fog': None, 'edge': None,
       'lamps': None, 'on': set(), 'place': 0, 'gain': None}
OFF = os.environ.get('LL_LOOK') == 'off'

FOG = """
uniform vec4 u_lens;    // half width and half height of the view at 1 m, near, far
uniform vec4 u_fog;     // colour, density per metre
uniform vec4 u_sun;     // direction to the sun in view space, glow strength
uniform vec4 u_glow;    // sun colour, saturation
uniform float u_gain;   // brightness: the eye opens in the dark
uniform vec4 u_up;      // world up in view space, camera height over the fog floor
// the part of an object's own colour that is left at depth z on this ray (1 m of ray depth = ray)
float clear_at(float z, vec3 ray, out float len)
{
  float n = u_lens.z, f = u_lens.w;
  vec3 p = ray * (2.0 * n * f / (f + n - (2.0 * z - 1.0) * (f - n)));
  len = length(p);
  // more fog near the ground: mean of exp(-h / 25 m) along the ray
  float h0 = max(u_up.w, 0.0) / 25.0, dh = dot(p, u_up.xyz) / 25.0;
  float low = exp(-h0) * (abs(dh) < 0.001 ? 1.0 : (1.0 - exp(-dh)) / dh);
  return exp(-u_fog.w * len * clamp(low, 0.0, 2.0));
}
void main(void)
{
  vec2 uv = bgl_TexCoord.xy;
  vec3 c = texture(bgl_RenderedTexture, uv).rgb;
  float z = texture(bgl_DepthTexture, uv).x;
  if (z >= 1.0) {
    // a sky pixel on an edge holds some colour of the object next to it: fog it like the object
    vec2 px = 1.0 / vec2(textureSize(bgl_DepthTexture, 0));
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.0944 + float(i / 3) * 0.5236;  // 4 rings of 3
      z = min(z, texture(bgl_DepthTexture, uv + vec2(cos(a), sin(a)) * px * (1.0 + float(i / 3) * 0.6)).x);
    }
  }
  if (z < 1.0 && u_fog.w > 0.0) {
    vec3 ray = vec3((uv * 2.0 - 1.0) * u_lens.xy, -1.0);
    float len, other;
    float t = clear_at(z, ray, len);
    if (t < 0.8) {
      // The depth is one sample but the colour is a mean. In a small hole between leaves the depth is
      // far and the colour is leaf: use no more fog than the mean of the pixels round it.
      vec2 px = 1.0 / vec2(textureSize(bgl_DepthTexture, 0));
      float sum = 0.0, count = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        float q = texture(bgl_DepthTexture, uv + vec2(x, y) * px).x;
        if (q < 1.0) { sum += clear_at(q, ray, other); count += 1.0; }
      }
      if (count > 0.5) t = max(t, sum / count);
    }
    vec3 dir = normalize(ray);
    float s = pow(max(dot(dir, u_sun.xyz), 0.0), 8.0) * u_sun.w;
    c = mix(u_fog.rgb + u_glow.rgb * s, c, t);
  }
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  fragColor = vec4(max(mix(vec3(l), c, u_glow.w), 0.0) * u_gain, 1.0);
}
"""

# FXAA (short form) on a compressed brightness, then a small sharpen where there is no edge.
EDGE = """
uniform float u_smooth;  // 1 inside buildings: smooth the light grain on plain walls
float lum(vec3 c) { float l = dot(max(c, 0.0), vec3(0.299, 0.587, 0.114)); return sqrt(l / (1.0 + l)); }
vec3 at(vec2 uv) { return texture(bgl_RenderedTexture, uv).rgb; }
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
  fragColor = vec4(o, 1.0);
}
"""


def build(scene):
    """Settings that are saved in the .blend. `scene` is the bpy scene."""
    if OFF:
        return
    import weathered
    print('render look: weather on %d materials' % weathered.build(scene))
    v = scene.view_settings
    v.view_transform = 'AgX'
    v.look = 'AgX - Medium High Contrast'
    apply_level(scene, model.DEFAULT)


def apply_level(scene, level):
    """Set the Eevee options of a quality level on the bpy scene."""
    p, e = model.LEVELS[level], scene.eevee
    e.use_raytracing = p['gi']
    e.use_fast_gi = p['gi']
    e.fast_gi_method = 'GLOBAL_ILLUMINATION'
    e.fast_gi_resolution = p['gi_size']
    e.fast_gi_ray_count = p['gi_rays']
    e.fast_gi_step_count = p['gi_steps']
    e.fast_gi_distance = 6.0
    e.ray_tracing_options.trace_max_roughness = 0.2  # rough parts use the fast GI only
    e.shadow_ray_count = p['shadow_rays']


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
        import bpy
        _st['q'] = model.Quality(os.environ.get('LL_LOOK'))
        apply_level(bpy.context.scene, _st['q'].level)
        _st['fog'], _st['edge'] = _add(sc, 0, FOG), _add(sc, 1, EDGE)
    elif _st['q'].tick(now - _st['last']):
        import bpy
        apply_level(bpy.context.scene, _st['q'].level)
        print('Last Light: look level', _st['q'].level, flush=True)
    dt = now - _st['last'] if _st['last'] else 0.0
    _st['last'] = now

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
    f.setUniform1f('u_gain', g)
    f.setUniform4f('u_up', up.x, up.y, up.z, 1.65)
    _st['edge'].setUniform1f('u_smooth', 1.0 if inside else 0.0)
    _lamps(sc, cam, sky, inside)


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
