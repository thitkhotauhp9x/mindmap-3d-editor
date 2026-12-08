/** Canonical data contracts for Mindmap 3D Studio schema v2. */
export type Vector3Tuple = [number, number, number];

export interface Vector3Data {
  x: number;
  y: number;
  z: number;
}

export interface MindmapNode {
  id: string;
  label: string;
  parentId: string | null;
  /** Resolved position consumed by the renderer. */
  position: Vector3Tuple;
  /** Position produced by the layout algorithm. M1 initializes this from v1 position. */
  layoutPosition: Vector3Data;
  /** User-authored displacement from layoutPosition. */
  manualOffset: Vector3Data;
  color: string;
  size: number;
  collapsed?: boolean;
}

export interface HierarchicalLayoutConfig {
  direction: 'top-down';
  levelSpacing: number;
  siblingSpacing: number;
  branchDepthSpacing: number;
  preserveManualOffsets: boolean;
  algorithm: 'tidy-tree-3d';
}

export interface MindmapDocument {
  schemaVersion: 2;
  name: string;
  layout: HierarchicalLayoutConfig;
  nodes: MindmapNode[];
}

/** Legacy v1 shape emitted by the original prototype. */
export interface LegacyMindmapDocument {
  name?: string;
  nodes: Array<{
    id: string;
    label: string;
    parentId: string | null;
    position: Vector3Tuple;
    color: string;
    size: number;
    collapsed?: boolean;
  }>;
}

export const DEFAULT_LAYOUT_CONFIG: HierarchicalLayoutConfig = {
  direction: 'top-down',
  levelSpacing: 8,
  siblingSpacing: 5,
  branchDepthSpacing: 6,
  preserveManualOffsets: true,
  algorithm: 'tidy-tree-3d',
};

export function vectorTupleToData([x, y, z]: Vector3Tuple): Vector3Data {
  return { x, y, z };
}

export function vectorDataToTuple({ x, y, z }: Vector3Data): Vector3Tuple {
  return [x, y, z];
}

export function resolveNodePosition(node: Pick<MindmapNode, 'layoutPosition' | 'manualOffset'>): Vector3Tuple {
  return [
    node.layoutPosition.x + node.manualOffset.x,
    node.layoutPosition.y + node.manualOffset.y,
    node.layoutPosition.z + node.manualOffset.z,
  ];
}
