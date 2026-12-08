import type { MindmapDocument, MindmapNode } from '../models/mindmap.ts';

export type TreeValidationCode =
  | 'EMPTY_NODES'
  | 'INVALID_NODE'
  | 'DUPLICATE_ID'
  | 'MISSING_PARENT'
  | 'SELF_PARENT'
  | 'MULTIPLE_ROOTS'
  | 'NO_ROOT'
  | 'CYCLE'
  | 'UNREACHABLE_NODE'
  | 'INVALID_LAYOUT_CONFIG'
  | 'INVALID_POSITION_COMPOSITION';

export interface TreeValidationIssue {
  code: TreeValidationCode;
  message: string;
  nodeId?: string;
}

export interface TreeValidationResult {
  valid: boolean;
  rootId: string | null;
  issues: TreeValidationIssue[];
}

const finiteVector = (v: unknown): v is { x: number; y: number; z: number } => {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.y === 'number' && Number.isFinite(p.y) && typeof p.z === 'number' && Number.isFinite(p.z);
};

const finiteTuple = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Validates a single-root tree. Cross-links are intentionally not part of the tree model. */
export function validateMindmapTree(document: Pick<MindmapDocument, 'nodes'> & Partial<Pick<MindmapDocument, 'layout'>>): TreeValidationResult {
  const issues: TreeValidationIssue[] = [];
  const nodes = document.nodes;
  if (document.layout) {
    const layout = document.layout;
    if (layout.direction !== 'top-down' || layout.algorithm !== 'tidy-tree-3d' ||
        typeof layout.preserveManualOffsets !== 'boolean' ||
        !Number.isFinite(layout.levelSpacing) || layout.levelSpacing <= 0 ||
        !Number.isFinite(layout.siblingSpacing) || layout.siblingSpacing <= 0 ||
        !Number.isFinite(layout.branchDepthSpacing) || layout.branchDepthSpacing < 0) {
      issues.push({ code: 'INVALID_LAYOUT_CONFIG', message: 'Layout configuration contains unsupported or invalid values.' });
    }
  }
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return { valid: false, rootId: null, issues: [{ code: 'EMPTY_NODES', message: 'Mindmap must contain at least one node.' }] };
  }

  const byId = new Map<string, MindmapNode>();
  for (const raw of nodes as MindmapNode[]) {
    if (!raw || typeof raw.id !== 'string' || raw.id.trim() === '' || typeof raw.label !== 'string' ||
        !(raw.parentId === null || typeof raw.parentId === 'string') || !finiteTuple(raw.position) ||
        !finiteVector(raw.layoutPosition) || !finiteVector(raw.manualOffset) ||
        typeof raw.color !== 'string' || !Number.isFinite(raw.size) || raw.size <= 0) {
      issues.push({ code: 'INVALID_NODE', message: 'Node has missing or invalid required fields.', nodeId: raw?.id });
      continue;
    }
    if (finiteTuple(raw.position) && finiteVector(raw.layoutPosition) && finiteVector(raw.manualOffset)) {
      const expected = [raw.layoutPosition.x + raw.manualOffset.x, raw.layoutPosition.y + raw.manualOffset.y, raw.layoutPosition.z + raw.manualOffset.z];
      if (expected.some((value, index) => Math.abs(value - raw.position[index]) > 1e-8)) {
        issues.push({ code: 'INVALID_POSITION_COMPOSITION', message: 'Resolved position must equal layoutPosition plus manualOffset.', nodeId: raw.id });
      }
    }
    if (byId.has(raw.id)) issues.push({ code: 'DUPLICATE_ID', message: `Duplicate node id: ${raw.id}.`, nodeId: raw.id });
    else byId.set(raw.id, raw);
  }

  const roots = nodes.filter((node) => node?.parentId === null);
  if (roots.length === 0) issues.push({ code: 'NO_ROOT', message: 'Tree must contain exactly one root node.' });
  if (roots.length > 1) issues.push({ code: 'MULTIPLE_ROOTS', message: `Expected one root, found ${roots.length}.` });

  for (const node of nodes) {
    if (!node || typeof node.id !== 'string') continue;
    if (node.parentId === node.id) issues.push({ code: 'SELF_PARENT', message: 'A node cannot be its own parent.', nodeId: node.id });
    else if (node.parentId !== null && !byId.has(node.parentId)) {
      issues.push({ code: 'MISSING_PARENT', message: `Parent ${node.parentId} does not exist.`, nodeId: node.id });
    }
  }

  // Three-color DFS detects cycles without relying on input ordering.
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (id: string): void => {
    const current = state.get(id) ?? 0;
    if (current === 1) {
      issues.push({ code: 'CYCLE', message: `Cycle detected at node ${id}.`, nodeId: id });
      return;
    }
    if (current === 2) return;
    state.set(id, 1);
    const parentId = byId.get(id)?.parentId;
    if (parentId && byId.has(parentId)) visit(parentId);
    state.set(id, 2);
  };
  for (const id of byId.keys()) visit(id);

  if (roots.length === 1 && byId.has(roots[0].id)) {
    const children = new Map<string, string[]>();
    for (const node of nodes) {
      if (node?.parentId && byId.has(node.parentId)) {
        children.set(node.parentId, [...(children.get(node.parentId) ?? []), node.id]);
      }
    }
    const reachable = new Set<string>();
    const stack = [roots[0].id];
    while (stack.length) {
      const id = stack.pop()!;
      if (reachable.has(id)) continue;
      reachable.add(id);
      stack.push(...(children.get(id) ?? []));
    }
    for (const id of byId.keys()) {
      if (!reachable.has(id)) issues.push({ code: 'UNREACHABLE_NODE', message: `Node ${id} is not reachable from root.`, nodeId: id });
    }
  }

  return { valid: issues.length === 0, rootId: roots.length === 1 ? roots[0].id : null, issues };
}
