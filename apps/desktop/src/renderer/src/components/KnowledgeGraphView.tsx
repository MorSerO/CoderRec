import React from 'react';
import type { GraphEdge, GraphNode, KnowledgeGraph } from '@coderrec/core';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface KnowledgeGraphViewProps {
  graph: KnowledgeGraph;
  darkMode: boolean;
  onSelectNode: (node: GraphNode) => void;
}

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export const KnowledgeGraphView: React.FC<KnowledgeGraphViewProps> = ({
  graph,
  darkMode,
  onSelectNode,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [showCategories, setShowCategories] = React.useState(true);
  const [showTags, setShowTags] = React.useState(true);
  const [hoveredNode, setHoveredNode] = React.useState<SimNode | null>(null);
  const [zoom, setZoom] = React.useState(1);
  const offsetRef = React.useRef({ x: 0, y: 0 });
  const simNodesRef = React.useRef<SimNode[]>([]);
  const activeEdgesRef = React.useRef<GraphEdge[]>([]);
  const dragStateRef = React.useRef<{
    draggingNode: SimNode | null;
    panning: boolean;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    draggingNode: null,
    panning: false,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  // Build filtered simulation nodes & edges
  const rebuildSimulation = React.useCallback(() => {
    const canvas = canvasRef.current;
    const width = canvas?.clientWidth || 900;
    const height = canvas?.clientHeight || 620;
    const cx = width / 2;
    const cy = height / 2;

    const filteredNodes = graph.nodes.filter((n) => {
      if (!showCategories && n.type === 'category') return false;
      if (!showTags && n.type === 'tag') return false;
      return true;
    });
    const allowedIds = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = graph.edges.filter(
      (e) => allowedIds.has(e.source) && allowedIds.has(e.target)
    );

    simNodesRef.current = filteredNodes.map((n, i) => {
      const angle = (2 * Math.PI * i) / Math.max(1, filteredNodes.length);
      const dist = 90 + (i % 5) * 38;
      const baseR =
        n.type === 'category'
          ? 12
          : n.type === 'template'
          ? 10
          : n.type === 'problem'
          ? 8.5
          : 6.5;
      return {
        ...n,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
        radius: Math.min(17, baseR + Math.sqrt(n.weight)),
      };
    });
    activeEdgesRef.current = filteredEdges;
    offsetRef.current = { x: 0, y: 0 };
  }, [graph, showCategories, showTags]);

  React.useEffect(() => {
    rebuildSimulation();
  }, [rebuildSimulation]);

  // Physics loop + Canvas rendering
  React.useEffect(() => {
    let animId = 0;

    const getNodeColor = (n: SimNode): string => {
      if (n.type === 'template') return '#5856d6'; // Apple Indigo
      if (n.type === 'category') return '#0071e3'; // Apple Blue
      if (n.type === 'tag') return '#ff9500'; // Apple Amber
      if (n.status === 'AC') return '#34c759';
      if (n.status === 'Upsolving') return '#0a84ff';
      if (n.status === 'Review') return '#ff9f0a';
      return '#8e8e93';
    };

    const tick = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const nodes = simNodesRef.current;
      const edges = activeEdgesRef.current;
      const nodeById = new Map(nodes.map((n) => [n.id, n]));

      // Force simulation step
      const cx = w / 2;
      const cy = h / 2;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        // Gentle gravity to center
        a.vx += (cx - a.x) * 0.0008;
        a.vy += (cy - a.y) * 0.0008;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = Math.max(80, dx * dx + dy * dy);
          const force = 1150 / distSq;
          const fx = (dx / Math.sqrt(distSq)) * force;
          const fy = (dy / Math.sqrt(distSq)) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      for (const e of edges) {
        const s = nodeById.get(e.source);
        const t = nodeById.get(e.target);
        if (!s || !t) continue;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const targetLen = e.kind === 'wikilink' ? 105 : 130;
        const spring = (dist - targetLen) * (e.kind === 'wikilink' ? 0.012 : 0.006);
        const fx = (dx / dist) * spring;
        const fy = (dy / dist) * spring;
        s.vx += fx;
        s.vy += fy;
        t.vx -= fx;
        t.vy -= fy;
      }

      for (const n of nodes) {
        if (dragStateRef.current.draggingNode?.id === n.id) {
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx *= 0.84;
        n.vy *= 0.84;
        n.x += n.vx;
        n.y += n.vy;
      }

      // Draw
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      ctx.translate(w / 2 + offsetRef.current.x, h / 2 + offsetRef.current.y);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);

      const connectedToHover = new Set<string>();
      if (hoveredNode) {
        connectedToHover.add(hoveredNode.id);
        for (const e of edges) {
          if (e.source === hoveredNode.id) connectedToHover.add(e.target);
          if (e.target === hoveredNode.id) connectedToHover.add(e.source);
        }
      }

      // Edges
      for (const e of edges) {
        const s = nodeById.get(e.source);
        const t = nodeById.get(e.target);
        if (!s || !t) continue;
        const highlighted =
          hoveredNode && (e.source === hoveredNode.id || e.target === hoveredNode.id);

        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        if (e.kind === 'wikilink') {
          ctx.strokeStyle = highlighted
            ? '#0071e3'
            : darkMode
            ? 'rgba(64, 156, 255, 0.45)'
            : 'rgba(0, 113, 227, 0.35)';
          ctx.lineWidth = highlighted ? 2.2 : 1.5;
        } else {
          ctx.strokeStyle = highlighted
            ? darkMode
              ? 'rgba(255,255,255,0.45)'
              : 'rgba(0,0,0,0.35)'
            : darkMode
            ? 'rgba(255,255,255,0.10)'
            : 'rgba(0,0,0,0.09)';
          ctx.lineWidth = highlighted ? 1.5 : 1;
        }
        ctx.stroke();
      }

      // Nodes & Labels
      for (const n of nodes) {
        const dimmed = hoveredNode && !connectedToHover.has(n.id);
        ctx.globalAlpha = dimmed ? 0.22 : 1;

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = getNodeColor(n);
        ctx.fill();

        if (hoveredNode?.id === n.id) {
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = darkMode ? '#ffffff' : '#1d1d1f';
          ctx.stroke();
        }

        ctx.font = `${n.type === 'category' ? '600 ' : ''}11.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
        ctx.fillStyle = darkMode ? '#e5e5ea' : '#1d1d1f';
        ctx.textAlign = 'center';
        ctx.fillText(n.label, n.x, n.y + n.radius + 13);
      }

      ctx.restore();
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [darkMode, hoveredNode, zoom]);

  // Coordinate helper
  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    return {
      x: (sx - w / 2 - offsetRef.current.x) / zoom + w / 2,
      y: (sy - h / 2 - offsetRef.current.y) / zoom + h / 2,
    };
  };

  const findNodeAt = (wx: number, wy: number): SimNode | null => {
    const nodes = simNodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = n.x - wx;
      const dy = n.y - wy;
      if (dx * dx + dy * dy <= (n.radius + 5) * (n.radius + 5)) {
        return n;
      }
    }
    return null;
  };

  return (
    <main className="flex-1 h-full relative flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Top Floating Apple Toolbar */}
      <div
        className="px-5 py-3 border-b flex items-center justify-between shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight">知识关联图谱 (Knowledge Graph)</h2>
          <p className="text-[12px] text-[var(--text-secondary)]">
            可视化呈现题目、XCPC 算法板子、分类专题与多级标签之间的双向链接网络（点击节点即可跳转）
          </p>
        </div>

        <div className="flex items-center gap-2 text-[12px]">
          <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}>
            <input
              type="checkbox"
              checked={showCategories}
              onChange={(e) => setShowCategories(e.target.checked)}
            />
            <span>分类节点</span>
          </label>
          <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}>
            <input
              type="checkbox"
              checked={showTags}
              onChange={(e) => setShowTags(e.target.checked)}
            />
            <span>标签节点</span>
          </label>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
            className="p-1.5 rounded-lg border hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--border-hairline)' }}
            title="放大"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.2).toFixed(2))))}
            className="p-1.5 rounded-lg border hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--border-hairline)' }}
            title="缩小"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              rebuildSimulation();
            }}
            className="p-1.5 rounded-lg border hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--border-hairline)' }}
            title="重置布局"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.1 : -0.1;
            setZoom((z) => Math.min(2.5, Math.max(0.4, Number((z + delta).toFixed(2)))));
          }}
          onMouseDown={(e) => {
            const { x, y } = toWorldCoords(e.clientX, e.clientY);
            const hit = findNodeAt(x, y);
            dragStateRef.current = {
              draggingNode: hit,
              panning: !hit,
              lastX: e.clientX,
              lastY: e.clientY,
              moved: false,
            };
          }}
          onMouseMove={(e) => {
            const st = dragStateRef.current;
            const dx = e.clientX - st.lastX;
            const dy = e.clientY - st.lastY;
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2) st.moved = true;

            if (st.draggingNode) {
              const { x, y } = toWorldCoords(e.clientX, e.clientY);
              st.draggingNode.x = x;
              st.draggingNode.y = y;
            } else if (st.panning) {
              offsetRef.current.x += dx;
              offsetRef.current.y += dy;
              st.lastX = e.clientX;
              st.lastY = e.clientY;
            } else {
              const { x, y } = toWorldCoords(e.clientX, e.clientY);
              setHoveredNode(findNodeAt(x, y));
            }
          }}
          onMouseUp={() => {
            const st = dragStateRef.current;
            if (st.draggingNode && !st.moved) {
              onSelectNode(st.draggingNode);
            }
            dragStateRef.current.draggingNode = null;
            dragStateRef.current.panning = false;
          }}
        />

        {/* Legend Pill */}
        <div
          className="absolute bottom-4 left-4 px-3.5 py-2 rounded-xl border backdrop-blur-md flex items-center gap-4 text-[11.5px]"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#34c759]" /> 已AC题目
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0a84ff]" /> 补题中
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#5856d6]" /> 算法板子
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0071e3]" /> 分类专题
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff9500]" /> 标签
          </span>
        </div>
      </div>
    </main>
  );
};
