# Mindmap 3D Studio

A browser-based hierarchical mindmap editor with free XYZ placement, built with React, TypeScript, Vite and Three.js.

## Features
- Interactive 3D scene with orbit, pan and zoom
- Hierarchical topic tree
- Add root, child and sibling nodes; delete a whole branch
- Select nodes and edit labels, colors, sizes and XYZ coordinates
- Transform gizmos: translate, rotate and scale
- Toggle labels
- Import/export JSON
- Responsive desktop/mobile layout

## Run
Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build
```bash
npm run build
npm run preview
```

## JSON format
```json
{
  "name": "My map",
  "nodes": [
    {"id":"root","label":"Main topic","parentId":null,"position":[0,0,0],"color":"#8b9cff","size":1.15},
    {"id":"child","label":"Subtopic","parentId":"root","position":[-4,2,1],"color":"#ffb86b","size":0.7}
  ]
}
```

The hierarchical layout is the initial placement strategy. After creation, each node can be moved freely in XYZ; links remain attached to their parent/child endpoints when the scene refreshes.

## Run with Docker (development)

Requirements: Docker Desktop with Docker Compose v2.

```bash
docker compose up --build
```

Open http://localhost:5173. Source files are bind-mounted; edits trigger Vite HMR.

Stop:

```bash
docker compose down
```

## Run with Docker (production)

```bash
docker compose -f compose.prod.yaml up --build -d
```

Open http://localhost:8080.

Stop:

```bash
docker compose -f compose.prod.yaml down
```

Use `compose.yaml` for development and `compose.prod.yaml` for the optimized Nginx production build.


## M1 — Foundation & Data Migration

The application now writes Mindmap Document schema v2. The v2 node contract keeps three separate values:

- `layoutPosition`: the position assigned by a future layout engine.
- `manualOffset`: the user's displacement from that layout position.
- `position`: the resolved XYZ position rendered by Three.js (`layoutPosition + manualOffset`).

Legacy v1 JSON files are migrated on import. Migration copies each existing `position` into `layoutPosition` and initializes `manualOffset` to zero, preserving the exact visible XYZ coordinates. The import pipeline validates the tree before accepting it.

Tree validation checks required node fields, unique IDs, one root, valid parent references, self-parenting, cycles, reachability, layout configuration, and resolved-position consistency.

Run M1 tests with Node.js 22:

```bash
npm test
```

The hierarchical layout algorithm, collision avoidance, Auto Layout UI, and reparent interaction are intentionally deferred to M2/M3.

## M2 – Hierarchical Layout Engine

Use **Auto Layout** in the toolbar to arrange the mindmap as a top-down 3D tree. X distributes sibling subtrees, Y represents depth, and Z separates first-level branches. Manual offsets are preserved by default. The layout engine detects sphere intersections and reports overlaps caused by retained manual offsets.

Run the layout and migration tests with:

```sh
npm test
```

See [`docs/M2-hierarchical-layout-engine.md`](docs/M2-hierarchical-layout-engine.md) for coordinate rules and acceptance details.
