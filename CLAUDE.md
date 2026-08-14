# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A browser-based web application that recreates the **qOLS QGIS plugin** using open-source WebGIS libraries. It generates ICAO Annex 14 Obstacle Limitation Surfaces (OLS) for airport runways — 8 types of 3D polygon surfaces computed from a runway centerline and threshold points in a projected coordinate system (UTM).

The reference implementation (Python/QGIS) lives at `C:\Users\andre\Desktop\proyectos\flight\qOLS`. All geometry logic must produce identical results to that codebase.

## Stack

- **Frontend:** React 18 + TypeScript + Vite
- **Backend:** Express + TypeScript
- **Map:** MapLibre GL JS (`maplibre-gl`) — open source, Apache 2.0, no API key required
- **Projection:** proj4 (`proj4`) — UTM ↔ WGS84 conversion for MapLibre GeoJSON input
- **State:** Zustand
- **Styling:** Tailwind CSS + Calcite Design System
- **Testing:** Vitest

## Monorepo structure

```
frontend/   ← Vite + React SPA
backend/    ← Express API
```

No `shared/` package — API types live in `frontend/src/types/api.ts`.

## Commands

```bash
# Frontend
cd frontend && npm run dev        # Vite dev server (port 5173)
cd frontend && npm run build      # production build
cd frontend && npm test           # Vitest (geometry unit tests)
cd frontend && npm run test:watch # watch mode

# Backend
cd backend && npm run dev         # tsx watch (port 3001)
cd backend && npm run build       # tsc output to dist/

# From root
npm run dev    # starts both with concurrently
npm test       # runs frontend Vitest suite
```

## Architecture rules

### `frontend/src/geometry/` — the geometry engine

This is the core of the project. **Zero imports from `@arcgis/core` or React are allowed here.**

All surfaces are pure functions:
```typescript
(params: XParams): SurfaceFeature[]
```
Returns `SurfaceFeature[]` — each with a `geometry: Ring3D[]` and a `label`. The ArcGIS layer code consumes these and converts them to `Graphic` objects.

The math is a direct TypeScript port from the qOLS Python scripts in `qOLS/qols/scripts/`. When in doubt about correct behavior, read the corresponding `.py` file.

`geometry/math.ts` provides `project`, `azimuthDeg`, `arcPoints`, `racetrackRing` — these replace `QgsPoint.project()` and `QgsCircularString` from the Python version.

### `frontend/src/rules/` — ICAO rule system

`manager.ts` fetches the active rule set from the backend API and merges any user overrides on top — same logic as qOLS `_get_merged_defaults`. Never hardcode ICAO values in surface files; always read from here.

### `frontend/src/store/` — Zustand

- `surfaceStore`: active surface type, per-surface params, last calculation result
- `layerStore`: parsed runway/threshold `Point3D[]` from GeoJSON upload, current projected CRS

### `frontend/src/map/` — MapLibre wiring

One GeoJSON source + fill layer per surface type, added on `map.on('load')`. Each calculation updates the source via `source.setData()`. Coordinates are reprojected from UTM to WGS84 via `projection.ts` before being fed to MapLibre. Basemap: CARTO Dark Matter (free, no key).

### `backend/` — Express API

Thin layer. Serves rule set JSON files from `backend/src/rules/`. Future: persist calculation sessions.
Rule JSON files live in `backend/src/rules/` — the backend owns the data.

## Geometry calculation pattern

Every surface follows this sequence (mirroring all qOLS scripts):

1. Normalize runway LineString → `[start, end]` as `Pt`
2. Compute base azimuth: `azimuthDeg(start, end)`
3. Determine outward azimuth based on `direction` (0 = past centerlineEnd, -1 = past centerlineStart)
4. Project polygon vertices with `project(pt, distanceM, azimuthDeg)`

## CRS constraint

All geometry math runs in projected coordinates (metres). Never pass WGS84 lon/lat into geometry functions. GeoJSON uploads must be transformed to the map's current `SpatialReference` before being stored in `layerStore`.

## ICAO surfaces reference

| Surface | qOLS script | Key constraint |
|---|---|---|
| Approach | `approach-surface-UTM.py` | Up to 3 sections (L1, L2, LH); L2 and LH are optional |
| Conical | `conical.py` | Racetrack via `racetrackRing`; flat at outer-edge height |
| Inner Horizontal | `inner-horizontal-racetrack.py` | Stadium shape; height always 45 m above ARP |
| OFZ | `OFZ_UTM.py` | Only for Precision Approach CAT I and CAT II/III; 5 features |
| Outer Horizontal | `outer-horizontal.py` | Circle centred on ARP; default radius 15 000 m |
| Take-Off | `take-off-surface_UTM.py` | CWY (clearway) extends the start; expands then constant width |
| Transitional | `TransitionalSurface_UTM.py` | Two lateral polygons (left + right) |
| Inner H + Conical | combined | Runs Inner Horizontal then Conical; shared classification/code |

## Testing

Geometry functions must have Vitest unit tests in `frontend/src/geometry/__tests__/`. Baseline test pattern: use a true N–S runway (start at origin, end at `{x:0, y:1000, z:0}`) so expected coordinates can be verified arithmetically.

## UI decisions — do not repeat past mistakes

### Surface form visibility
The surface tabs (APP, CON, IH, IH+C, OFZ, OH, T/O, TRN) in `SurfacePanel.tsx` **must always be visible**, even before a runway is confirmed. Do NOT add an early-return guard that hides all tabs when `runwayInput` is null. Use `EMPTY_RUNWAY` as fallback and show a small warning banner inside the form area instead.

### Elevation defaults — fixed values, not ICAO-dependent
Default elevation values come from the qOLS plugin `_WIDGET_DEFAULTS` (`qols/ui/dockwidget.py`) and are **the same for all classifications and codes**:

| Field | Default |
|---|---|
| Z0 / Start Elevation | **2548.0 m** |
| ZE / End Elevation | **2546.5 m** |
| ARPH | **2548.0 m** |

These are stored in `EMPTY_RUNWAY` in `SurfacePanel.tsx` and preserved in `confirmRunway()` in `InputLayersPanel.tsx` via `prev?.threshold.z ?? 2548.0` pattern. Do NOT reset them to 0.

### IH and OH height are absolute AMSL, not relative
- `InnerHorizontalForm` initializes `heightM = 45 + arph` (AMSL, correct for geometry)
- `OuterHorizontalForm` initializes `heightM = 150 + arph` (AMSL, correct for geometry)
- The qOLS plugin shows 45/150 as raw ICAO values; our app auto-adds ARPH which is **more correct** — do not revert to raw values.

### Z0/ZE/ARPH inputs belong in surface forms, not in InputLayersPanel
The QGIS plugin exposes elevation fields (Z0, ZE, ARPH) per-surface tab, not in the global Input Layers panel. Do not move them to `InputLayersPanel`. The forms read these from `runway.threshold.z`, `runway.runwayEndElevation`, `runway.arpElevation` which come from `EMPTY_RUNWAY` defaults.

### InputLayersPanel scope
`InputLayersPanel.tsx` contains only: runway layer selector, threshold layer selector, draw buttons, and Confirm Runway button. No elevation inputs, no direction toggle (direction is in `RunwayPanel`), no feature list (that's `LayerList`).

### ICAO values that DO vary by classification and code
Width, slopes, section lengths, radii — these come from `backend/src/rules/icao_annex14.json` via the `rules` prop. Never hardcode them in form files. Source of truth: `qOLS/qols/surfaces/approach.py` and `qOLS/qols/surfaces/icao.py`.

**Approach surface (source: `approach.py`):**
| | NI-1 | NI-2 | NI-3/4 | NP-1/2 | NP-3/4 | CAT I-1/2 | CAT I-3 | CAT I-4 | CAT II/III-3/4 |
|---|---|---|---|---|---|---|---|---|---|
| Width (m) | 60 | 80 | 150 | 140 | 280 | 140 | 280 | 280 | 280 |
| L1 (m) | 1600 | 2500 | 3000 | 2500 | 3000 | 3000 | 3000 | 3000 | 3000 |
| L2 (m) | 0 | 0 | 0 | 0 | 3600 | **0** | 3600 | 3600 | 3600 |
| LH (m) | 0 | 0 | 0 | 0 | 8400 | **0** | 8400 | 8400 | 8400 |
| Slope1 (%) | 5 | 4 | 3.33/2.5 | 3.33 | 2 | 2.5 | 2 | 2 | 2 |
| Slope2 (%) | 0 | 0 | 0 | 0 | 2.5 | **0** | 2.5 | **2.0** | 2.5 |

Note: CAT I Code 1&2 has NO second section (L2=0, slope2=0) — previous JSON incorrectly had L2=12000, slope2=3.

**Inner Horizontal radius (source: `icao.py`):**
| Non-instrument | Non-precision | CAT I / CAT II/III |
|---|---|---|
| 1:2000, 2:2500, 3-4:4000 | **1-2:3000**, 3-4:4000 | 1-2:3500, 3-4:4000 |

Note: Non-precision Code 1&2 = 3000 m (NOT 3500 — previous JSON was wrong).

**Conical height (source: `icao.py`):**
| Non-instrument | Non-precision | CAT I / CAT II/III |
|---|---|---|
| 1:35, 2:55, 3:75, 4:100 | 1-2:60, 3:75, 4:100 | 1-2:60, 3-4:100 |

**Take-Off (source: `icao.py` `_TAKEOFF_TABLE`):**
| Code | Width Dep | Max Width | Divergence | Slope | Length | Start Dist |
|---|---|---|---|---|---|---|
| 1 | 60 | 380 | 10% | 5% | 1600 | **30** |
| 2 | **80** | **580** | 10% | **4%** | 2500 | 60 |
| 3 | 180 | 1800 | 12.5% | 2% | 15000 | 60 |
| 4 | 180 | 1800 | 12.5% | 2% | 15000 | 60 |

Note: Code 2 has different width/maxWidth/slope than Code 1. Code 1 startDistance=30 (not 60).

## Active agent skills

Skills in `.agents/skills/` are automatically applied during development:

| Skill | Applied to |
|---|---|
| `react-vite-expert` | Component structure, Vite config, bundle optimization |
| `react-state-management` | Zustand store design, selector patterns |
| `ui-design` | Sidebar panels, form inputs, Calcite component use |
| `ux-design` | Parameter form flow, error feedback, direction toggles |
| `test-automation-expert` | Vitest tests for geometry, Express route tests |
