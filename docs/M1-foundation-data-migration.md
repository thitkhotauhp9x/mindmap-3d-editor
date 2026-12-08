# M1 — Foundation & Data Migration

## Scope

M1 establishes schema v2, single-root tree validation, and backward-compatible import of the original prototype's v1 JSON. It does not implement the hierarchical layout algorithm or collision handling.

## Schema v2 contract

A document contains `schemaVersion: 2`, a `name`, a `layout` configuration, and `nodes`.

Each node retains `id`, `label`, `parentId`, `position`, `color`, `size`, and optional `collapsed`. It adds:

- `layoutPosition`: algorithm-owned base coordinate.
- `manualOffset`: user-owned displacement from the base coordinate.

Invariant:

`position = layoutPosition + manualOffset`

The renderer continues to consume `position`, so the existing Three.js scene does not need to understand the new layout model in M1.

## Migration policy

For each v1 node:

- Copy the legacy `position` tuple without rounding or recalculation.
- Set `layoutPosition` to the exact same XYZ values.
- Set `manualOffset` to `{ x: 0, y: 0, z: 0 }`.
- Preserve identity, label, parent relationship, color, size, and collapsed state.

This makes the first migration visually lossless. M2 can later compute a new base layout and derive offsets if preserving the old arrangement is desired.

## Validation rules

- At least one node.
- Non-empty unique IDs.
- Exactly one root.
- Every non-root parent exists.
- No self-parent references or cycles.
- Every node is reachable from the root.
- Finite XYZ values and positive node size.
- Valid layout spacing and supported layout identifiers.
- Resolved position equals base position plus manual offset.

## Verification

Run `npm test` with Node.js 22. Run `npm run build` after dependencies are installed. The test suite covers legacy migration, v2 round-trip acceptance, malformed tree structures, unsupported versions, and coordinate invariants.
