import type { HierarchicalLayoutConfig, MindmapNode, Vector3Data } from '../models/mindmap.ts';
import { resolveNodePosition } from '../models/mindmap.ts';
import { validateMindmapTree } from './treeValidation.ts';

export interface NodeCollision {
  nodeA: string;
  nodeB: string;
  distance: number;
  requiredDistance: number;
}

export interface LayoutResult {
  nodes: MindmapNode[];
  collisions: NodeCollision[];
}

const zeroOffset = (): Vector3Data => ({ x: 0, y: 0, z: 0 });

/** Detects sphere intersections using each node's size as its bounding radius. */
export function detectNodeCollisions(nodes: MindmapNode[]): NodeCollision[] {
  const collisions: NodeCollision[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i];
    const pa = resolveNodePosition(a);
    for (let j = i + 1; j < nodes.length; j += 1) {
      const b = nodes[j];
      const pb = resolveNodePosition(b);
      const dx = pa[0] - pb[0];
      const dy = pa[1] - pb[1];
      const dz = pa[2] - pb[2];
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const requiredDistance = a.size + b.size;
      if (distance + 1e-8 < requiredDistance) {
        collisions.push({ nodeA: a.id, nodeB: b.id, distance, requiredDistance });
      }
    }
  }
  return collisions;
}

/**
 * Computes a deterministic top-down tidy-tree layout.
 * X distributes sibling subtrees, Y represents hierarchy depth, and Z separates
 * first-level branches into independent lanes. Manual offsets are preserved by default.
 */
export function layoutMindmapNodes(
  nodes: MindmapNode[],
  config: HierarchicalLayoutConfig,
): LayoutResult {
  const validation = validateMindmapTree({ nodes, layout: config });
  if (!validation.valid || !validation.rootId) {
    const reasons = validation.issues.map((issue) => `${issue.code}: ${issue.message}`).join('; ');
    throw new Error(`Cannot layout invalid mindmap: ${reasons}`);
  }

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const children = new Map<string, MindmapNode[]>();
  for (const node of nodes) {
    if (node.parentId) children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
  }

  const maxRadius = Math.max(...nodes.map((node) => node.size));
  const verticalSpacing = Math.max(config.levelSpacing, maxRadius * 2 + 0.5);
  const branchLaneSpacing = Math.max(config.branchDepthSpacing, 0) + maxRadius * 2;
  const subtreeWidths = new Map<string, number>();

  const measure = (nodeId: string): number => {
    const cached = subtreeWidths.get(nodeId);
    if (cached !== undefined) return cached;
    const node = byId.get(nodeId)!;
    const descendants = children.get(nodeId) ?? [];
    const ownWidth = node.size * 2;
    const childWidth = descendants.length === 0
      ? 0
      : descendants.reduce((sum, child) => sum + measure(child.id), 0)
        + config.siblingSpacing * (descendants.length - 1);
    const width = Math.max(ownWidth, childWidth);
    subtreeWidths.set(nodeId, width);
    return width;
  };

  const rootId = validation.rootId;
  const root = byId.get(rootId)!;
  const rootChildren = children.get(rootId) ?? [];
  measure(rootId);

  const positions = new Map<string, Vector3Data>();
  const placeSubtree = (nodeId: string, centerX: number, depth: number, laneZ: number): void => {
    const node = byId.get(nodeId)!;
    positions.set(nodeId, { x: centerX, y: -depth * verticalSpacing, z: laneZ });
    const descendants = children.get(nodeId) ?? [];
    if (descendants.length === 0) return;

    const totalWidth = descendants.reduce((sum, child) => sum + subtreeWidths.get(child.id)!, 0)
      + config.siblingSpacing * (descendants.length - 1);
    let cursor = centerX - totalWidth / 2;
    for (const child of descendants) {
      const width = subtreeWidths.get(child.id)!;
      const childCenter = cursor + width / 2;
      placeSubtree(child.id, childCenter, depth + 1, laneZ);
      cursor += width + config.siblingSpacing;
    }
  };

  positions.set(rootId, { x: 0, y: 0, z: 0 });
  const rootChildrenWidth = rootChildren.reduce((sum, child) => sum + subtreeWidths.get(child.id)!, 0)
    + config.siblingSpacing * Math.max(0, rootChildren.length - 1);
  let rootCursor = -rootChildrenWidth / 2;
  rootChildren.forEach((child, index) => {
    const width = subtreeWidths.get(child.id)!;
    const centerX = rootCursor + width / 2;
    const laneIndex = index - (rootChildren.length - 1) / 2;
    const laneZ = laneIndex * branchLaneSpacing;
    placeSubtree(child.id, centerX, 1, laneZ);
    rootCursor += width + config.siblingSpacing;
  });

  const laidOutNodes = nodes.map((node) => {
    const layoutPosition = positions.get(node.id)!;
    const manualOffset = config.preserveManualOffsets ? { ...node.manualOffset } : zeroOffset();
    const position: [number, number, number] = [
      layoutPosition.x + manualOffset.x,
      layoutPosition.y + manualOffset.y,
      layoutPosition.z + manualOffset.z,
    ];
    return { ...node, layoutPosition, manualOffset, position };
  });

  return { nodes: laidOutNodes, collisions: detectNodeCollisions(laidOutNodes) };
}

