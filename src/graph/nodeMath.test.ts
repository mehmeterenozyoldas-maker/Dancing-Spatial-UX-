import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_CONNECTIONS,
  INITIAL_NODES,
  addConnectionSafe,
  computeBezierPath,
  computeGroupBounds,
  resolveSocketPosition,
  type NodeGroup,
} from './nodeMath';

test('computeBezierPath generates valid SVG cubic Bezier path', () => {
  const d = computeBezierPath(100, 50, 300, 120);
  assert.ok(d.startsWith('M 100 50 C '));
  assert.ok(d.endsWith(', 300 120'));
});

test('resolveSocketPosition reroutes to collapsed group header edge', () => {
  const bounds = computeGroupBounds(INITIAL_NODES.slice(0, 2));
  const groupedNodes = INITIAL_NODES.map((n, i) =>
    i < 2 ? { ...n, groupId: 'grp-1' } : n
  );
  const groups: NodeGroup[] = [
    {
      id: 'grp-1',
      label: 'Generators',
      nodeIds: [groupedNodes[0].id, groupedNodes[1].id],
      collapsed: true,
      ...bounds,
    },
  ];

  const pos = resolveSocketPosition(
    groupedNodes,
    groups,
    'node-noise',
    'field',
    'output'
  );
  assert.deepEqual(pos, {
    x: bounds.x + bounds.width,
    y: bounds.y + 20,
  });
});

test('addConnectionSafe prevents self-loops and replaces single input target', () => {
  const selfLoop = addConnectionSafe(
    INITIAL_CONNECTIONS,
    'node-verlet',
    'strands',
    'node-verlet',
    'noise',
    'c-self'
  );
  assert.equal(selfLoop.length, INITIAL_CONNECTIONS.length);

  const replaced = addConnectionSafe(
    INITIAL_CONNECTIONS,
    'node-rig',
    'bones',
    'node-verlet',
    'noise',
    'c-replace'
  );
  assert.equal(replaced.length, INITIAL_CONNECTIONS.length);
  const noiseTarget = replaced.find(
    (c) => c.toNode === 'node-verlet' && c.toSocket === 'noise'
  );
  assert.equal(noiseTarget?.fromNode, 'node-rig');
});
