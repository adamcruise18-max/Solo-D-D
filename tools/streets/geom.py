"""Footprint and height fields of a building in the chunk files (spec: tools/streets/README.md)."""
import math

MIN_AREA = 1.0  # m2: smaller parts and holes are left out


def _ring(r):
    """Shapely ring -> [[x, z], ...] at 0.1 m, without the closing point."""
    return [[round(x, 1), round(z, 1)] for x, z in list(r.coords)[:-1]]


def _part(g):
    out = {'p': _ring(g.exterior)}
    holes = [_ring(h) for h in g.interiors if abs(_area(h)) >= MIN_AREA]
    if holes:
        out['ph'] = holes
    return out


def _area(r):
    c = list(r.coords)
    return sum(x1 * z2 - x2 * z1 for (x1, z1), (x2, z2) in zip(c, c[1:])) / 2


def footprint(g):
    """Polygon or MultiPolygon in game metres -> {p, ph?, px?}: p = outer ring of the biggest
    part, ph = its holes (courtyards), px = the other parts, each {p, ph?}."""
    parts = sorted(g.geoms if g.geom_type == 'MultiPolygon' else [g], key=lambda q: -q.area)
    out = _part(parts[0])
    rest = [_part(q) for q in parts[1:] if q.area >= MIN_AREA]
    if rest:
        out['px'] = rest
    return out


def height(h):
    """Map height in m at 0.1 m, or None when the map has none (0 stays 0)."""
    if h is None or (isinstance(h, float) and math.isnan(h)):
        return None
    return round(float(h), 1)
