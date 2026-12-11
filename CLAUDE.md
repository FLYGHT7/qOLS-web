# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A browser-based web application that recreates the **qOLS QGIS plugin**. It generates ICAO Annex 14 Obstacle Limitation Surfaces (OLS) for airport runways: 8 types of 3D polygon surfaces computed from a runway centerline and threshold points in a projected coordinate system (UTM).

The reference implementation (Python/QGIS) lives at `C:\Users\andre\Desktop\proyectos\flight\qOLS`. All geometry logic must produce identical results to that codebase.

## Stack

- **Web:** React 19 + TypeScript 6 + Vite 8, **Cesium** (3D map), proj4 (UTM ↔ WGS84), Zustand, Tailwind CSS 4, Vitest 5
- **API:** Express 5 + zod 4 + `pg`, run with **Node 26 native TypeScript** (`node src/server.ts`, no build step, no tsx)
- **Database:** PostgreSQL 17 (saved projects only; JSONB, no PostGIS)
- **Deploy:** Contabo VPS (systemd + nginx), shipped by GitHub Actions. See `deploy/README.md`.

## Monorepo structure

```
apps/web/          React SPA (Vite). src/{components,store,map,api,hooks,lib,export,types}
apps/api/          Express API. src/{routes,db,middleware,rules}, migrations/, test/
packages/geometry/ @ols/geometry: the ONLY place surface math lives (+ its Vitest tests)
deploy/            systemd unit, nginx vhost, release receiver, VPS install README
compose.yaml       local PostgreSQL for development
```

Node comes from `.nvmrc` (26). The system `nodejs` may be broken on this machine; use fnm:
`export PATH=$HOME/.local/bin:$PATH; eval "$(fnm env)"; fnm use 26`.

## Commands

```bash
npm run dev          # web (5173) + api (3001); Vite proxies /api to the API
npm run build        # production build of the web app
npm test             # geometry (Vitest) + api (node:test)
npm run lint         # eslint (web)
npm run typecheck    # tsc in every workspace
npm run db:up        # docker compose up -d db   (needs QOLS_LOCAL_DB_PASSWORD, see apps/api/.env.example)
npm run migrate      # apply apps/api/migrations/*.sql
```

## Architecture rules

### `packages/geometry` is the single source of truth
All surfaces are pure functions `(params) => SurfaceFeature[]`. **No React, no DOM, no map library.** Relative imports must include the `.ts` extension and syntax must be erasable (`erasableSyntaxOnly`), because Node runs the files directly. `calculateSurface(SurfaceRequest)` (`calculate.ts`) is the single dispatcher: the web runs it in a Web Worker (`apps/web/src/workers/geometry.worker.ts`, called through `api/calculate.ts`), and `POST /api/calculate` runs the same function for external use. Never copy geometry into an app.

`math.ts` provides `project`, `azimuthDeg`, `arcPoints`, `racetrackRing`. The math is a direct port of the qOLS Python scripts in `qOLS/qols/scripts/`; when in doubt, read the corresponding `.py` file.

### ICAO rules
Served by the API from `apps/api/src/rules/*.json` (`GET /api/rules/:name`) and read in the web via `hooks/useIcaoRules.ts`. Never hardcode ICAO values in forms.

### Web state (Zustand, `apps/web/src/store/`)
`surfaceStore` (active surface + results), `layerStore` (runway input, projected CRS, EGM96 `geoidN`), `projectStore`, `drawStore`, `basemapStore` (basemap, 2D/3D, vertical exaggeration), `buildingStore`, `geometryLayerStore`.

### Map (`apps/web/src/map/`)
Cesium viewer in `MapView.tsx` (lazy-loaded chunk). Performance rules, measured with `?perf=1` (HUD `renders/s`, `window.__qolsViewer`):
- `requestRenderMode` is on: **every programmatic scene change must call `viewer.scene.requestRender()`**, or it will not appear until the camera moves.
- OLS surfaces are GPU primitives in `surfaceLayers.ts` (one fill + one outline primitive per surface type). `diffLayers` (`layerDiff.ts`, tested) rebuilds only recalculated layers; visibility is `primitive.show`. Do not go back to one Entity per ring.
- Drawn height = `(AMSL + geoidN − ref) · exaggeration + ref`: `geoidN` is EGM96 from `GET /api/geoid` (`hooks/useGeoidSync.ts`), and exaggeration mirrors Cesium's terrain formula, which Cesium does not apply to primitives.
- Runway/threshold/pending entities live in their own `CustomDataSource`s; never scan `viewer.entities`.
- Mutable Cesium objects owned by a viewer go in a module `WeakMap<Viewer, …>`, not in React refs (React Compiler lint).

Projected coordinates are reprojected to WGS84 through `projectedToWGS84` in `projection.ts` (one cached proj4 converter per CRS). A threshold elevation more than 50 m from the terrain under it shows a warning (`terrainCheck.ts`). Cesium assets are served from `/cesium` (see `vite.config.ts`). `VITE_CESIUM_ION_TOKEN` is public by design: restrict it by URL in Cesium ion.

### API and persistence
Saved projects live in PostgreSQL behind `/api/projects`. There is **no login**: each browser creates a random token (`lib/ownerToken.ts`, sent as `X-Owner-Token`) and the API stores only its SHA-256, so every browser sees and deletes only its own projects. Max 100 projects per owner. Migrations are plain `NNN-name.sql` files applied by `npm run migrate`.

## Geometry calculation pattern

Every surface follows this sequence (mirroring all qOLS scripts):

1. Normalize runway LineString → `[start, end]` as `Pt`
2. Compute base azimuth: `azimuthDeg(start, end)`
3. Determine outward azimuth based on `direction` (0 = past centerlineEnd, -1 = past centerlineStart)
4. Project polygon vertices with `project(pt, distanceM, azimuthDeg)`

## Direction and elevations (`packages/geometry/src/runway.ts`)

The surface functions are literal ports of the qOLS scripts; `runway.ts` adapts the user's input to them. Forms must go through it.

- Stored runway: `threshold.z` = elevation of the START end (Z0), `runwayEndElevation` = END end (ZE).
- `direction` 0 = landing / departing Start → End. It is set from the threshold position when a runway is loaded or drawn.
- Approach and transitional use `landingRunway` (threshold on the landing side, Z0/ZE swapped for End → Start); OFZ uses `ofzRunway` (its script reads direction the other way round); take-off uses `takeOffRunway` (starts at the departure end).
- Conical: radius = inner radius + height / slope; outer edge = ARP + 45 + height (`conicalAboveInnerHorizontal`).
- Deliberately not copied from qOLS: the transitional script's fixed 2% / 15% approach edge and the OFZ balked-landing half width for code 1-2.

`test/parity.test.ts` compares against polygons produced by the real qOLS scripts (`test/oracle/qols_oracle.py`, no QGIS needed).

## Results and terrain comparison

- A surface type can hold several results (`lib/layers.ts`): ids `approach`, `approach#2`… `Calculate` updates the latest, **Add as new result** keeps both. Anything iterating results uses `typeOf(id)`. Saved projects keep one row per type with every result packed in it (no migration).
- `map/penetration.ts` paints red on the ground where the map terrain is more than 5 m above a surface, and reports the maximum per result. The sampling grid is `packages/geometry/src/terrainGrid.ts`; the conical is compared on its real slope (it is drawn as a flat disc, like qOLS) and needs `innerRadiusM` / `slopePct` in its params. It runs only once the geoid of the runway is known.

## Map display

`MapControls.tsx` → Display: red terrain on/off, surface heights (`geometry/src/levelLabels.ts` + `map/heightLabels.ts`) and fill opacity; state in `basemapStore`. The cursor readout (`map/cursorReadout.ts`) writes to the DOM directly, without React renders.

## CRS constraint

All geometry math runs in projected coordinates (metres). Never pass WGS84 lon/lat into geometry functions. Like qOLS (which calculates in the QGIS project CRS), the app calculates in the CRS of the input: supported CRSs are UTM WGS 84 (EPSG:326xx/327xx) and Colombian MAGNA-SIRGAS (EPSG:3114–3118, 9377), registered in `apps/web/src/map/projection.ts` with their EPSG areas of use. To add one, add its proj4 string and area there (check with `projinfo EPSG:xxxx`).

GeoJSON uploads are rejected when a point falls outside the area of use of its declared CRS (`implausibleReason`): that catches coordinates labelled with the wrong CRS. Test fixtures: `test-runway.geojson` (EPSG:32618) and `test-runway-epsg3116.geojson` are El Dorado RWY 13L/31R with approximate thresholds, so terrain checks are meaningful.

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

Geometry functions must have Vitest unit tests in `packages/geometry/test/`. Baseline test pattern: use a true N–S runway (start at origin, end at `{x:0, y:1000, z:0}`) so expected coordinates can be verified arithmetically.

## UI decisions — do not repeat past mistakes

### Layout follows the work order
`App.tsx`: top bar (new, save, projects, export, panel toggles), **Runway** panel on the left (input mode, direction, classification, code), map with basemap and view controls (`MapControls.tsx`), **Surfaces** panel on the right. Below 1100 px the panels overlay the map one at a time. Closed panels stay mounted (CSS `hidden`): unmounting them would drop typed values and `InputLayersPanel` would lose the runway.

### Surface form visibility
All eight surface rows in `SurfacePanel.tsx` **must always be visible** with their full names, even before a runway is confirmed. Do NOT add an early-return guard that hides them when `runwayInput` is null. Use `EMPTY_RUNWAY` as fallback and keep the small warning above the list. The rows are also the legend and layer list (visibility, removal): do not add a second one on the map.

Forms submit through `useSurfaceStore().calculate` and `CalculateButton`, which show the running and failed states. Never only `console.error` a failure.

`SURFACE_LABELS` names the surfaces inside the exported GeoJSON; change UI wording in `SurfacePanel.tsx` instead.

### Look: floating glass over a full-bleed map
The map fills the window; the top bar, both panels and every menu float on it with the `glass` class (client asked for an Apple "liquid glass" look). Rules: the tint stays at 0.84 so 12 px text passes 4.5:1 on a white basemap; never nest `glass` inside `glass`; anything placed on the map offsets by `--map-left` / `--map-right` (set in `App.tsx`) so panels never cover controls or the required map credits. Corners: panels `rounded-3xl`, rows and menus `rounded-2xl`, fields `rounded-xl`, buttons round; exclusive choices use `segmented`.

### UI vocabulary
Use the classes in `index.css` (`btn`, `btn-primary`, `btn-icon`, `btn-ghost`, `segmented`, `field`, `glass`, `hint`, `panel-title`); toggles set `aria-pressed`. Icons come from `lucide-react`, never emoji or glyphs. Text is 12 px or larger and secondary text is `neutral-400` or lighter. UI copy is English.

### Elevations are measured at the drawn points, never defaulted
There are no fixed defaults (client feedback A6; the old 2548 m values were one airport's and made surfaces float elsewhere). Z0, ZE and ARPH start `NaN` and are filled from the map terrain at the runway ends and the threshold (`terrainElevations` in `terrainCheck.ts`: terrain − EGM96 N; ARP = highest point), only once the geoid for that spot is known. Typed values and GeoJSON Z are never overwritten; moving a point re-measures it. The forms say when values are measured (approximate) and offer **Use terrain** when they differ. They live in `layerStore.runwayInput`, shared by all forms through `ElevationFields`; never copy them into local form state. Calculate stays disabled while one is missing.

**Testing:** check calculation and map changes at Toncontín (MHTG, ~1000 m) first, then at airports near sea level and at high altitude.

### IH and OH height are absolute AMSL, not relative
- `InnerHorizontalForm` defaults `heightM` to `45 + arph` (AMSL, correct for geometry)
- `OuterHorizontalForm` defaults `heightM` to `150 + arph` (AMSL, correct for geometry)
- The qOLS plugin shows 45/150 as raw ICAO values; our app auto-adds ARPH which is **more correct** — do not revert to raw values.

### Z0/ZE/ARPH inputs belong in surface forms, not in InputLayersPanel
The QGIS plugin exposes elevation fields (Z0, ZE, ARPH) per surface tab, not in the global Input Layers panel. Do not move them to `InputLayersPanel`.

### InputLayersPanel scope
The Runway panel has foldable sections (`Section.tsx`): **Position** and **Operation** (direction, classification, code). Position has four input tabs, all valid when switching:
- **Airport** (default, `AirportSearch.tsx`): search OurAirports data (public domain, not official, say so in the UI) served by `GET /api/airports`, then pick the landing end; `lib/airportRunway.ts` puts the threshold there, displaced if published. Rebuild the data with `apps/api/scripts/build_airports.py`.
- **Coords**: THR 1 and THR 2 in degrees-minutes-seconds (`CoordinateInput.tsx` + `lib/dms.ts`; THR 1 = start).
- Draw and GeoJSON.

`layerStore.runwaySource` names the loaded airport (top bar summary, map end labels) and is cleared when the points change.

`InputLayersPanel.tsx` contains only: runway and threshold selectors with their draw buttons (the runway is confirmed automatically), and the confirmed coordinates. No elevation inputs and no direction toggle (direction is in `RunwayPanel`).

### ICAO values that DO vary by classification and code
Width, slopes, section lengths, radii — these come from `apps/api/src/rules/icao_annex14.json` via the `rules` prop. Never hardcode them in form files. Source of truth: `qOLS/qols/surfaces/approach.py` and `qOLS/qols/surfaces/icao.py`.

**Approach surface (source: `rules/icao_annex14.json`, then `approach.py`):**
| | NI-1 | NI-2 | NI-3/4 | NP-1/2 | NP-3/4 | CAT I-1/2 | CAT I-3 | CAT I-4 | CAT II/III-3/4 |
|---|---|---|---|---|---|---|---|---|---|
| Width (m) | 60 | 80 | 150 | 140 | 280 | 140 | 280 | 280 | 280 |
| L1 (m) | 1600 | 2500 | 3000 | 2500 | 3000 | 3000 | 3000 | 3000 | 3000 |
| L2 (m) | 0 | 0 | 0 | 0 | 3600 | 12000 | 3600 | 3600 | 3600 |
| LH (m) | 0 | 0 | 0 | 0 | 8400 | **0** | 8400 | 8400 | 8400 |
| Slope1 (%) | 5 | 4 | 3.33/2.5 | 3.33 | 2 | 2.5 | 2 | 2 | 2 |
| Slope2 (%) | 0 | 0 | 0 | 0 | 2.5 | 3 | 2.5 | 2.5 | 2.5 |

Where qOLS disagrees with itself, the web follows `qOLS/qols/rules/icao_annex14.json`: it is what the plugin shows by default and overrides `approach.py` / `icao.py`.

**Inner Horizontal radius (source: `rules/icao_annex14.json`):**
| Non-instrument | Non-precision | CAT I / CAT II/III |
|---|---|---|
| 1:2000, 2:2500, 3-4:4000 | 1-2:3500, 3-4:4000 | 1-2:3500, 3-4:4000 |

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
| `ui-design` | Sidebar panels, form inputs |
| `ux-design` | Parameter form flow, error feedback, direction toggles |
| `test-automation-expert` | Vitest tests for geometry, Express route tests |
