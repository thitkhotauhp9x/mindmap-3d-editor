import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateMindmapDocument, MindmapMigrationError } from '../src/services/migration.ts';

const legacy = {
  name: 'Legacy map',
  nodes: [
    { id: 'root', label: 'Root', parentId: null, position: [1, 2, 3], color: '#ffffff', size: 1 },
    { id: 'child', label: 'Child', parentId: 'root', position: [-4, 5, 6.5], color: '#abcdef', size: 0.7 },
  ],
};

test('migrates v1 and preserves every rendered XYZ position exactly', () => {
  const migrated = migrateMindmapDocument(legacy);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.name, 'Legacy map');
  assert.deepEqual(migrated.nodes.map((n) => n.position), [[1, 2, 3], [-4, 5, 6.5]]);
  assert.deepEqual(migrated.nodes.map((n) => n.layoutPosition), [
    { x: 1, y: 2, z: 3 },
    { x: -4, y: 5, z: 6.5 },
  ]);
  assert.deepEqual(migrated.nodes.map((n) => n.manualOffset), [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ]);
});

test('accepts valid v2 documents without changing positions', () => {
  const v2 = migrateMindmapDocument(legacy);
  const imported = migrateMindmapDocument(v2);
  assert.deepEqual(imported, v2);
});

test('rejects duplicate IDs', () => {
  const input = structuredClone(legacy);
  input.nodes[1].id = 'root';
  assert.throws(() => migrateMindmapDocument(input), /DUPLICATE_ID/);
});

test('rejects missing parent references', () => {
  const input = structuredClone(legacy);
  input.nodes[1].parentId = 'missing';
  assert.throws(() => migrateMindmapDocument(input), /MISSING_PARENT/);
});

test('rejects self-parent references', () => {
  const input = structuredClone(legacy);
  input.nodes[1].parentId = 'child';
  assert.throws(() => migrateMindmapDocument(input), /SELF_PARENT|CYCLE/);
});

test('rejects multiple roots', () => {
  const input = structuredClone(legacy);
  input.nodes[1].parentId = null;
  assert.throws(() => migrateMindmapDocument(input), /MULTIPLE_ROOTS/);
});

test('rejects cycles and disconnected cyclic components', () => {
  const input = {
    name: 'Cycle',
    nodes: [
      { id: 'root', label: 'Root', parentId: null, position: [0, 0, 0], color: '#fff', size: 1 },
      { id: 'a', label: 'A', parentId: 'b', position: [1, 0, 0], color: '#fff', size: 1 },
      { id: 'b', label: 'B', parentId: 'a', position: [2, 0, 0], color: '#fff', size: 1 },
    ],
  };
  assert.throws(() => migrateMindmapDocument(input), /CYCLE/);
});

test('rejects invalid positions and unsupported schema versions', () => {
  const badPosition = structuredClone(legacy);
  badPosition.nodes[0].position = [0, Number.NaN, 0];
  assert.throws(() => migrateMindmapDocument(badPosition), MindmapMigrationError);
  assert.throws(() => migrateMindmapDocument({ ...legacy, schemaVersion: 99 }), /Unsupported schema version/);
});

test('rejects an empty mindmap', () => {
  assert.throws(() => migrateMindmapDocument({ name: 'Empty', nodes: [] }), /EMPTY_NODES/);
});

test('rejects inconsistent resolved position versus layout position and manual offset', () => {
  const v2 = migrateMindmapDocument(legacy);
  v2.nodes[1].manualOffset.x = 3;
  assert.throws(() => migrateMindmapDocument(v2), /INVALID_POSITION_COMPOSITION/);
});

test('rejects invalid v2 layout configuration', () => {
  const v2 = migrateMindmapDocument(legacy);
  v2.layout.levelSpacing = -1;
  assert.throws(() => migrateMindmapDocument(v2), /INVALID_LAYOUT_CONFIG/);
});
