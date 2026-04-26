# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ChronoMap — an open-source tool for digitizing the borders of every civilization in world history. Currently a browser-based editor (Phase 1). Phase 2 will add a community platform where anyone can publish and browse historical maps, like a Wikipedia for borders.

## Open Source

- MIT licensed. Author: mrcndn.
- Community map data (`.chronomap.json` shared by users) will use CC-BY-SA separately.
- Use `bun` as the package manager (not npm/yarn/pnpm).
- Keep `README.md` and `LICENSE` up to date when adding major features or changing dependencies.
- `public/data/ne_50m_land.geojson` is Natural Earth data (public domain).

## Commands

```bash
bun install          # install dependencies (use bun, not npm)
bun run dev          # dev server on http://localhost:4010
bun run build        # tsc && vite build → dist/
npx tsc --noEmit     # type-check without emitting
```

No test framework is configured.

## Tech Stack

- React 19 + TypeScript 6 + Vite 8
- Tailwind CSS v4 (inline config in `src/index.css`, no tailwind.config)
- Zustand v5 for state management
- Leaflet + leaflet-draw for map rendering and polygon editing
- TurfJS for geometric operations (coastline clipping)
- IndexedDB for large image storage, localStorage for project metadata

## Architecture

### State (`src/state/`)

Single Zustand store (`store.ts`) holds all application state: project data, UI mode, selection state, GCP alignment state. Actions are defined inline in the store. Every mutation that changes project data calls `persist(get)` which saves stripped JSON to localStorage and image blobs to IndexedDB.

`schema.ts` defines the data model: `ChronoMapProject` contains `polities`, `eras`, `territories`, `landmarks`, and `referenceImages`. Territories use GeoJSON `Polygon | MultiPolygon` geometry. Time ranges use half-open intervals: `[yearStart, yearEnd)` — start inclusive, end exclusive.

### Map layer (`src/map/`)

Imperative Leaflet code, not React components. Module-level state (map instance, layers, overlays) managed outside React.

- `renderer.ts` — renders territories and landmarks as Leaflet GeoJSON layers
- `territory.ts` — custom polygon drawing with undo/redo, vertex editing, optional coastline clipping
- `alignment.ts` — manages reference image overlays (perspective and warped). Exports `activate/deactivate` for edit mode, `hideAllOverlays/showVisibleOverlays` for GCP mode, per-overlay control via `showOverlayById/hideOverlayById/setOverlayOpacityById`
- `perspective.ts` / `warp.ts` — custom Leaflet layers: `PerspectiveImageOverlay` (4-corner CSS transform) and `WarpedImageOverlay` (thin-plate spline via canvas)
- `gcp.ts` — affine/perspective transform math for ground control points
- `coastline.ts` — lazy-loads Natural Earth 50m land polygons from `/public/data/`, clips territories to coastlines via `turf.intersect`

### Components (`src/components/`)

- `App.tsx` — root layout: Toolbar, Sidebar + MapView (flex row), TimeSlider, overlays
- `MapView.tsx` — creates single Leaflet map instance, manages DOM reparenting for GCP split view. Uses Zustand subscriptions (not effects) for synchronous state transitions like restoring the map from GCP mode
- `Sidebar.tsx` — tab-based panel (polities, eras, territories, landmarks, images) in edit mode; legend in view mode
- `AlignSplitView.tsx` — full-screen overlay for GCP point matching (split: image viewer + map)
- `TerritoryPanel.tsx` — territory CRUD with reference image overlay selection and coastline clipping

### Storage (`src/utils/`)

- `io.ts` — localStorage for project JSON (images stripped to empty string), IndexedDB for image blobs, File System Access API for native save/open with fallback
- `imageStore.ts` — IndexedDB wrapper (database: "chronomap", store: "images")
- Image hydration: on load, project is read from localStorage with empty `src` fields, then `hydrateImageSources` fills them from IndexedDB asynchronously

## Key Patterns

**DOM reparenting**: The Leaflet map div is physically moved between the main layout and `gcp-map-container` (inside AlignSplitView) when entering/exiting GCP mode. Restoration uses a synchronous Zustand subscription (fires during `set()`, before React commit) plus an effect cleanup as backup.

**Overlay lifecycle**: `alignment.ts` maintains a module-level `overlays` array. A Zustand subscription watches `referenceImages` changes and either syncs overlay properties (same structure) or rebuilds all overlays (structural change like adding GCPs). A `gcpHidden` flag suppresses overlays during GCP mode and territory editing.

**skipRebuild pattern**: When updating store state that would trigger overlay rebuild (e.g., dragging a corner), `skipRebuild = true` is set before `set()` and cleared after, so the subscription ignores the intermediate state.

## Commit Workflow

This project uses a staged commit-message file. As you work, maintain a file called `COMMIT_MSG.md` at the repo root that summarizes the changes made since the last commit — written as a conventional commit message (type + short description, then bullet points for details). When it's time to commit, use the contents of `COMMIT_MSG.md` as the commit message and delete the file in the same commit. This keeps the commit history clean and descriptive without relying on last-minute summaries.

The file should follow [Conventional Commits](https://www.conventionalcommits.org/) style:

```
feat: add territory morph animations

- Morph between consecutive territories of the same polity using flubber
- Blob in/out effect for territories without predecessors/successors
- Cancel animations on zoom to avoid stale screen-space paths
```

`COMMIT_MSG.md` is gitignored — it should never appear in the repository history.

## Language

The user communicates in Turkish. UI strings are in English (see `src/i18n/en.ts`).
