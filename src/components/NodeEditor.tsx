import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderPlus,
  Layers,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Trash2,
  Ungroup,
  X,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import type { RigType } from '../sim/rigs';
import type { ColorGradePreset } from '../sim/motionDesign';
import {
  INITIAL_CONNECTIONS,
  INITIAL_NODES,
  NODE_CATALOG,
  addConnectionSafe,
  computeBezierPath,
  computeGroupBounds,
  resolveSocketPosition,
  type Connection,
  type NodeData,
  type NodeGroup,
} from '../graph/nodeMath';

interface NodeEditorProps {
  windowCount: number;
}

interface PendingWire {
  fromNode: string;
  fromSocket: string;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

export const NodeEditor: React.FC<NodeEditorProps> = ({ windowCount }) => {
  const isNodeEditorOpen = useSimStore((s) => s.isNodeEditorOpen);
  const isNodeEditorExpanded = useSimStore((s) => s.isNodeEditorExpanded);
  const setIsNodeEditorOpen = useSimStore((s) => s.setIsNodeEditorOpen);
  const setIsNodeEditorExpanded = useSimStore((s) => s.setIsNodeEditorExpanded);

  const curlFrequency = useSimStore((s) => s.curlFrequency);
  const setCurlFrequency = useSimStore((s) => s.setCurlFrequency);
  const rigType = useSimStore((s) => s.rigType);
  const setRigType = useSimStore((s) => s.setRigType);
  const bendingStiffness = useSimStore((s) => s.bendingStiffness);
  const drag = useSimStore((s) => s.drag);
  const turbulence = useSimStore((s) => s.turbulence);
  const stringCount = useSimStore((s) => s.stringCount);
  const colorGrade = useSimStore((s) => s.colorGrade);
  const setColorGrade = useSimStore((s) => s.setColorGrade);
  const motionPreset = useSimStore((s) => s.motionPreset);
  const isEntangled = useSimStore((s) => s.isEntangled);
  const geometryNote = useSimStore((s) => s.geometryNote);
  const setGeometryNote = useSimStore((s) => s.setGeometryNote);

  const [nodes, setNodes] = useState<NodeData[]>(INITIAL_NODES);
  const [connections, setConnections] = useState<Connection[]>(INITIAL_CONNECTIONS);
  const [groups, setGroups] = useState<NodeGroup[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const canvasRef = useRef<HTMLDivElement | null>(null);

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const el = canvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: clientX - rect.left + el.scrollLeft,
      y: clientY - rect.top + el.scrollTop,
    };
  };

  const handleSelectNode = (nodeId: string, shiftKey: boolean) => {
    if (shiftKey) {
      setSelectedIds((prev) =>
        prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
      );
    } else {
      setSelectedIds([nodeId]);
    }
  };

  const handleNodePan = (nodeId: string, dx: number, dy: number) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === nodeId || (selectedIds.includes(nodeId) && selectedIds.includes(n.id))) {
          return {
            ...n,
            x: Math.max(8, n.x + dx),
            y: Math.max(8, n.y + dy),
          };
        }
        return n;
      })
    );
  };

  const handleGroupPan = (groupId: string, dx: number, dy: number) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, x: Math.max(8, g.x + dx), y: Math.max(8, g.y + dy) }
          : g
      )
    );
    setNodes((prev) =>
      prev.map((n) =>
        n.groupId === groupId
          ? { ...n, x: Math.max(8, n.x + dx), y: Math.max(8, n.y + dy) }
          : n
      )
    );
  };

  const handleGroupSelected = () => {
    if (selectedIds.length < 2) return;
    const members = nodes.filter((n) => selectedIds.includes(n.id));
    if (members.length < 2) return;
    const groupId = `grp-${Date.now().toString(36)}`;
    const bounds = computeGroupBounds(members);

    const newGroup: NodeGroup = {
      id: groupId,
      label: `Group ${groups.length + 1}`,
      nodeIds: members.map((m) => m.id),
      collapsed: false,
      ...bounds,
    };

    setNodes((prev) =>
      prev.map((n) => (selectedIds.includes(n.id) ? { ...n, groupId } : n))
    );
    setGroups((prev) => [...prev, newGroup]);
    setSelectedIds([]);
  };

  const handleToggleGroupCollapse = (groupId: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        if (g.collapsed) {
          return { ...g, collapsed: false };
        }
        const members = nodes.filter((n) => n.groupId === groupId);
        const bounds = computeGroupBounds(members);
        return { ...g, ...bounds, collapsed: true };
      })
    );
  };

  const handleUngroup = (groupId: string) => {
    setNodes((prev) =>
      prev.map((n) => (n.groupId === groupId ? { ...n, groupId: undefined } : n))
    );
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  const handleStartWire = (
    e: React.PointerEvent,
    nodeId: string,
    socketId: string
  ) => {
    e.stopPropagation();
    const pos = resolveSocketPosition(nodes, groups, nodeId, socketId, 'output');
    if (!pos) return;
    setPendingWire({
      fromNode: nodeId,
      fromSocket: socketId,
      startX: pos.x,
      startY: pos.y,
      currX: pos.x,
      currY: pos.y,
    });
  };

  const handleInputSocketPointerDown = (
    e: React.PointerEvent,
    nodeId: string,
    socketId: string
  ) => {
    e.stopPropagation();
    // Clicking a connected input socket unwires it cleanly
    const existing = connections.find(
      (c) => c.toNode === nodeId && c.toSocket === socketId
    );
    if (existing) {
      setConnections((prev) => prev.filter((c) => c.id !== existing.id));
    }
  };

  const handleCompleteWire = (
    e: React.PointerEvent,
    toNode: string,
    toSocket: string
  ) => {
    e.stopPropagation();
    if (!pendingWire) return;
    setConnections((prev) =>
      addConnectionSafe(
        prev,
        pendingWire.fromNode,
        pendingWire.fromSocket,
        toNode,
        toSocket,
        `conn-${Date.now().toString(36)}`
      )
    );
    setPendingWire(null);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (!pendingWire) return;
    const pt = getCanvasCoords(e.clientX, e.clientY);
    setPendingWire((prev) => (prev ? { ...prev, currX: pt.x, currY: pt.y } : null));
  };

  const handleCanvasPointerUp = () => {
    if (pendingWire) {
      setPendingWire(null);
    }
  };

  const handleSpawnNode = (item: (typeof NODE_CATALOG)[number]) => {
    const id = `node-${item.kind}-${Date.now().toString(36)}`;
    const offset = (nodes.length % 5) * 28;
    const newNode: NodeData = {
      id,
      kind: item.kind,
      title: item.title,
      x: 160 + offset,
      y: 64 + offset,
      width: 210,
      height: item.kind === 'geometry-notes' ? 124 : 112,
      inputs: item.inputs,
      outputs: item.outputs,
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedIds([id]);
    setIsSearchOpen(false);
    setSearchQuery('');
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    const selSet = new Set(selectedIds);
    setNodes((prev) => prev.filter((n) => !selSet.has(n.id)));
    setConnections((prev) =>
      prev.filter((c) => !selSet.has(c.fromNode) && !selSet.has(c.toNode))
    );
    setGroups((prev) =>
      prev
        .map((g) => ({
          ...g,
          nodeIds: g.nodeIds.filter((id) => !selSet.has(id)),
        }))
        .filter((g) => g.nodeIds.length > 0)
    );
    setSelectedIds([]);
  };

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return NODE_CATALOG;
    return NODE_CATALOG.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const collapsedGroupIds = useMemo(
    () => new Set(groups.filter((g) => g.collapsed).map((g) => g.id)),
    [groups]
  );

  // Build visible wires (hide purely internal wires inside a collapsed group)
  const visibleWires = useMemo(() => {
    return connections
      .map((conn) => {
        const fromNode = nodes.find((n) => n.id === conn.fromNode);
        const toNode = nodes.find((n) => n.id === conn.toNode);
        if (!fromNode || !toNode) return null;

        if (
          fromNode.groupId &&
          fromNode.groupId === toNode.groupId &&
          collapsedGroupIds.has(fromNode.groupId)
        ) {
          return null;
        }

        const p1 = resolveSocketPosition(
          nodes,
          groups,
          conn.fromNode,
          conn.fromSocket,
          'output'
        );
        const p2 = resolveSocketPosition(
          nodes,
          groups,
          conn.toNode,
          conn.toSocket,
          'input'
        );
        if (!p1 || !p2) return null;

        return {
          conn,
          d: computeBezierPath(p1.x, p1.y, p2.x, p2.y),
        };
      })
      .filter((w): w is NonNullable<typeof w> => w !== null);
  }, [connections, nodes, groups, collapsedGroupIds]);

  const dockHeightClass = !isNodeEditorOpen
    ? 'h-9'
    : isNodeEditorExpanded
      ? 'h-[60vh]'
      : 'h-[322px]';

  return (
    <section
      aria-label="Generative Node Graph"
      className={`relative flex flex-col bg-[#0A0A0A] border-t border-[#222222] transition-all duration-150 shrink-0 ${dockHeightClass}`}
      data-testid="node-editor-dock"
    >
      {/* Node Editor Toolbar Header */}
      <div className="flex items-center justify-between h-9 px-3 bg-[#111111] border-b border-[#222222] shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsNodeEditorOpen(!isNodeEditorOpen)}
            aria-expanded={isNodeEditorOpen}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[#EDEDED] hover:text-[#F5A623] transition-colors whitespace-nowrap"
          >
            {isNodeEditorOpen ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>NODE GRAPH</span>
          </button>
          <span className="text-[11px] font-mono text-[#555555] tabular-nums hidden sm:inline">
            {nodes.length} NODES · {connections.length} LINKS
          </span>
        </div>

        {isNodeEditorOpen && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1A1A1A] hover:bg-[#242424] border border-[#2A2A2A] text-[11px] font-mono text-[#EDEDED] whitespace-nowrap transition-colors"
            >
              <Plus className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
              <span>Add Node</span>
            </button>

            <button
              type="button"
              onClick={handleGroupSelected}
              disabled={selectedIds.length < 2}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1A1A1A] hover:bg-[#242424] disabled:opacity-40 disabled:pointer-events-none border border-[#2A2A2A] text-[11px] font-mono text-[#EDEDED] whitespace-nowrap transition-colors"
            >
              <FolderPlus className="w-3 h-3" aria-hidden="true" />
              <span>Group Selected</span>
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                aria-label="Delete selected nodes"
                className="inline-flex items-center gap-1 px-2 py-1 bg-[#1A1A1A] hover:bg-[#2A1818] border border-[#2A2A2A] text-[11px] font-mono text-[#EDEDED] whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-3 h-3 text-red-400" aria-hidden="true" />
                <span>Delete ({selectedIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsNodeEditorExpanded(!isNodeEditorExpanded)}
              aria-label={isNodeEditorExpanded ? 'Restore node editor height' : 'Expand node editor'}
              className="p-1 text-[#888888] hover:text-[#EDEDED] transition-colors"
            >
              {isNodeEditorExpanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Node Graph Workspace */}
      {isNodeEditorOpen && (
        <div
          ref={canvasRef}
          onClick={() => setSelectedIds([])}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          className="relative flex-1 overflow-auto node-canvas-grid"
          data-testid="node-canvas"
        >
          <div className="relative min-w-[1050px] min-h-[248px] w-full h-full">
            {/* SVG Cubic Bezier Wire Layer */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              style={{ minWidth: '1050px', minHeight: '248px' }}
            >
              {visibleWires.map(({ conn, d }) => (
                <g key={conn.id} className="pointer-events-auto group cursor-pointer">
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={12}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConnections((prev) => prev.filter((c) => c.id !== conn.id));
                    }}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="#555555"
                    strokeWidth={1.75}
                    className="group-hover:stroke-[#F5A623] transition-colors"
                  />
                </g>
              ))}

              {pendingWire && (
                <path
                  d={computeBezierPath(
                    pendingWire.startX,
                    pendingWire.startY,
                    pendingWire.currX,
                    pendingWire.currY
                  )}
                  fill="none"
                  stroke="#F5A623"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
              )}
            </svg>

            {/* Node Groups */}
            {groups.map((group) => {
              const memberNodes = nodes.filter((n) => n.groupId === group.id);
              const bounds = group.collapsed
                ? { x: group.x, y: group.y, width: group.width, height: 40 }
                : computeGroupBounds(memberNodes);

              return (
                <motion.div
                  key={group.id}
                  onPan={(_e, info) => handleGroupPan(group.id, info.delta.x, info.delta.y)}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: bounds.x,
                    top: bounds.y,
                    width: bounds.width,
                    height: bounds.height,
                  }}
                  className="absolute border border-[#333333] bg-[#111111]/40 pointer-events-auto"
                  data-testid={`node-group-${group.id}`}
                >
                  <div className="flex items-center justify-between h-8 px-2.5 bg-[#161616] border-b border-[#2A2A2A] cursor-grab active:cursor-grabbing">
                    <button
                      type="button"
                      onClick={() => handleToggleGroupCollapse(group.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#EDEDED] hover:text-[#F5A623]"
                    >
                      {group.collapsed ? (
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <Layers className="w-3 h-3 text-[#F5A623]" aria-hidden="true" />
                      <span>{group.label}</span>
                      <span className="text-[#666666]">({memberNodes.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUngroup(group.id)}
                      aria-label={`Ungroup ${group.label}`}
                      className="p-0.5 text-[#666666] hover:text-[#EDEDED]"
                    >
                      <Ungroup className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              );
            })}

            {/* Individual Nodes */}
            {nodes.map((node) => {
              if (node.groupId && collapsedGroupIds.has(node.groupId)) {
                return null;
              }
              const isSelected = selectedIds.includes(node.id);
              const isNotesNode = node.kind === 'geometry-notes';

              return (
                <motion.div
                  key={node.id}
                  onPan={(_e, info) => handleNodePan(node.id, info.delta.x, info.delta.y)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectNode(node.id, e.shiftKey);
                  }}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    minHeight: node.height,
                  }}
                  className={`absolute flex flex-col bg-[#111111] border transition-colors ${
                    isSelected
                      ? 'border-[#F5A623] z-20'
                      : isNotesNode
                        ? 'border-[#F5A623]/45 z-10'
                        : 'border-[#222222] hover:border-[#3A3A3A] z-10'
                  }`}
                  data-testid={`graph-node-${node.kind}`}
                >
                  {/* Node Header */}
                  <div
                    className={`flex items-center justify-between px-2.5 py-1.5 border-b cursor-grab active:cursor-grabbing ${
                      isNotesNode
                        ? 'bg-[#F5A623]/12 border-[#F5A623]/30 text-[#F5A623]'
                        : 'bg-[#161616] border-[#222222] text-[#EDEDED]'
                    }`}
                  >
                    <span className="text-[11px] font-mono font-medium tracking-tight truncate">
                      {node.title}
                    </span>
                    <span className="text-[9px] font-mono text-[#666666] uppercase">
                      {node.kind.split('-')[0]}
                    </span>
                  </div>

                  {/* Input & Output Sockets */}
                  <div className="relative py-1.5 px-2.5 flex flex-col gap-1.5">
                    {node.inputs.map((sock) => {
                      const isConnected = connections.some(
                        (c) => c.toNode === node.id && c.toSocket === sock.id
                      );
                      return (
                        <div
                          key={sock.id}
                          className="relative flex items-center h-4 text-[11px] text-[#888888]"
                        >
                          <button
                            type="button"
                            aria-label={`Input ${sock.label} on ${node.title}`}
                            onPointerDown={(e) =>
                              handleInputSocketPointerDown(e, node.id, sock.id)
                            }
                            onPointerUp={(e) =>
                              handleCompleteWire(e, node.id, sock.id)
                            }
                            className={`absolute -left-[15px] w-2.5 h-2.5 rounded-full border transition-colors ${
                              isConnected
                                ? 'bg-[#F5A623] border-[#050505]'
                                : 'bg-[#1A1A1A] border-[#666666] hover:border-[#F5A623]'
                            }`}
                          />
                          <span className="pl-1 font-mono text-[10px]">
                            {sock.label}
                          </span>
                        </div>
                      );
                    })}

                    {node.outputs.map((sock) => (
                      <div
                        key={sock.id}
                        className="relative flex items-center justify-end h-4 text-[11px] text-[#888888]"
                      >
                        <span className="pr-1 font-mono text-[10px]">
                          {sock.label}
                        </span>
                        <button
                          type="button"
                          aria-label={`Output ${sock.label} on ${node.title}`}
                          onPointerDown={(e) =>
                            handleStartWire(e, node.id, sock.id)
                          }
                          className="absolute -right-[15px] w-2.5 h-2.5 rounded-full bg-[#EDEDED] border border-[#050505] hover:bg-[#F5A623] transition-colors cursor-crosshair"
                        />
                      </div>
                    ))}

                    {/* Inline Node Controls bound to Zustand store */}
                    {node.kind === 'simplex-noise' && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="mt-1 pt-1.5 border-t border-[#1D1D1D] flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-[#888888]">∇×ψ FREQ</span>
                          <span className="text-[#EDEDED] tabular-nums">
                            {curlFrequency.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label="Node Curl Frequency"
                          min={0.3}
                          max={4.0}
                          step={0.05}
                          value={curlFrequency}
                          onChange={(e) => setCurlFrequency(parseFloat(e.target.value))}
                          className="studio-slider"
                        />
                      </div>
                    )}

                    {node.kind === 'skeleton-rig' && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="mt-1 pt-1.5 border-t border-[#1D1D1D] flex flex-col gap-1"
                      >
                        <label
                          htmlFor={`rig-select-${node.id}`}
                          className="text-[10px] font-mono text-[#888888]"
                        >
                          RIG TYPE
                        </label>
                        <select
                          id={`rig-select-${node.id}`}
                          aria-label="Node Skeleton Rig Type"
                          value={rigType}
                          onChange={(e) => setRigType(e.target.value as RigType)}
                          className="w-full bg-[#0A0A0A] border border-[#2A2A2A] px-2 py-1 text-[11px] font-mono text-[#EDEDED] focus:outline-none focus:border-[#F5A623]"
                        >
                          <option value="humanoid">Humanoid (14)</option>
                          <option value="spider">Spider (18)</option>
                          <option value="snake">Snake (14)</option>
                        </select>
                      </div>
                    )}

                    {node.kind === 'verlet-solver' && (
                      <div className="mt-0.5 pt-1 border-t border-[#1D1D1D] flex flex-col gap-0.5 text-[10px] font-mono tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="text-[#555555]">CHOREO</span>
                          <span className="text-[#F5A623] uppercase">{motionPreset}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          <div>
                            <div className="text-[#555555]">BEND</div>
                            <div className="text-[#EDEDED]">{bendingStiffness.toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="text-[#555555]">DRAG</div>
                            <div className="text-[#EDEDED]">{drag.toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="text-[#555555]">TURB</div>
                            <div className="text-[#EDEDED]">{turbulence.toFixed(3)}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {node.kind === 'instanced-mesh' && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="mt-1 pt-1.5 border-t border-[#1D1D1D] flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                          <span className="text-[#888888]">INSTANCES</span>
                          <span className="text-[#EDEDED]">
                            {(stringCount * 7).toLocaleString()}
                          </span>
                        </div>
                        <select
                          aria-label="Node Color Grade"
                          value={colorGrade}
                          onChange={(e) => setColorGrade(e.target.value as ColorGradePreset)}
                          className="w-full bg-[#0A0A0A] border border-[#2A2A2A] px-1.5 py-0.5 text-[10px] font-mono text-[#EDEDED] focus:outline-none focus:border-[#F5A623]"
                        >
                          <option value="obsidian-amber">Obsidian Amber</option>
                          <option value="nordic-cyan">Nordic Cyan</option>
                          <option value="crimson-ash">Crimson Ash</option>
                          <option value="monolith">Monolith</option>
                        </select>
                      </div>
                    )}

                    {node.kind === 'entanglement' && (
                      <div className="mt-1 pt-1.5 border-t border-[#1D1D1D] flex items-center justify-between text-[10px] font-mono tabular-nums">
                        <span className="text-[#888888]">
                          {isEntangled ? 'SYNCED WINDOWS' : 'ISOLATED'}
                        </span>
                        <span className="text-[#F5A623]">{windowCount}</span>
                      </div>
                    )}

                    {node.kind === 'geometry-notes' && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="mt-1 pt-1.5 border-t border-[#F5A623]/25"
                      >
                        <textarea
                          value={geometryNote}
                          onChange={(e) => setGeometryNote(e.target.value)}
                          aria-label="Node Geometry Notes"
                          rows={3}
                          className="w-full bg-[#0A0A0A] border border-[#2A2A2A] focus:border-[#F5A623] px-2 py-1 text-[11px] leading-snug text-[#EDEDED] resize-y focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* SearchBar Node Spawner Modal */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setIsSearchOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Spawn Node"
        >
          <div
            className="w-full max-w-md bg-[#111111] border border-[#2A2A2A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#222222]">
              <Search className="w-4 h-4 text-[#888888]" aria-hidden="true" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search generative nodes..."
                aria-label="Search generative nodes"
                className="flex-1 bg-transparent text-sm text-[#EDEDED] placeholder-[#555555] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label="Close node search"
                className="p-1 text-[#888888] hover:text-[#EDEDED]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#1A1A1A]">
              {filteredCatalog.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-[#666666] font-mono">
                  No matching nodes
                </div>
              ) : (
                filteredCatalog.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => handleSpawnNode(item)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#1A1A1A] transition-colors flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-mono font-medium text-[#EDEDED]">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#888888] mt-0.5">
                        {item.description}
                      </div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#F5A623] shrink-0" aria-hidden="true" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
