import {
  DEFAULT_LAYOUT_CONFIG,
  vectorTupleToData,
  type LegacyMindmapDocument,
  type MindmapDocument,
  type MindmapNode,
} from '../models/mindmap.ts';
import { validateMindmapTree } from './treeValidation.ts';

export class MindmapMigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MindmapMigrationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPosition(value: unknown): value is [number, number, number] {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

/**
 * Converts legacy v1 or validates v2 data. V1 positions are copied into layoutPosition
 * with zero manual offsets, so the first migration preserves the exact rendered scene.
 */
export function migrateMindmapDocument(input: unknown): MindmapDocument {
  if (!isRecord(input) || !Array.isArray(input.nodes)) {
    throw new MindmapMigrationError('Invalid mindmap document: expected an object containing a nodes array.');
  }

  let migrated: MindmapDocument;
  if (input.schemaVersion === 2) {
    const layout = isRecord(input.layout) ? input.layout : {};
    migrated = {
      schemaVersion: 2,
      name: typeof input.name === 'string' ? input.name : 'Imported Mindmap',
      layout: {
        direction: layout.direction === 'top-down' ? 'top-down' : DEFAULT_LAYOUT_CONFIG.direction,
        levelSpacing: typeof layout.levelSpacing === 'number' ? layout.levelSpacing : DEFAULT_LAYOUT_CONFIG.levelSpacing,
        siblingSpacing: typeof layout.siblingSpacing === 'number' ? layout.siblingSpacing : DEFAULT_LAYOUT_CONFIG.siblingSpacing,
        branchDepthSpacing: typeof layout.branchDepthSpacing === 'number' ? layout.branchDepthSpacing : DEFAULT_LAYOUT_CONFIG.branchDepthSpacing,
        preserveManualOffsets: typeof layout.preserveManualOffsets === 'boolean' ? layout.preserveManualOffsets : DEFAULT_LAYOUT_CONFIG.preserveManualOffsets,
        algorithm: layout.algorithm === 'tidy-tree-3d' ? 'tidy-tree-3d' : DEFAULT_LAYOUT_CONFIG.algorithm,
      },
      nodes: input.nodes as MindmapNode[],
    };
  } else if (input.schemaVersion === undefined || input.schemaVersion === 1) {
    const legacy = input as unknown as LegacyMindmapDocument;
    migrated = {
      schemaVersion: 2,
      name: typeof legacy.name === 'string' ? legacy.name : 'Imported Mindmap',
      layout: { ...DEFAULT_LAYOUT_CONFIG },
      nodes: legacy.nodes.map((node) => {
        if (!isRecord(node) || !isPosition(node.position)) {
          throw new MindmapMigrationError(`Legacy node ${String(node?.id ?? '(unknown)')} has an invalid position.`);
        }
        const layoutPosition = vectorTupleToData(node.position);
        return {
          ...node,
          position: [...node.position] as [number, number, number],
          layoutPosition,
          manualOffset: { x: 0, y: 0, z: 0 },
        } as MindmapNode;
      }),
    };
  } else {
    throw new MindmapMigrationError(`Unsupported schema version: ${String(input.schemaVersion)}.`);
  }

  const validation = validateMindmapTree(migrated);
  if (!validation.valid) {
    throw new MindmapMigrationError(validation.issues.map((issue) => `${issue.code}: ${issue.message}`).join('\n'));
  }
  return migrated;
}
