# M2 – Hierarchical Layout Engine

## Scope

M2 adds a deterministic top-down 3D layout engine while retaining schema v2 and the existing migration contract.

## Coordinate model

- **X:** sibling and subtree distribution. Each subtree is measured recursively; sibling subtrees are assigned non-overlapping horizontal spans.
- **Y:** hierarchy depth. The root is at `y = 0`; each deeper level moves downward by the effective level spacing.
- **Z:** first-level branch lanes. Each root branch receives a stable lane; descendants remain in that lane.

The effective vertical and branch-lane spacing is increased when necessary to accommodate the largest node radius. `siblingSpacing` controls the gap between adjacent subtree spans.

## Manual offsets

The layout engine recalculates `layoutPosition`. When `preserveManualOffsets` is true, it retains each node's `manualOffset` and resolves the rendered `position` as:

`position = layoutPosition + manualOffset`

When the setting is false, offsets are reset to zero. This is an explicit configuration choice, not an implicit side effect.

## Collision detection

`detectNodeCollisions` treats each node as a sphere whose radius is `size`. It reports intersecting pairs after manual offsets have been applied. The layout engine does not silently rewrite manual offsets to hide collisions; the UI reports remaining overlaps for user correction.

## UI

The toolbar's **Auto Layout** action runs the engine on the current document. Invalid trees are rejected before any partial layout is applied.

## Verification

Run:

```sh
npm test
npm run build
```

The test suite covers top-down levels, X/Z distribution, offset preservation, explicit offset reset, size-aware spacing, collision detection, invalid-tree rejection, determinism, and the M1 migration regression tests.
