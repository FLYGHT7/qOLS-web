#!/usr/bin/env python3
"""Regenerate qols-fixtures.json by running the real qOLS scripts without QGIS.

    python3 -B packages/geometry/test/oracle/qols_oracle.py [path/to/qOLS]

QGIS is replaced by a minimal stand-in (planar points, memory layers). Each case feeds a script the
globals the plugin's dock widget would send (qols/ui/dockwidget.py) and records the polygons it adds.
The fixtures are committed, so the TypeScript tests need neither Python nor qOLS.
"""
import contextlib
import io
import json
import math
import re
import sys
import types
from pathlib import Path
from unittest.mock import MagicMock

HERE = Path(__file__).resolve().parent
QOLS = Path(sys.argv[1] if len(sys.argv) > 1 else HERE.parents[4] / 'qOLS').resolve()
SCRIPTS = QOLS / 'qols' / 'scripts'
LAYERS = []


class QgsPoint:
    def __init__(self, x=0.0, y=None, z=None):
        if isinstance(x, QgsPoint):
            x, y, z = x._x, x._y, x._z
        self._x, self._y, self._z = float(x), float(y), z

    def x(self): return self._x
    def y(self): return self._y
    def z(self): return float('nan') if self._z is None else self._z
    def setZ(self, z): self._z = z

    def addZValue(self, z=0.0):
        if self._z is not None:  # QGIS: no-op on a point that already has Z
            return False
        self._z = z
        return True

    def project(self, distance, azimuth):
        a = math.radians(azimuth)
        return QgsPoint(self._x + distance * math.sin(a), self._y + distance * math.cos(a), self._z)

    def azimuth(self, other):
        return math.degrees(math.atan2(other.x() - self._x, other.y() - self._y))

    def __getitem__(self, i): return (self._x, self._y)[i]


class QgsLineString:
    def __init__(self, points=()): self.points = list(points)


class QgsPolygon:
    def __init__(self, line=None, rings=()): self.points = line.points if line else []


class QgsCircularString:
    """Arc through three points, segmented finely (QGIS draws it as a true arc)."""

    def setPoints(self, pts): self.pts = pts

    def segment(self, n=720):
        (ax, ay), (bx, by), (cx, cy) = [(p.x(), p.y()) for p in self.pts]
        d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
        ux = ((ax*ax + ay*ay) * (by - cy) + (bx*bx + by*by) * (cy - ay) + (cx*cx + cy*cy) * (ay - by)) / d
        uy = ((ax*ax + ay*ay) * (cx - bx) + (bx*bx + by*by) * (ax - cx) + (cx*cx + cy*cy) * (bx - ax)) / d
        r = math.hypot(ax - ux, ay - uy)
        t0, t1, t2 = [math.atan2(y - uy, x - ux) for x, y in ((ax, ay), (bx, by), (cx, cy))]
        full = (t2 - t0) % (2 * math.pi)
        if (t1 - t0) % (2 * math.pi) > full:  # the arc goes the other way round
            full -= 2 * math.pi
        return [QgsPoint(ux + r * math.cos(t0 + full * i / n), uy + r * math.sin(t0 + full * i / n)) for i in range(n + 1)]


class QgsCircle:
    def __init__(self, center, radius): self.c, self.r = center, radius

    def toPolygon(self, segments):
        return QgsPolygon(QgsLineString([self.c.project(self.r, 360 * i / segments) for i in range(segments)]))


class QgsGeometry:
    def __init__(self, source=None):
        self.source = source
        self.points = list(getattr(source, 'points', []))

    @staticmethod
    def fromWkt(wkt):
        triples = re.findall(r'(-?[\d.e+-]+) (-?[\d.e+-]+) (-?[\d.e+-]+)', wkt)
        return QgsGeometry(QgsLineString([QgsPoint(float(x), float(y), float(z)) for x, y, z in triples]))

    def convertToType(self, *_):
        return QgsGeometry(QgsLineString(self.source.segment()))

    def wkbType(self): return 'LineString'
    def isEmpty(self): return not self.points
    def isMultipart(self): return False
    def asPolyline(self): return self.points
    def asPolygon(self): return [self.points]
    def asPoint(self): return self.points[0]

    def length(self):
        return sum(math.hypot(b.x() - a.x(), b.y() - a.y()) for a, b in zip(self.points, self.points[1:]))


class QgsFeature:
    def __init__(self, *_): self.geom = None
    def setGeometry(self, g): self.geom = g
    def geometry(self): return self.geom
    def setAttributes(self, a): self.attributes = a
    def setAttribute(self, *_): pass
    def setFields(self, *_): pass


class QgsVectorLayer:
    def __init__(self, uri='', name='', provider=''):
        self.layer_name, self.features = name, []
        LAYERS.append(self)

    def name(self): return self.layer_name
    def dataProvider(self): return self
    def addFeatures(self, feats): self.features.extend(feats)
    def addFeature(self, feat): self.features.append(feat)
    def selectedFeatures(self): return self.features
    def getFeatures(self): return self.features
    def __getattr__(self, _): return MagicMock()


class QgsCoordinateTransform:
    def __init__(self, *_): pass
    def transform(self, x, y=None): return x if y is None else QgsPoint(x, y)


def module(name, **members):
    mod = types.ModuleType(name)
    mod.__dict__.update(members)
    mod.__all__ = list(members)
    mod.__getattr__ = lambda _attr: MagicMock()
    sys.modules[name] = mod
    return mod


iface = MagicMock()
iface.mapCanvas.return_value.mapSettings.return_value.destinationCrs.return_value.authid.return_value = 'EPSG:32618'
iface.mapCanvas.return_value.scale.return_value = 50000

core = {n: globals()[n] for n in ('QgsPoint', 'QgsLineString', 'QgsPolygon', 'QgsCircularString', 'QgsCircle',
                                  'QgsGeometry', 'QgsFeature', 'QgsVectorLayer', 'QgsCoordinateTransform')}
core.update({n: MagicMock() for n in ('QgsField', 'QgsProject', 'QgsCoordinateReferenceSystem', 'QgsFillSymbol',
                                      'QgsPointXY', 'QVariant', 'QColor', 'MSG_INFO', 'MSG_WARNING',
                                      'MSG_CRITICAL', 'MSG_SUCCESS')})
core.update(GEOM_TYPE_LINE='line', WKB_LINE_STRING='LineString', WKB_MULTI_LINE_STRING='MultiLineString')
module('qgis')
module('qgis.core', **core)
module('qgis.gui')
module('qgis.PyQt')
module('qgis.PyQt.QtCore')
module('qgis.PyQt.QtGui')
module('qgis.utils', iface=iface)
module('qols')
module('qols.parameters_inspector', build_parameters_json=lambda *a: '{}', add_parameters_field=lambda *a: None,
       register_parameters_action=lambda *a: None)
module('qols.geometry_merge', dissolve_geometries_preserving_z=lambda g: g)


def layer(points):
    lyr = QgsVectorLayer(name='input')
    feat = QgsFeature()
    feat.setGeometry(QgsGeometry(QgsLineString([QgsPoint(*p) for p in points])))
    lyr.features = [feat]
    return lyr


def run(script, params):
    LAYERS.clear()
    env = {'__file__': str(SCRIPTS / script), '__name__': 'qols_script', 'iface': iface, 'math': math,  # plugin provides it
           'use_runway_selected': True, 'use_threshold_selected': True, 'use_arp_selected': False, **params}
    inputs = {id(v) for v in params.values() if isinstance(v, QgsVectorLayer)}
    log = io.StringIO()
    try:
        with contextlib.redirect_stdout(log):
            exec(compile((SCRIPTS / script).read_text(encoding='utf-8'), script, 'exec'), env)
    except Exception:
        sys.stderr.write(log.getvalue()[-2000:])
        raise
    rings = []
    for lyr in LAYERS:
        if id(lyr) in inputs or lyr.layer_name == 'input':
            continue
        for feat in lyr.features:
            pts = [[round(p.x(), 4), round(p.y(), 4), None if p._z is None else round(p.z(), 4)]
                   for p in feat.geom.points]
            if len(pts) > 1 and pts[0] == pts[-1]:
                pts.pop()
            rings.append(pts)
    if not rings:
        sys.stderr.write(log.getvalue()[-2000:])
        raise RuntimeError(f'{script}: no polygon produced')
    return rings


# ── Cases: an oblique, sloping runway so orientation and elevation mistakes show ──────────────────
A, B = (600000.0, 500000.0), (603000.0, 501800.0)
Z_START, Z_END, ARPH, ARP = 2548.0, 2530.0, 2550.0, (601200.0, 500900.0)


def inputs(threshold):
    return {'runway_layer': layer([A, B]), 'threshold_layer': layer([threshold])}


def approach(s, thr, widths):
    z0, ze = (Z_START, Z_END) if s == 0 else (Z_END, Z_START)  # dock widget swaps for End to Start
    return run('approach-surface-UTM.py', {
        **inputs(thr), 'direction': s, 'start_elevation_m': z0, 'end_elevation_m': ze, 'arp_elevation_m': ARPH, **widths})


CAT_I_4 = dict(approach_width_m=280, first_section_length_m=3000, second_section_length_m=3600,
               horizontal_section_length_m=8400, first_section_slope=0.02, second_section_slope=0.025,
               divergence_ratio=0.15, threshold_offset_m=60)
NI_2 = dict(approach_width_m=80, first_section_length_m=2500, second_section_length_m=0,
            horizontal_section_length_m=0, first_section_slope=0.04, second_section_slope=0,
            divergence_ratio=0.10, threshold_offset_m=60)


def transitional(s, thr):
    z0, ze = (Z_START, Z_END) if s == 0 else (Z_END, Z_START)
    return run('TransitionalSurface_UTM.py', {
        **inputs(thr), 's': s, 'direction': s, 'widthApp': 280, 'Z0': z0, 'ZE': ze, 'ARPH': ARPH, 'Tslope': 0.143})


def takeoff(s, der):
    return run('take-off-surface_UTM.py', {
        **inputs(der), 'direction': s, 'widthDep': 180, 'maxWidthDep': 1800, 'CWYLength': 0, 'Z0': 2531.0, 'ZE': 2531.0,
        'ARPH': ARPH, 'divergencePct': 12.5, 'startDistance': 60, 'surfaceLength': 15000, 'slopePct': 2.0})


def ofz(s, thr):
    return run('OFZ_UTM.py', {
        **inputs(thr), 'direction': s, 'width': 120, 'Z0': Z_START, 'ZE': Z_END, 'ARPH': ARPH, 'IHSlope': 0.333,
        'IA_width': 120, 'IA_distance_from_thr': 60, 'IA_length': 900, 'IA_slope': 0.02,
        'BL_width': 120, 'BL_distance_from_thr': 1800, 'BL_divergence': 0.10, 'BL_slope': 0.0333})


def inner(s):
    return run('inner-horizontal-racetrack.py', {
        **inputs(A), 'direction': s, 'radius': 4000, 'height': 45, 'datum_elevation': ARPH})


def conical(s):
    return run('conical.py', {
        **inputs(A), 'direction': s, 'radius': 6000, 'height': 100, 'datum_elevation': ARPH,
        'inner_height': 45, 'inner_radius': 4000, 'slope': 5.0})


def outer():
    return run('outer-horizontal.py', {
        'arp_layer': layer([ARP]), 'radius': 15000.0, 'height': 150.0, 'arp_elevation': ARPH})


fixtures = {
    'runway': {'start': A, 'end': B, 'zStart': Z_START, 'zEnd': Z_END, 'arph': ARPH, 'arp': ARP},
    'approach_catI4_s0': approach(0, A, CAT_I_4),
    'approach_catI4_s1': approach(-1, B, CAT_I_4),
    'approach_ni2_s0': approach(0, A, NI_2),
    'transitional_s0': transitional(0, A),
    'transitional_s1': transitional(-1, B),
    'takeoff_s0': takeoff(0, A),
    'takeoff_s1': takeoff(-1, B),
    'ofz_s0': ofz(0, B),
    'ofz_s1': ofz(-1, A),
    'innerHorizontal': inner(0),
    'conical': conical(0),
    'outerHorizontal': outer(),
}
(HERE / 'qols-fixtures.json').write_text(json.dumps(fixtures, separators=(',', ':')) + '\n')
print({k: [len(r) for r in v] for k, v in fixtures.items() if k != 'runway'})
