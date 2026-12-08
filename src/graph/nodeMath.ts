export type NodeKind =
  | 'simplex-noise'
  | 'skeleton-rig'
  | 'verlet-solver'
  | 'instanced-mesh'
  | 'entanglement'
  | 'geometry-notes'
  | 'turbulence-field'
  | 'attractor-point'
  | 'bloom-pass'
  | 'bokeh-dof';

export interface NodeSocket {
  id: string;
  label: string;
  dataType: 'field' | 'rig' | 'particles' | 'mesh' | 'portal' | 'note' | 'fx';
}

export interface NodeData {
  id: string;
  kind: NodeKind;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  inputs: NodeSocket[];
  outputs: NodeSocket[];
  groupId?: string;
}

export interface Connection {
  id: string;
  fromNode: string;
  fromSocket: string;
  toNode: string;
  toSocket: string;
}

export interface NodeGroup {
  id: string;
  label: string;
  nodeIds: string[];
  collapsed: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export const INITIAL_NODES: NodeData[] = [
  {
    id: 'node-noise',
    kind: 'simplex-noise',
    title: 'Simplex Noise',
    x: 24,
    y: 12,
    width: 200,
    height: 98,
    inputs: [],
    outputs: [{ id: 'field', label: '3D Field', dataType: 'field' }],
  },
  {
    id: 'node-rig',
    kind: 'skeleton-rig',
    title: 'Skeleton Rig',
    x: 24,
    y: 126,
    width: 200,
    height: 104,
    inputs: [],
    outputs: [{ id: 'bones', label: 'Bone Anchors', dataType: 'rig' }],
  },
  {
    id: 'node-entangle',
    kind: 'entanglement',
    title: 'Entanglement',
    x: 274,
    y: 12,
    width: 204,
    height: 88,
    inputs: [],
    outputs: [{ id: 'forces', label: 'Portal Forces', dataType: 'portal' }],
  },
  {
    id: 'node-verlet',
    kind: 'verlet-solver',
    title: 'Verlet Solver',
    x: 274,
    y: 112,
    width: 210,
    height: 124,
    inputs: [
      { id: 'noise', label: 'Noise Field', dataType: 'field' },
      { id: 'rig', label: 'Rig Roots', dataType: 'rig' },
      { id: 'portal', label: 'Forces', dataType: 'portal' },
    ],
    outputs: [{ id: 'strands', label: 'Strands (3K)', dataType: 'particles' }],
  },
  {
    id: 'node-instanced',
    kind: 'instanced-mesh',
    title: 'Instanced Mesh',
    x: 536,
    y: 66,
    width: 202,
    height: 108,
    inputs: [{ id: 'strands', label: 'Verlet Points', dataType: 'particles' }],
    outputs: [{ id: 'mesh', label: '21K Fibers', dataType: 'mesh' }],
  },
  {
    id: 'node-notes',
    kind: 'geometry-notes',
    title: 'Geometry Notes',
    x: 786,
    y: 48,
    width: 236,
    height: 126,
    inputs: [{ id: 'ref', label: 'Target', dataType: 'mesh' }],
    outputs: [],
  },
];

export const INITIAL_CONNECTIONS: Connection[] = [
  {
    id: 'conn-1',
    fromNode: 'node-noise',
    fromSocket: 'field',
    toNode: 'node-verlet',
    toSocket: 'noise',
  },
  {
    id: 'conn-2',
    fromNode: 'node-rig',
    fromSocket: 'bones',
    toNode: 'node-verlet',
    toSocket: 'rig',
  },
  {
    id: 'conn-3',
    fromNode: 'node-entangle',
    fromSocket: 'forces',
    toNode: 'node-verlet',
    toSocket: 'portal',
  },
  {
    id: 'conn-4',
    fromNode: 'node-verlet',
    fromSocket: 'strands',
    toNode: 'node-instanced',
    toSocket: 'strands',
  },
  {
    id: 'conn-5',
    fromNode: 'node-instanced',
    fromSocket: 'mesh',
    toNode: 'node-notes',
    toSocket: 'ref',
  },
];

export const NODE_CATALOG: Array<{
  kind: NodeKind;
  title: string;
  description: string;
  inputs: NodeSocket[];
  outputs: NodeSocket[];
}> = [
  {
    kind: 'turbulence-field',
    title: 'Turbulence Field',
    description: 'Curl-like 3D octave turbulence modulator',
    inputs: [{ id: 'field', label: 'Base Field', dataType: 'field' }],
    outputs: [{ id: 'field', label: 'Perturbed', dataType: 'field' }],
  },
  {
    kind: 'attractor-point',
    title: 'Attractor Point',
    description: 'Radial gravitational singularity in world space',
    inputs: [],
    outputs: [{ id: 'forces', label: 'Force Vector', dataType: 'portal' }],
  },
  {
    kind: 'bloom-pass',
    title: 'Bloom Pass',
    description: 'HDR luminance threshold glow pass',
    inputs: [{ id: 'mesh', label: 'Scene Buffer', dataType: 'mesh' }],
    outputs: [{ id: 'fx', label: 'Bloom Out', dataType: 'fx' }],
  },
  {
    kind: 'bokeh-dof',
    title: 'Bokeh DOF',
    description: 'Depth-of-field optical focal plane blur',
    inputs: [{ id: 'fx', label: 'Color Pass', dataType: 'fx' }],
    outputs: [{ id: 'out', label: 'Composite', dataType: 'fx' }],
  },
  {
    kind: 'simplex-noise',
    title: 'Simplex Noise',
    description: '3D coherent gradient noise generator',
    inputs: [],
    outputs: [{ id: 'field', label: '3D Field', dataType: 'field' }],
  },
  {
    kind: 'geometry-notes',
    title: 'Geometry Notes',
    description: 'Sticky-note HUD synchronized with viewport',
    inputs: [{ id: 'ref', label: 'Target', dataType: 'mesh' }],
    outputs: [],
  },
];

export function computeBezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const cpOffset = Math.max(44, Math.min(160, dx * 0.5));
  return `M ${x1} ${y1} C ${x1 + cpOffset} ${y1}, ${x2 - cpOffset} ${y2}, ${x2} ${y2}`;
}

export function computeGroupBounds(memberNodes: NodeData[]): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (memberNodes.length === 0) {
    return { x: 0, y: 0, width: 220, height: 120 };
  }
  const padX = 16;
  const padTop = 36;
  const padBottom = 16;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of memberNodes) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }

  return {
    x: minX - padX,
    y: minY - padTop,
    width: maxX - minX + padX * 2,
    height: maxY - minY + padTop + padBottom,
  };
}

export function resolveSocketPosition(
  nodes: NodeData[],
  groups: NodeGroup[],
  nodeId: string,
  socketId: string,
  direction: 'input' | 'output'
): Point2D | null {
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return null;

  const group = node.groupId ? groups.find((g) => g.id === node.groupId) : undefined;
  if (group && group.collapsed) {
    // Reroute socket to collapsed group header edge
    const collapsedHeight = 40;
    const headerY = group.y + collapsedHeight * 0.5;
    return direction === 'input'
      ? { x: group.x, y: headerY }
      : { x: group.x + group.width, y: headerY };
  }

  const list = direction === 'input' ? node.inputs : node.outputs;
  const idx = list.findIndex((s) => s.id === socketId);
  if (idx === -1) return null;

  // Header ~29px + py-1.5 (6px) + row center (8px) = 43px for first slot;
  // outputs follow inputs in the same vertical stack
  const rowIndex = direction === 'output' ? node.inputs.length + idx : idx;
  const headerOffset = 43;
  const slotStep = 22;
  const y = node.y + headerOffset + rowIndex * slotStep;
  const x = direction === 'input' ? node.x : node.x + node.width;
  return { x, y };
}

export function addConnectionSafe(
  connections: Connection[],
  fromNode: string,
  fromSocket: string,
  toNode: string,
  toSocket: string,
  newId: string
): Connection[] {
  if (fromNode === toNode) return connections;

  const exists = connections.some(
    (c) =>
      c.fromNode === fromNode &&
      c.fromSocket === fromSocket &&
      c.toNode === toNode &&
      c.toSocket === toSocket
  );
  if (exists) return connections;

  // Replace existing connection into the same input socket
  const filtered = connections.filter(
    (c) => !(c.toNode === toNode && c.toSocket === toSocket)
  );

  return [
    ...filtered,
    {
      id: newId,
      fromNode,
      fromSocket,
      toNode,
      toSocket,
    },
  ];
}
