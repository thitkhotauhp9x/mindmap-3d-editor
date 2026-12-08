import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LAYOUT_CONFIG, type MindmapNode } from '../src/models/mindmap.ts';
import { detectNodeCollisions, layoutMindmapNodes } from '../src/services/hierarchicalLayout.ts';

function node(id: string, parentId: string | null, size = 0.8, manualOffset = { x: 0, y: 0, z: 0 }): MindmapNode {
  return {
    id, label: id, parentId,
    position: [manualOffset.x, manualOffset.y, manualOffset.z],
    layoutPosition: { x: 0, y: 0, z: 0 }, manualOffset,
    color: '#ffffff', size,
  };
}

const sample = (): MindmapNode[] => [
  node('root', null, 1),
  node('a', 'root'), node('b', 'root'),
  node('a1', 'a'), node('a2', 'a'), node('a11', 'a1'),
  node('b1', 'b'), node('b2', 'b'),
];

test('places root at origin and descendants progressively lower on Y', () => {
  const result = layoutMindmapNodes(sample(), { ...DEFAULT_LAYOUT_CONFIG });
  const byId = new Map(result.nodes.map((item) => [item.id, item]));
  assert.deepEqual(byId.get('root')?.layoutPosition, { x: 0, y: 0, z: 0 });
  assert.equal(byId.get('a')?.layoutPosition.y, -8);
  assert.equal(byId.get('a1')?.layoutPosition.y, -16);
  assert.equal(byId.get('a11')?.layoutPosition.y, -24);
  assert.equal(result.collisions.length, 0, 'default layout should not produce bounding-sphere intersections');
});

test('distributes sibling nodes across X and first-level branches across Z', () => {
  const result = layoutMindmapNodes(sample(), { ...DEFAULT_LAYOUT_CONFIG });
  const byId = new Map(result.nodes.map((item) => [item.id, item]));
  assert.notEqual(byId.get('a')?.layoutPosition.x, byId.get('b')?.layoutPosition.x);
  assert.notEqual(byId.get('a')?.layoutPosition.z, byId.get('b')?.layoutPosition.z);
  assert.equal(byId.get('a')?.layoutPosition.z, byId.get('a1')?.layoutPosition.z);
});

test('preserves manual offsets and recomputes resolved positions', () => {
  const nodes = sample();
  nodes[1].manualOffset = { x: 2.5, y: 1, z: -3 };
  nodes[1].position = [2.5, 1, -3];
  const result = layoutMindmapNodes(nodes, { ...DEFAULT_LAYOUT_CONFIG, preserveManualOffsets: true });
  const moved = result.nodes.find((item) => item.id === 'a')!;
  assert.deepEqual(moved.manualOffset, { x: 2.5, y: 1, z: -3 });
  assert.deepEqual(moved.position, [moved.layoutPosition.x + 2.5, moved.layoutPosition.y + 1, moved.layoutPosition.z - 3]);
});

test('clears manual offsets only when configuration explicitly disables preservation', () => {
  const nodes = sample();
  nodes[1].manualOffset = { x: 2, y: 1, z: 4 };
  nodes[1].position = [2, 1, 4];
  const result = layoutMindmapNodes(nodes, { ...DEFAULT_LAYOUT_CONFIG, preserveManualOffsets: false });
  const moved = result.nodes.find((item) => item.id === 'a')!;
  assert.deepEqual(moved.manualOffset, { x: 0, y: 0, z: 0 });
  assert.deepEqual(moved.position, [moved.layoutPosition.x, moved.layoutPosition.y, moved.layoutPosition.z]);
});

test('uses larger effective spacing when node radii exceed configured spacing', () => {
  const nodes = [node('root', null, 2), node('child', 'root', 2)];
  const result = layoutMindmapNodes(nodes, { ...DEFAULT_LAYOUT_CONFIG, levelSpacing: 1 });
  assert.ok(Math.abs(result.nodes[0].position[1] - result.nodes[1].position[1]) >= 4.5);
  assert.equal(result.collisions.length, 0);
});

test('detects overlapping nodes after manual movement', () => {
  const nodes = [node('root', null), node('child', 'root')];
  nodes[1].position = [0, 0, 0];
  nodes[1].layoutPosition = { x: 0, y: 0, z: 0 };
  const collisions = detectNodeCollisions(nodes);
  assert.equal(collisions.length, 1);
  assert.deepEqual([collisions[0].nodeA, collisions[0].nodeB], ['root', 'child']);
});

test('rejects invalid tree input rather than generating a partial layout', () => {
  const nodes = sample();
  nodes[1].parentId = 'missing';
  assert.throws(() => layoutMindmapNodes(nodes, { ...DEFAULT_LAYOUT_CONFIG }), /MISSING_PARENT/);
});

test('layout is deterministic for identical node order and configuration', () => {
  const nodes = sample();
  const first = layoutMindmapNodes(nodes, { ...DEFAULT_LAYOUT_CONFIG });
  const second = layoutMindmapNodes(nodes, { ...DEFAULT_LAYOUT_CONFIG });
  assert.deepEqual(first.nodes, second.nodes);
});
