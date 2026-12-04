/**
 * Hafez — VSnote canvas model helpers.
 *
 * VSnote pages are infinite boards. Everything in this file is pure data
 * manipulation so the editor, the exporter and MiniNote can share it.
 */

import type {
  Block,
  CanvasConnector,
  CanvasNode,
  CanvasNodeKind,
  CanvasNodeStyle,
  CanvasState,
  ConnectorEnd,
  ConnectorRoute,
  NotePage,
  ShapeKind,
} from './types';
import { clamp, escapeHtml, stripHtml, uid } from './utils';

export const GRID = 8;

interface NodeDefaults {
  width: number;
  height: number;
  label?: string;
  style: CanvasNodeStyle;
}

const DEFAULTS: Record<CanvasNodeKind, NodeDefaults> = {
  text: {
    width: 320,
    height: 120,
    style: { fill: 'transparent', border: 'transparent', fontSize: 15 },
  },
  heading: {
    width: 380,
    height: 56,
    style: { fill: 'transparent', border: 'transparent', fontSize: 25, fontWeight: 650 },
  },
  note: {
    width: 300,
    height: 170,
    style: { fill: 'var(--bg-raised)', border: 'var(--border)', radius: 10, fontSize: 14 },
  },
  definition: {
    width: 300,
    height: 170,
    label: 'DEFINITION',
    style: {
      fill: 'var(--accent-softer)',
      border: 'var(--accent-soft)',
      radius: 10,
      fontSize: 14,
    },
  },
  important: {
    width: 300,
    height: 165,
    label: 'IMPORTANT',
    style: {
      fill: 'var(--warning-soft)',
      border: 'var(--warning)',
      radius: 10,
      fontSize: 14,
    },
  },
  example: {
    width: 320,
    height: 185,
    label: 'EXAMPLE',
    style: { fill: 'var(--info-soft)', border: 'var(--info)', radius: 10, fontSize: 14 },
  },
  question: {
    width: 300,
    height: 160,
    label: 'QUESTION',
    style: {
      fill: 'var(--bg-raised)',
      border: 'var(--border-strong)',
      radius: 10,
      fontSize: 14,
    },
  },
  formula: {
    width: 280,
    height: 92,
    style: {
      fill: 'var(--bg-inset)',
      border: 'var(--border-soft)',
      radius: 8,
      fontFamily: 'var(--font-mono)',
      fontSize: 15,
    },
  },
  checklist: {
    width: 300,
    height: 190,
    style: { fill: 'var(--bg-raised)', border: 'var(--border)', radius: 10, fontSize: 14 },
  },
  image: {
    width: 320,
    height: 220,
    style: { fill: 'transparent', border: 'var(--border)', radius: 8 },
  },
  shape: {
    width: 220,
    height: 140,
    style: {
      fill: 'var(--accent-softer)',
      border: 'var(--border-strong)',
      radius: 12,
      fontSize: 14,
      align: 'center',
      shape: 'rounded',
    },
  },
};

export const NODE_KIND_LABEL: Record<CanvasNodeKind, string> = {
  text: 'Text',
  heading: 'Heading',
  note: 'Note card',
  definition: 'Definition',
  important: 'Important',
  example: 'Example',
  question: 'Question',
  formula: 'Formula',
  checklist: 'Checklist',
  image: 'Image',
  shape: 'Shape',
};

export const SHAPE_OPTIONS: { value: ShapeKind; label: string }[] = [
  { value: 'rectangle', label: 'Rectangle' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'ellipse', label: 'Ellipse' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'triangle', label: 'Triangle' },
];

export const defaultViewport = (): CanvasState['viewport'] => ({ x: 80, y: 64, zoom: 1 });

export const emptyCanvas = (): CanvasState => ({
  nodes: [],
  connectors: [],
  groups: [],
  viewport: defaultViewport(),
});

export const createNode = (
  kind: CanvasNodeKind,
  x: number,
  y: number,
  patch: Partial<CanvasNode> = {},
): CanvasNode => {
  const base = DEFAULTS[kind] ?? DEFAULTS.note;
  return {
    id: uid(),
    kind,
    x: Math.round(x),
    y: Math.round(y),
    width: base.width,
    height: base.height,
    text: '',
    label: base.label,
    style: { ...base.style },
    z: patch.z ?? Date.now() % 100000,
    ...patch,
  };
};

export const createConnector = (
  from: ConnectorEnd,
  to: ConnectorEnd,
  patch: Partial<CanvasConnector> = {},
): CanvasConnector => ({
  id: uid(),
  from,
  to,
  route: 'straight',
  arrow: 'end',
  ...patch,
});

export const nodePlainText = (node: CanvasNode): string => {
  if (node.kind === 'checklist') {
    return (node.items ?? []).map((item) => `${item.done ? '[x]' : '[ ]'} ${item.text}`).join('\n');
  }
  if (node.kind === 'image') return node.image?.alt ?? '';
  if (node.kind === 'formula') return node.text;
  return stripHtml(node.text);
};

export const canvasWordCount = (canvas: CanvasState | undefined): number => {
  if (!canvas) return 0;
  return canvas.nodes.reduce((total, node) => {
    const text = nodePlainText(node).trim();
    if (!text) return total;
    return total + text.split(/\s+/).filter(Boolean).length;
  }, 0);
};

/* ------------------------------------------------------------------ */
/* Legacy block pages -> canvas                                        */
/* ------------------------------------------------------------------ */

const tableToHtml = (block: Block): string => {
  const rows = block.table?.rows ?? [];
  if (!rows.length) return '';
  const head = block.table?.header ? rows[0] : null;
  const body = block.table?.header ? rows.slice(1) : rows;
  return `<table class="cv-table">${
    head ? `<thead><tr>${head.map((cell) => `<th>${cell || '&nbsp;'}</th>`).join('')}</tr></thead>` : ''
  }<tbody>${body
    .map((row) => `<tr>${row.map((cell) => `<td>${cell || '&nbsp;'}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
};

const blockToNode = (block: Block, x: number, y: number): CanvasNode | null => {
  const textLength = stripHtml(block.text).length;
  switch (block.type) {
    case 'divider':
      return null;
    case 'heading1':
      return createNode('heading', x, y, {
        text: block.text,
        width: 560,
        height: 60,
        style: { ...DEFAULTS.heading.style, fontSize: 28 },
      });
    case 'heading2':
      return createNode('heading', x, y, {
        text: block.text,
        width: 540,
        height: 46,
        style: { ...DEFAULTS.heading.style, fontSize: 21 },
      });
    case 'heading3':
      return createNode('heading', x, y, {
        text: block.text,
        width: 520,
        height: 40,
        style: { ...DEFAULTS.heading.style, fontSize: 17 },
      });
    case 'checklist':
      return createNode('checklist', x, y, {
        width: 460,
        height: 44,
        items: [{ id: uid(), text: stripHtml(block.text), done: Boolean(block.checked) }],
      });
    case 'image':
      return createNode('image', x, y, {
        width: 360,
        height: 240,
        image: { attachmentId: block.image?.attachmentId, alt: block.image?.alt ?? '' },
      });
    case 'table':
      return createNode('note', x, y, {
        text: tableToHtml(block),
        width: 560,
        height: Math.max(120, ((block.table?.rows.length ?? 2) + 0.5) * 38),
        style: { ...DEFAULTS.note.style, fill: 'var(--bg-raised)' },
      });
    case 'math':
      return createNode('formula', x, y, { text: block.text, width: 420, height: 88 });
    case 'code':
      return createNode('formula', x, y, {
        text: escapeHtml(block.text),
        width: 480,
        height: Math.max(88, (block.text.split('\n').length + 1) * 22),
      });
    case 'quote':
      return createNode('note', x, y, {
        text: `<em>${block.text}</em>`,
        width: 500,
        height: Math.max(90, Math.ceil(textLength / 54) * 24 + 44),
        style: {
          ...DEFAULTS.note.style,
          fill: 'transparent',
          border: 'transparent',
          fontSize: 15,
          fontFamily: 'var(--font-reading)',
        },
      });
    case 'callout':
      return createNode('important', x, y, {
        text: block.text,
        width: 500,
        height: Math.max(120, Math.ceil(textLength / 52) * 24 + 70),
        label: 'NOTE',
      });
    case 'bullet':
    case 'numbered':
      return createNode('text', x, y, {
        text: `<span class="cv-marker">${block.type === 'bullet' ? '•' : '1.'}</span> ${block.text}`,
        width: 540,
        height: Math.max(34, Math.ceil(textLength / 60) * 24 + 20),
      });
    default:
      return createNode('text', x, y, {
        text: block.text,
        width: 560,
        height: Math.max(36, Math.ceil(textLength / 62) * 25 + 22),
      });
  }
};

export const canvasFromBlocks = (page: NotePage): CanvasState => {
  const nodes: CanvasNode[] = [];
  let y = 72;
  page.blocks.forEach((block) => {
    const node = blockToNode(block, 88, y);
    if (!node) return;
    nodes.push(node);
    y += node.height + 18;
  });
  return {
    nodes,
    connectors: [],
    groups: [],
    viewport: defaultViewport(),
  };
};

/** Guarantees every page has a canvas (used when loading older data). */
export const ensureCanvas = (page: NotePage): NotePage =>
  page.canvas ? page : { ...page, canvas: canvasFromBlocks(page) };

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

export interface Point {
  x: number;
  y: number;
}

export type NodeSide = 'left' | 'right' | 'top' | 'bottom';

export const nodeAnchor = (node: CanvasNode, side: NodeSide): Point => {
  switch (side) {
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    default:
      return { x: node.x + node.width / 2, y: node.y + node.height };
  }
};

export interface CanvasBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const canvasBounds = (canvas: CanvasState, pad = 48): CanvasBounds => {
  if (!canvas.nodes.length) return { x: 0, y: 0, width: pad * 2, height: pad * 2 };
  const minX = Math.min(...canvas.nodes.map((node) => node.x));
  const minY = Math.min(...canvas.nodes.map((node) => node.y));
  const maxX = Math.max(...canvas.nodes.map((node) => node.x + node.width));
  const maxY = Math.max(...canvas.nodes.map((node) => node.y + node.height));
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
};

const sideVector = (side: NodeSide): Point => {
  switch (side) {
    case 'left':
      return { x: -1, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
    case 'top':
      return { x: 0, y: -1 };
    default:
      return { x: 0, y: 1 };
  }
};

const pickSides = (a: CanvasNode, b: CanvasNode): [NodeSide, NodeSide] => {
  const dx = b.x + b.width / 2 - (a.x + a.width / 2);
  const dy = b.y + b.height / 2 - (a.y + a.height / 2);
  if (Math.abs(dx) >= Math.abs(dy) * 0.85) {
    return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  }
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
};

const sideTowards = (node: CanvasNode, point: Point): NodeSide => {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;
  if (Math.abs(dx / (node.width || 1)) >= Math.abs(dy / (node.height || 1))) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'bottom' : 'top';
};

export interface ConnectorGeometry {
  start: Point;
  end: Point;
  path: string;
  arrowStart?: string;
  arrowEnd?: string;
  mid: Point;
}

const arrowHead = (tip: Point, from: Point, size = 9): string => {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const a1 = angle + Math.PI * 0.84;
  const a2 = angle - Math.PI * 0.84;
  return `M ${tip.x} ${tip.y} L ${tip.x + Math.cos(a1) * size} ${tip.y + Math.sin(a1) * size} L ${
    tip.x + Math.cos(a2) * size
  } ${tip.y + Math.sin(a2) * size} Z`;
};

const bezierPoint = (p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point => {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
  };
};

const resolveEnd = (
  end: ConnectorEnd,
  nodes: Map<string, CanvasNode>,
): { point: Point; node?: CanvasNode } | null => {
  if (end.nodeId) {
    const node = nodes.get(end.nodeId);
    if (node) return { point: { x: node.x + node.width / 2, y: node.y + node.height / 2 }, node };
  }
  if (typeof end.x === 'number' && typeof end.y === 'number') {
    return { point: { x: end.x, y: end.y } };
  }
  return null;
};

export const connectorGeometry = (
  canvas: CanvasState,
  connector: CanvasConnector,
): ConnectorGeometry | null => {
  const nodes = new Map(canvas.nodes.map((node) => [node.id, node]));
  const from = resolveEnd(connector.from, nodes);
  const to = resolveEnd(connector.to, nodes);
  if (!from || !to) return null;

  let startSide: NodeSide | null = null;
  let endSide: NodeSide | null = null;

  if (from.node && to.node) {
    [startSide, endSide] = pickSides(from.node, to.node);
  } else if (from.node) {
    startSide = sideTowards(from.node, to.point);
  } else if (to.node) {
    endSide = sideTowards(to.node, from.point);
  }

  const start = from.node && startSide ? nodeAnchor(from.node, startSide) : from.point;
  const end = to.node && endSide ? nodeAnchor(to.node, endSide) : to.point;

  const startDir = startSide ? sideVector(startSide) : { x: end.x - start.x, y: end.y - start.y };
  const endDir = endSide ? sideVector(endSide) : { x: start.x - end.x, y: start.y - end.y };
  const length = Math.hypot(end.x - start.x, end.y - start.y);

  if (connector.route === 'curved') {
    const offset = clamp(length * 0.4, 54, 240);
    const c1 = { x: start.x + startDir.x * offset, y: start.y + startDir.y * offset };
    const c2 = { x: end.x + endDir.x * offset, y: end.y + endDir.y * offset };
    return {
      start,
      end,
      path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
      arrowStart: arrowHead(start, c1),
      arrowEnd: arrowHead(end, c2),
      mid: bezierPoint(start, c1, c2, end, 0.5),
    };
  }

  if (connector.route === 'elbow') {
    const horizontalFirst = Math.abs(startDir.x) >= Math.abs(startDir.y);
    const points: Point[] = horizontalFirst
      ? [
          start,
          { x: (start.x + end.x) / 2, y: start.y },
          { x: (start.x + end.x) / 2, y: end.y },
          end,
        ]
      : [
          start,
          { x: start.x, y: (start.y + end.y) / 2 },
          { x: end.x, y: (start.y + end.y) / 2 },
          end,
        ];
    const path = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ');
    return {
      start,
      end,
      path,
      arrowStart: arrowHead(start, points[1]),
      arrowEnd: arrowHead(end, points[points.length - 2]),
      mid: { x: (points[1].x + points[2].x) / 2, y: (points[1].y + points[2].y) / 2 },
    };
  }

  return {
    start,
    end,
    path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
    arrowStart: arrowHead(start, end),
    arrowEnd: arrowHead(end, start),
    mid: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
  };
};

/* ------------------------------------------------------------------ */
/* Mind map helpers                                                    */
/* ------------------------------------------------------------------ */

export const connectNodes = (
  canvas: CanvasState,
  fromId: string,
  toId: string,
  patch: Partial<CanvasConnector> = {},
): CanvasState => {
  if (fromId === toId) return canvas;
  const exists = canvas.connectors.some(
    (connector) => connector.from.nodeId === fromId && connector.to.nodeId === toId,
  );
  if (exists) return canvas;
  return {
    ...canvas,
    connectors: [
      ...canvas.connectors,
      createConnector({ nodeId: fromId }, { nodeId: toId }, patch),
    ],
  };
};

const nextZ = (canvas: CanvasState): number =>
  canvas.nodes.reduce((max, node) => Math.max(max, node.z), 0) + 1;

export const addConnectedNode = (
  canvas: CanvasState,
  parentId: string,
  kind: CanvasNodeKind = 'note',
  text = '',
): { canvas: CanvasState; nodeId: string } => {
  const parent = canvas.nodes.find((node) => node.id === parentId);
  if (!parent) {
    const node = createNode(kind, 80, 80, { text, z: nextZ(canvas) });
    return { canvas: { ...canvas, nodes: [...canvas.nodes, node] }, nodeId: node.id };
  }
  const siblings = canvas.connectors.filter((connector) => connector.from.nodeId === parentId);
  const offset = siblings.length * 130;
  const node = createNode(kind, parent.x + parent.width + 120, parent.y + offset - 40, {
    text,
    z: nextZ(canvas),
  });
  return {
    canvas: connectNodes(
      { ...canvas, nodes: [...canvas.nodes, node] },
      parentId,
      node.id,
    ),
    nodeId: node.id,
  };
};

export const addSiblingNode = (
  canvas: CanvasState,
  nodeId: string,
): { canvas: CanvasState; nodeId: string } => {
  const node = canvas.nodes.find((item) => item.id === nodeId);
  const incoming = canvas.connectors.find((connector) => connector.to.nodeId === nodeId);
  if (!node) return addConnectedNode(canvas, nodeId);
  const sibling = createNode('note', node.x, node.y + node.height + 40, {
    text: '',
    z: nextZ(canvas),
  });
  const nextCanvas: CanvasState = { ...canvas, nodes: [...canvas.nodes, sibling] };
  if (incoming?.from.nodeId) {
    return {
      canvas: connectNodes(nextCanvas, incoming.from.nodeId, sibling.id),
      nodeId: sibling.id,
    };
  }
  return { canvas: nextCanvas, nodeId: sibling.id };
};

export const addParentNode = (
  canvas: CanvasState,
  nodeId: string,
): { canvas: CanvasState; nodeId: string } => {
  const node = canvas.nodes.find((item) => item.id === nodeId);
  if (!node) return addConnectedNode(canvas, nodeId);
  const parent = createNode('note', node.x - 340, node.y, { text: '', z: nextZ(canvas) });
  const withoutIncoming = canvas.connectors.filter((connector) => connector.to.nodeId !== nodeId);
  let next: CanvasState = {
    ...canvas,
    nodes: [...canvas.nodes, parent],
    connectors: withoutIncoming,
  };
  next = connectNodes(next, parent.id, nodeId);
  canvas.connectors
    .filter((connector) => connector.to.nodeId === nodeId && connector.from.nodeId)
    .forEach((connector) => {
      next = connectNodes(next, connector.from.nodeId!, parent.id);
    });
  return { canvas: next, nodeId: parent.id };
};

export const createMindMap = (centerText = 'Central topic'): { canvas: CanvasState; nodeId: string } => {
  const center = createNode('note', 420, 280, {
    text: escapeHtml(centerText),
    width: 220,
    height: 76,
    style: {
      fill: 'var(--accent-soft)',
      border: 'var(--accent)',
      radius: 12,
      fontSize: 16,
      fontWeight: 600,
      align: 'center',
    },
  });
  const branches = ['Branch 1', 'Branch 2', 'Branch 3'].map((label, index) =>
    createNode('note', 760, 160 + index * 130, {
      text: escapeHtml(label),
      width: 210,
      height: 84,
      z: center.z + index + 1,
    }),
  );
  let canvas: CanvasState = {
    nodes: [center, ...branches],
    connectors: [],
    groups: [],
    viewport: defaultViewport(),
  };
  branches.forEach((branch) => {
    canvas = connectNodes(canvas, center.id, branch.id);
  });
  return { canvas, nodeId: center.id };
};

/** Optional auto-layout: arranges the connected graph as a left-to-right tree. */
export const autoLayoutTree = (canvas: CanvasState): CanvasState => {
  if (!canvas.nodes.length) return canvas;
  const byId = new Map(canvas.nodes.map((node) => [node.id, node]));
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  canvas.connectors.forEach((connector) => {
    const from = connector.from.nodeId;
    const to = connector.to.nodeId;
    if (!from || !to || !byId.has(from) || !byId.has(to) || from === to) return;
    const list = children.get(from) ?? [];
    if (!list.includes(to)) list.push(to);
    children.set(from, list);
    hasParent.add(to);
  });

  const roots = canvas.nodes.filter((node) => !hasParent.has(node.id));
  const originX = Math.min(...canvas.nodes.map((node) => node.x));
  const originY = Math.min(...canvas.nodes.map((node) => node.y));
  const columnWidth = 360;
  const rowHeight = 120;
  const positions = new Map<string, Point>();
  const depthCursor = new Map<number, number>();
  const visited = new Set<string>();

  const place = (id: string, depth: number): void => {
    if (visited.has(id)) return;
    visited.add(id);
    const node = byId.get(id);
    if (!node) return;
    const kids = (children.get(id) ?? []).filter((child) => !visited.has(child));
    kids.forEach((child) => place(child, depth + 1));
    const index = depthCursor.get(depth) ?? 0;
    depthCursor.set(depth, index + 1);
    const childPoints = kids
      .map((child) => positions.get(child))
      .filter((point): point is Point => Boolean(point));
    const center = childPoints.length
      ? childPoints.reduce((sum, point) => sum + point.y, 0) / childPoints.length
      : originY + index * rowHeight;
    const y = childPoints.length ? center : originY + index * rowHeight;
    positions.set(id, { x: originX + depth * columnWidth, y: Math.round(y) });
    depthCursor.set(depth, Math.max(index + 1, Math.round((y - originY) / rowHeight) + 1));
  };

  roots.forEach((root) => place(root.id, 0));
  canvas.nodes.forEach((node) => {
    if (!visited.has(node.id)) place(node.id, 0);
  });

  return {
    ...canvas,
    nodes: canvas.nodes.map((node) => {
      const point = positions.get(node.id);
      return point ? { ...node, x: point.x, y: point.y } : node;
    }),
  };
};

/* ------------------------------------------------------------------ */
/* Reading order (MiniNote + text exports)                             */
/* ------------------------------------------------------------------ */

export const readableOrder = (nodes: CanvasNode[]): CanvasNode[] =>
  [...nodes].sort((a, b) => {
    const rowA = Math.round(a.y / 140);
    const rowB = Math.round(b.y / 140);
    if (rowA !== rowB) return rowA - rowB;
    return a.x - b.x;
  });

export const canvasConnections = (
  canvas: CanvasState,
): { from: string; to: string; label?: string }[] => {
  const byId = new Map(canvas.nodes.map((node) => [node.id, node]));
  const result: { from: string; to: string; label?: string }[] = [];
  canvas.connectors.forEach((connector) => {
    const from = connector.from.nodeId ? byId.get(connector.from.nodeId) : undefined;
    const to = connector.to.nodeId ? byId.get(connector.to.nodeId) : undefined;
    if (!from || !to) return;
    result.push({
      from: nodePlainText(from).split('\n')[0] || NODE_KIND_LABEL[from.kind],
      to: nodePlainText(to).split('\n')[0] || NODE_KIND_LABEL[to.kind],
      label: connector.label,
    });
  });
  return result;
};

export const routeLabel = (route: ConnectorRoute): string =>
  route === 'curved' ? 'Curved' : route === 'elbow' ? 'Elbow' : 'Straight';

/** Changes a node's kind while keeping its position, text and size. */
export const changeNodeKind = (node: CanvasNode, kind: CanvasNodeKind): CanvasNode => {
  if (kind === 'checklist') {
    const lines = nodePlainText(node)
      .split('\n')
      .map((line) => line.replace(/^\[[ x]\]\s*/i, '').trim())
      .filter(Boolean);
    return {
      ...node,
      kind,
      label: undefined,
      items: (lines.length ? lines : ['']).map((text) => ({ id: uid(), text, done: false })),
      height: Math.max(node.height, 48 + (lines.length || 1) * 30),
    };
  }
  if (node.kind === 'checklist') {
    const html = (node.items ?? [])
      .map((item) => `<div>${item.done ? '✓' : '○'} ${item.text}</div>`)
      .join('');
    return { ...node, kind, items: undefined, text: html, label: undefined };
  }
  return { ...node, kind, label: undefined };
};
