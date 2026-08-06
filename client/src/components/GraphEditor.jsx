import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

const NODE_RADIUS = 18;

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const A = px - x1, B = py - y1, C = x2 - x1, D = y2 - y1;
  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let t = lenSq !== 0 ? dot / lenSq : -1;
  t = Math.max(0, Math.min(1, t));
  const xx = x1 + t * C, yy = y1 + t * D;
  return Math.hypot(px - xx, py - yy);
}

function nextLabel(count) {
  let n = count + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

/**
 * A click-to-build graph canvas:
 *  - click empty space -> add a node
 *  - click node, then another node -> add a weighted edge (prompts for weight)
 *  - drag a node -> reposition
 *  - right-click a node/edge -> delete it
 *
 * Exposes an imperative API via ref: getGraphData, loadGraph, loadFromEditor,
 * clear, setSource, setHighlight, clearHighlight, getRawState.
 */
const GraphEditor = forwardRef(function GraphEditor(
  { width = 760, height = 400, editable = true, directed = false, onChange },
  ref
) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    nodes: [], edges: [], selectedNode: null, draggingNode: null,
    justDragged: false, sourceId: null
  });
  const [highlight, setHighlightState] = useState({ accepted: new Set(), path: new Set() });
  const [, setTick] = useState(0);

  const edgeKey = (a, b) => (directed ? `${a}=>${b}` : [a, b].sort().join("::"));

  const forceRender = () => {
    setTick((t) => t + 1);
    if (onChange) onChange();
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { nodes, edges, sourceId } = stateRef.current;

    for (const edge of edges) {
      const a = nodes.find((n) => n.id === edge.source);
      const b = nodes.find((n) => n.id === edge.target);
      if (!a || !b) continue;
      const key = edgeKey(edge.source, edge.target);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      if (highlight.path.has(key)) {
        ctx.strokeStyle = "#47d18c";
        ctx.lineWidth = 4;
      } else if (highlight.accepted.has(key)) {
        ctx.strokeStyle = "#6c8cff";
        ctx.lineWidth = 2.5;
      } else {
        ctx.strokeStyle = "#39436a";
        ctx.lineWidth = 1.5;
      }
      ctx.stroke();

      if (edge.directed) drawArrowHead(ctx, a, b);

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      ctx.fillStyle = "#0f1420";
      ctx.fillRect(mx - 12, my - 9, 24, 16);
      ctx.fillStyle = "#e7ecf7";
      ctx.font = "12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(edge.weight), mx, my + 3);
    }

    for (const node of nodes) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = node.selected ? "#6c8cff" : "#1c2440";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = node.id === sourceId ? "#47d18c" : "#5b76e8";
      ctx.stroke();
      ctx.fillStyle = "#f2f5ff";
      ctx.font = "600 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.id, node.x, node.y);
    }
  };

  function drawArrowHead(ctx, a, b) {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const tipX = b.x - NODE_RADIUS * Math.cos(angle);
    const tipY = b.y - NODE_RADIUS * Math.sin(angle);
    const size = 8;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - size * Math.cos(angle - Math.PI / 6), tipY - size * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(tipX - size * Math.cos(angle + Math.PI / 6), tipY - size * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fillStyle = "#39436a";
    ctx.fill();
  }

  useEffect(() => {
    draw();
  });

  function getPos(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function findNodeAt(x, y) {
    return stateRef.current.nodes.find((n) => Math.hypot(n.x - x, n.y - y) < NODE_RADIUS);
  }

  function findEdgeNear(x, y) {
    for (const edge of stateRef.current.edges) {
      const a = stateRef.current.nodes.find((n) => n.id === edge.source);
      const b = stateRef.current.nodes.find((n) => n.id === edge.target);
      if (!a || !b) continue;
      if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) < 6) return edge;
    }
    return null;
  }

  function handleClick(e) {
    if (!editable) return;
    const s = stateRef.current;
    if (s.justDragged) {
      s.justDragged = false;
      return;
    }
    const { x, y } = getPos(e);
    const clicked = findNodeAt(x, y);

    if (clicked) {
      if (s.selectedNode && s.selectedNode !== clicked) {
        const exists = s.edges.some(
          (ed) =>
            (ed.source === s.selectedNode.id && ed.target === clicked.id) ||
            (!directed && ed.source === clicked.id && ed.target === s.selectedNode.id)
        );
        if (!exists) {
          const raw = window.prompt(`Weight for edge ${s.selectedNode.id} → ${clicked.id} (non-negative):`, "1");
          if (raw !== null) {
            const weight = parseFloat(raw);
            if (!Number.isNaN(weight) && weight >= 0) {
              s.edges.push({ source: s.selectedNode.id, target: clicked.id, weight, directed });
            }
          }
        }
        s.selectedNode.selected = false;
        s.selectedNode = null;
      } else {
        clicked.selected = true;
        s.selectedNode = clicked;
      }
    } else {
      const edgeNear = findEdgeNear(x, y);
      if (!edgeNear) {
        s.nodes.push({ id: nextLabel(s.nodes.length), x, y, selected: false });
        if (s.selectedNode) {
          s.selectedNode.selected = false;
          s.selectedNode = null;
        }
      }
    }
    forceRender();
  }

  function handleMouseDown(e) {
    if (!editable) return;
    const { x, y } = getPos(e);
    const node = findNodeAt(x, y);
    if (node) stateRef.current.draggingNode = node;
  }

  function handleMouseMove(e) {
    if (!editable) return;
    const s = stateRef.current;
    if (s.draggingNode) {
      const { x, y } = getPos(e);
      s.draggingNode.x = x;
      s.draggingNode.y = y;
      s.justDragged = true;
      forceRender();
    }
  }

  function handleMouseUp() {
    if (stateRef.current.draggingNode) {
      stateRef.current.draggingNode = null;
      forceRender();
    }
  }

  function handleContextMenu(e) {
    if (!editable) return;
    e.preventDefault();
    const { x, y } = getPos(e);
    const s = stateRef.current;
    const node = findNodeAt(x, y);
    if (node) {
      s.nodes = s.nodes.filter((n) => n !== node);
      s.edges = s.edges.filter((ed) => ed.source !== node.id && ed.target !== node.id);
      if (s.selectedNode === node) s.selectedNode = null;
      forceRender();
      return;
    }
    const edge = findEdgeNear(x, y);
    if (edge) {
      s.edges = s.edges.filter((ed) => ed !== edge);
      forceRender();
    }
  }

  useImperativeHandle(ref, () => ({
    getGraphData() {
      const s = stateRef.current;
      return {
        nodes: s.nodes.map((n) => n.id),
        edges: s.edges.map((e) => ({ source: e.source, target: e.target, weight: e.weight, directed: e.directed }))
      };
    },
    getRawState() {
      return { nodes: stateRef.current.nodes, edges: stateRef.current.edges };
    },
    clear() {
      stateRef.current = { nodes: [], edges: [], selectedNode: null, draggingNode: null, justDragged: false, sourceId: null };
      setHighlightState({ accepted: new Set(), path: new Set() });
      forceRender();
    },
    loadGraph(nodeIds, edges) {
      const canvas = canvasRef.current;
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const r = Math.min(cx, cy) - 40;
      const nodes = nodeIds.map((id, i) => {
        const angle = (2 * Math.PI * i) / nodeIds.length;
        return { id: String(id), x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle), selected: false };
      });
      stateRef.current = {
        nodes,
        edges: edges.map((e) => ({ ...e, source: String(e.source), target: String(e.target) })),
        selectedNode: null, draggingNode: null, justDragged: false, sourceId: null
      };
      setHighlightState({ accepted: new Set(), path: new Set() });
      forceRender();
    },
    loadFromEditor(sourceRef) {
      const sourceApi = sourceRef.current;
      if (!sourceApi) return;
      const raw = sourceApi.getRawState();
      const canvas = canvasRef.current;

      if (raw.nodes.length === 0) {
        stateRef.current = { nodes: [], edges: [], selectedNode: null, draggingNode: null, justDragged: false, sourceId: null };
        forceRender();
        return;
      }

      const padding = 30;
      const xs = raw.nodes.map((n) => n.x);
      const ys = raw.nodes.map((n) => n.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const srcW = Math.max(1, maxX - minX);
      const srcH = Math.max(1, maxY - minY);
      const scale = Math.min((canvas.width - 2 * padding) / srcW, (canvas.height - 2 * padding) / srcH, 1);
      const offsetX = (canvas.width - srcW * scale) / 2;
      const offsetY = (canvas.height - srcH * scale) / 2;

      const nodes = raw.nodes.map((n) => ({
        id: n.id, x: offsetX + (n.x - minX) * scale, y: offsetY + (n.y - minY) * scale, selected: false
      }));

      stateRef.current = {
        nodes, edges: raw.edges.map((e) => ({ ...e })),
        selectedNode: null, draggingNode: null, justDragged: false, sourceId: null
      };
      setHighlightState({ accepted: new Set(), path: new Set() });
      forceRender();
    },
    setSource(id) {
      stateRef.current.sourceId = id;
      forceRender();
    },
    setHighlight(acceptedPairs = [], pathPairs = []) {
      setHighlightState({
        accepted: new Set(acceptedPairs.map(([a, b]) => edgeKey(a, b))),
        path: new Set(pathPairs.map(([a, b]) => edgeKey(a, b)))
      });
    },
    clearHighlight() {
      setHighlightState({ accepted: new Set(), path: new Set() });
    }
  }));

  return (
    <div className="canvas-scroll">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className={editable ? "graph-canvas editable" : "graph-canvas"}
        onClick={handleClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onContextMenu={handleContextMenu}
      />
    </div>
  );
});

export default GraphEditor;
