/**
 * Hafez — VSnote canvas editor.
 *
 * A lightweight infinite board: pan, zoom, select, move, resize, connect,
 * group and edit nodes. No canvas library — plain DOM + SVG so Hafez stays
 * small and every object remains real, editable and exportable HTML.
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Icon, type IconName } from './Icon';
import { MenuItem } from './ui';
import type {
  CanvasConnector,
  CanvasNode,
  CanvasNodeKind,
  CanvasNodeStyle,
  CanvasState,
  CanvasViewport,
} from '../lib/types';
import {
  GRID,
  canvasBounds,
  defaultViewport,
  connectorGeometry,
  createConnector,
  createMindMap,
  createNode,
  nodePlainText,
  changeNodeKind,
} from '../lib/canvas';
import { storeAttachment, useAssetUrl } from '../lib/assets';
import { cn, clamp, uid } from '../lib/utils';

export type CanvasTool =
  | 'select'
  | 'hand'
  | 'text'
  | 'heading'
  | 'note'
  | 'sticky'
  | 'definition'
  | 'important'
  | 'example'
  | 'question'
  | 'checklist'
  | 'formula'
  | 'image'
  | 'shape'
  | 'connect'
  | 'mindmap';

export const CANVAS_TOOLS: { id: CanvasTool; icon: IconName; label: string; group: number }[] = [
  { id: 'select', icon: 'pointer', label: 'Select  (V)', group: 0 },
  { id: 'hand', icon: 'hand', label: 'Pan  (H or hold Space)', group: 0 },
  { id: 'text', icon: 'font', label: 'Text', group: 1 },
  { id: 'heading', icon: 'heading', label: 'Heading', group: 1 },
  { id: 'note', icon: 'note', label: 'Note card', group: 1 },
  { id: 'sticky', icon: 'sticky', label: 'Sticky note', group: 1 },
  { id: 'definition', icon: 'book', label: 'Definition card', group: 2 },
  { id: 'important', icon: 'warning', label: 'Important card', group: 2 },
  { id: 'example', icon: 'target', label: 'Example card', group: 2 },
  { id: 'question', icon: 'brain', label: 'Question card', group: 2 },
  { id: 'formula', icon: 'code', label: 'Formula', group: 3 },
  { id: 'checklist', icon: 'checklist', label: 'Checklist', group: 3 },
  { id: 'shape', icon: 'shape', label: 'Shape', group: 4 },
  { id: 'image', icon: 'image', label: 'Image', group: 4 },
  { id: 'connect', icon: 'link', label: 'Connect  (C)', group: 5 },
  { id: 'mindmap', icon: 'grid', label: 'New mind map', group: 5 },
];

export interface CanvasEditorHandle {
  fit: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  focusNode: (id: string) => void;
  undo: () => void;
  redo: () => void;
  addNode: (kind: CanvasNodeKind) => void;
  selectAll: () => void;
}

interface CanvasEditorProps {
  pageId: string;
  canvas: CanvasState;
  onChange: (updater: (canvas: CanvasState) => CanvasState) => void;
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  selectedConnectorId: string | null;
  onSelectConnector: (id: string | null) => void;
  tool: CanvasTool;
  onToolChange: (tool: CanvasTool) => void;
  searchQuery?: string;
}

interface Point {
  x: number;
  y: number;
}

type DragState =
  | { mode: 'move'; pointerId: number; start: Point; origin: Map<string, Point> }
  | {
      mode: 'crop';
      pointerId: number;
      nodeId: string;
      start: { clientX: number; clientY: number };
      crop: { zoom: number; x: number; y: number };
    }
  | {
      mode: 'resize';
      pointerId: number;
      start: Point;
      dir: string;
      rect: { x: number; y: number; width: number; height: number };
      nodeId: string;
    }
  | { mode: 'marquee'; pointerId: number; start: Point; additive: boolean; base: string[] }
  | { mode: 'pan'; pointerId: number; clientX: number; clientY: number; startView: CanvasViewport }
  | { mode: 'connect'; pointerId: number; fromId: string }
  | { mode: 'endpoint'; pointerId: number; connectorId: string; end: 'from' | 'to' };

const HANDLE_DIRS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;

// The board is unbounded: very large notes must still be able to fit the view.
const MIN_ZOOM = 0.02;
const MAX_ZOOM = 2.5;

const pictureCrop = (node: CanvasNode): { zoom: number; x: number; y: number } =>
  node.image?.crop ?? { zoom: 1, x: 0, y: 0 };

/** Scale needed so a picture rotated inside a card still covers the frame. */
const rotationCover = (rotation: number, width: number, height: number): number => {
  const radians = (rotation * Math.PI) / 180;
  if (rotation % 180 === 0) return 1;
  // Quarter turns swap the picture's extents; any other angle gets a
  // conservative diagonal factor.
  if (rotation % 90 === 0) return Math.max(width / Math.max(1, height), height / Math.max(1, width));
  return Math.max(1, Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)));
};

/** Framing of the picture inside its card: pan, crop zoom and rotation. */
const pictureStyle = (node: CanvasNode): CSSProperties => {
  const crop = pictureCrop(node);
  const rotation = node.image?.rotation ?? 0;
  const cover = rotationCover(rotation, node.width, node.height);
  return {
    transform: `translate(${crop.x}%, ${crop.y}%) scale(${(crop.zoom * cover).toFixed(
      4,
    )}) rotate(${rotation}deg)`,
  };
};

const isTypingTarget = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null;
  if (!element) return false;
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable;
};

const kindForTool = (tool: CanvasTool): CanvasNodeKind => {
  switch (tool) {
    case 'heading':
      return 'heading';
    case 'note':
    case 'sticky':
      return 'note';
    case 'definition':
      return 'definition';
    case 'important':
      return 'important';
    case 'example':
      return 'example';
    case 'question':
      return 'question';
    case 'formula':
      return 'formula';
    case 'checklist':
      return 'checklist';
    case 'shape':
      return 'shape';
    case 'image':
      return 'image';
    default:
      return 'text';
  }
};

const nodeSurfaceStyle = (node: CanvasNode): CSSProperties => {
  const style: CanvasNodeStyle = node.style ?? {};
  const css: CSSProperties = {
    background: style.fill,
    borderColor: style.border,
    color: style.color,
    fontSize: style.fontSize ? `${style.fontSize}px` : undefined,
    fontWeight: style.fontWeight,
    fontFamily: style.fontFamily,
    textAlign: style.align,
    borderRadius: style.radius !== undefined ? `${style.radius}px` : undefined,
    borderStyle: style.dashed ? 'dashed' : undefined,
  };
  if (node.kind === 'shape') {
    const shape = style.shape ?? 'rounded';
    if (shape === 'ellipse') css.borderRadius = '50%';
    if (shape === 'rectangle') css.borderRadius = '2px';
    if (shape === 'diamond') css.clipPath = 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)';
    if (shape === 'triangle') css.clipPath = 'polygon(50% 0, 100% 100%, 0 100%)';
  }
  return css;
};

const connectorColor = (connector: CanvasConnector): string => {
  if (!connector.color || connector.color === 'accent') return 'var(--accent)';
  if (connector.color === 'muted') return 'var(--text-muted)';
  return connector.color;
};

const connectorStroke = (connector: CanvasConnector): CSSProperties => ({
  stroke: connectorColor(connector),
  strokeDasharray: connector.dashed ? '6 5' : undefined,
});

/* ------------------------------------------------------------------ */
/* Inline editing primitives                                           */
/* ------------------------------------------------------------------ */

const EditableText = ({
  html,
  className,
  placeholder,
  plain,
  onChange,
  onBlur,
}: {
  html: string;
  className?: string;
  placeholder: string;
  plain?: boolean;
  onChange: (value: string) => void;
  onBlur: () => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (element.innerHTML !== html) element.innerHTML = html;
  }, [html]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      className={cn('cv-editable', className)}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline
      dir="auto"
      spellCheck
      data-placeholder={placeholder}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onInput={(event) => onChange(plain ? event.currentTarget.textContent ?? '' : event.currentTarget.innerHTML)}
      onBlur={onBlur}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
};

/* ------------------------------------------------------------------ */
/* Node content                                                        */
/* ------------------------------------------------------------------ */

interface NodeContentProps {
  node: CanvasNode;
  editing: boolean;
  onText: (value: string) => void;
  onBlur: () => void;
  onToggleItem: (itemId: string) => void;
  onItemText: (itemId: string, value: string) => void;
  onAddItem: () => void;
}

const NodeContent = ({
  node,
  editing,
  onText,
  onBlur,
  onToggleItem,
  onItemText,
  onAddItem,
}: NodeContentProps) => {
  const imageUrl = useAssetUrl(node.image?.attachmentId);

  if (node.kind === 'image') {
    return (
      <div className="cv-node__media">
        {imageUrl ? (
          <img
            className="cv-node__img"
            src={imageUrl}
            alt={node.image?.alt ?? ''}
            draggable={false}
            style={pictureStyle(node)}
          />
        ) : (
          <span className="cv-node__media-empty">
            <Icon name="image" size={18} />
            {node.image?.alt || 'Image'}
          </span>
        )}
      </div>
    );
  }

  if (node.kind === 'checklist') {
    return (
      <div className="cv-node__body cv-node__body--checklist">
        {node.label ? <span className="cv-node__label">{node.label}</span> : null}
        {(node.items ?? []).map((item) => (
          <div key={item.id} className={cn('cv-check', item.done && 'is-done')}>
            <button
              type="button"
              className="cv-check__box"
              aria-label={item.done ? 'Mark item undone' : 'Mark item done'}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => onToggleItem(item.id)}
            >
              {item.done ? <Icon name="check" size={11} /> : null}
            </button>
            {editing ? (
              <span
                className="cv-check__text"
                contentEditable
                suppressContentEditableWarning
                dir="auto"
                onPointerDown={(event) => event.stopPropagation()}
                onInput={(event) => onItemText(item.id, event.currentTarget.textContent ?? '')}
                onKeyDown={(event) => event.stopPropagation()}
              >
                {item.text}
              </span>
            ) : (
              <span className="cv-check__text">{item.text}</span>
            )}
          </div>
        ))}
        {editing ? (
          <button
            type="button"
            className="cv-check__add"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onAddItem}
          >
            + Add item
          </button>
        ) : null}
      </div>
    );
  }

  const textClass = cn('cv-node__text', node.kind === 'formula' && 'cv-node__text--mono');
  return (
    <div className="cv-node__body">
      {node.label ? <span className="cv-node__label">{node.label}</span> : null}
      {editing ? (
        <EditableText
          html={node.text}
          className={textClass}
          placeholder={
            node.kind === 'formula'
              ? 'Type a formula…'
              : node.kind === 'heading'
                ? 'Heading'
                : 'Type something…'
          }
          plain={node.kind === 'formula'}
          onChange={onText}
          onBlur={onBlur}
        />
      ) : node.text ? (
        <div className={textClass} dangerouslySetInnerHTML={{ __html: node.text }} />
      ) : (
        <span className="cv-node__placeholder">
          {node.kind === 'heading' ? 'Heading' : node.kind === 'formula' ? 'Formula' : 'Double-click to write'}
        </span>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Minimap                                                             */
/* ------------------------------------------------------------------ */

const Minimap = ({
  canvas,
  view,
  hostWidth,
  hostHeight,
  onJump,
}: {
  canvas: CanvasState;
  view: CanvasViewport;
  hostWidth: number;
  hostHeight: number;
  onJump: (point: Point) => void;
}) => {
  const bounds = useMemo(() => canvasBounds(canvas, 120), [canvas]);
  const width = 168;
  const height = 104;
  const scale = Math.min(width / bounds.width, height / bounds.height);
  const offsetX = (width - bounds.width * scale) / 2;
  const offsetY = (height - bounds.height * scale) / 2;
  const toMini = (x: number, y: number) => ({
    x: (x - bounds.x) * scale + offsetX,
    y: (y - bounds.y) * scale + offsetY,
  });
  const viewOrigin = toMini(-view.x / view.zoom, -view.y / view.zoom);

  return (
    <div
      className="cv-minimap"
      role="img"
      aria-label="Canvas minimap"
      onPointerDown={(event) => {
        event.stopPropagation();
        const box = event.currentTarget.getBoundingClientRect();
        const localX = event.clientX - box.left - offsetX;
        const localY = event.clientY - box.top - offsetY;
        onJump({ x: bounds.x + localX / scale, y: bounds.y + localY / scale });
      }}
    >
      <svg width={width} height={height}>
        {canvas.nodes.map((node) => {
          const point = toMini(node.x, node.y);
          return (
            <rect
              key={node.id}
              x={point.x}
              y={point.y}
              width={Math.max(2, node.width * scale)}
              height={Math.max(2, node.height * scale)}
              rx={1.5}
              className="cv-minimap__node"
            />
          );
        })}
        <rect
          x={viewOrigin.x}
          y={viewOrigin.y}
          width={Math.max(6, ((hostWidth || 640) / view.zoom) * scale)}
          height={Math.max(6, ((hostHeight || 420) / view.zoom) * scale)}
          className="cv-minimap__view"
        />
      </svg>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

export const CanvasEditor = forwardRef<CanvasEditorHandle, CanvasEditorProps>(
  (
    {
      pageId,
      canvas,
      onChange,
      selectedIds,
      onSelectionChange,
      selectedConnectorId,
      onSelectConnector,
      tool,
      onToolChange,
      searchQuery,
    },
    ref,
  ) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const [view, setView] = useState<CanvasViewport>(canvas.viewport);
    const viewRef = useRef<CanvasViewport>(canvas.viewport);
    const canvasRef = useRef(canvas);
    canvasRef.current = canvas;
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const selectionRef = useRef(selectedIds);
    selectionRef.current = selectedIds;
    const toolRef = useRef(tool);
    toolRef.current = tool;

    const [editingId, setEditingId] = useState<string | null>(null);
    const [cropId, setCropId] = useState<string | null>(null);
    const cropIdRef = useRef<string | null>(null);
    cropIdRef.current = cropId;
    const [marquee, setMarquee] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
    const [guides, setGuides] = useState<{ x?: number; y?: number } | null>(null);
    const [connectGhost, setConnectGhost] = useState<Point | null>(null);
    const [connectFrom, setConnectFrom] = useState<string | null>(null);
    const [endpointGhost, setEndpointGhost] = useState<Point | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId?: string } | null>(null);

    useEffect(() => {
      if (cropId && !canvas.nodes.some((node) => node.id === cropId)) setCropId(null);
    }, [canvas.nodes, cropId]);
    const [spaceDown, setSpaceDown] = useState(false);
    const [showMinimap, setShowMinimap] = useState(true);
    const [hostSize, setHostSize] = useState({ width: 0, height: 0 });

    const dragRef = useRef<DragState | null>(null);
    const spaceRef = useRef(false);
    const pendingImagePoint = useRef<Point | null>(null);
    const persistTimer = useRef<number | undefined>(undefined);
    const historyRef = useRef<{ past: CanvasState[]; future: CanvasState[] }>({ past: [], future: [] });
    const clipboardRef = useRef<{ nodes: CanvasNode[]; connectors: CanvasConnector[] } | null>(null);

    /* ---------------- viewport ---------------- */

    const persistView = useCallback((next: CanvasViewport) => {
      if (persistTimer.current) window.clearTimeout(persistTimer.current);
      persistTimer.current = window.setTimeout(() => {
        onChangeRef.current((current) =>
          current.viewport.x === next.x &&
          current.viewport.y === next.y &&
          current.viewport.zoom === next.zoom
            ? current
            : { ...current, viewport: { ...next } },
        );
      }, 220);
    }, []);

    const applyView = useCallback(
      (next: CanvasViewport, persist = true) => {
        viewRef.current = next;
        setView(next);
        if (persist) persistView(next);
      },
      [persistView],
    );

    useEffect(() => {
      const incoming = canvas.viewport;
      const current = viewRef.current;
      if (incoming.x !== current.x || incoming.y !== current.y || incoming.zoom !== current.zoom) {
        viewRef.current = incoming;
        setView(incoming);
      }
    }, [canvas.viewport]);

    useEffect(() => {
      const host = hostRef.current;
      if (!host || typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (rect) setHostSize({ width: rect.width, height: rect.height });
      });
      observer.observe(host);
      return () => observer.disconnect();
    }, []);

    const toWorld = useCallback((clientX: number, clientY: number): Point => {
      const host = hostRef.current;
      if (!host) return { x: 0, y: 0 };
      const rect = host.getBoundingClientRect();
      const v = viewRef.current;
      return {
        x: (clientX - rect.left - v.x) / v.zoom,
        y: (clientY - rect.top - v.y) / v.zoom,
      };
    }, []);

    const centerPoint = useCallback((): Point => {
      const host = hostRef.current;
      if (!host) return { x: 80, y: 80 };
      const rect = host.getBoundingClientRect();
      const v = viewRef.current;
      return {
        x: (rect.width / 2 - v.x) / v.zoom,
        y: (rect.height / 2 - v.y) / v.zoom,
      };
    }, []);

    const zoomAt = useCallback(
      (factor: number, anchor?: Point) => {
        const host = hostRef.current;
        const v = viewRef.current;
        const point = anchor ?? (host
          ? { x: host.clientWidth / 2, y: host.clientHeight / 2 }
          : { x: 0, y: 0 });
        const zoom = clamp(Number((v.zoom * factor).toFixed(3)), MIN_ZOOM, MAX_ZOOM);
        if (zoom === v.zoom) return;
        const k = zoom / v.zoom;
        applyView({
          zoom,
          x: point.x - (point.x - v.x) * k,
          y: point.y - (point.y - v.y) * k,
        });
      },
      [applyView],
    );

    const fitToContent = useCallback(() => {
      const host = hostRef.current;
      if (!host) return;
      const bounds = canvasBounds(canvasRef.current, 64);
      const zoom = clamp(
        Math.min(host.clientWidth / bounds.width, host.clientHeight / bounds.height),
        MIN_ZOOM,
        1.4,
      );
      applyView({
        zoom,
        x: (host.clientWidth - bounds.width * zoom) / 2 - bounds.x * zoom,
        y: (host.clientHeight - bounds.height * zoom) / 2 - bounds.y * zoom,
      });
    }, [applyView]);

    const focusNode = useCallback(
      (id: string) => {
        const host = hostRef.current;
        const node = canvasRef.current.nodes.find((item) => item.id === id);
        if (!host || !node) return;
        const zoom = Math.max(viewRef.current.zoom, 0.85);
        applyView({
          zoom,
          x: host.clientWidth / 2 - (node.x + node.width / 2) * zoom,
          y: host.clientHeight / 2 - (node.y + node.height / 2) * zoom,
        });
        onSelectionChange([id]);
      },
      [applyView, onSelectionChange],
    );

    // New boards open framed on their content instead of showing empty space.
    const framedPageRef = useRef<string | null>(null);
    const nodeCount = canvas.nodes.length;
    useEffect(() => {
      if (framedPageRef.current === pageId) return;
      // Boards come back from IndexedDB asynchronously, so wait for cards before
      // framing: a restored board must not open with its content out of view.
      if (!nodeCount) return;
      // The stage has no size until it is laid out; framing then would clamp the
      // zoom to its minimum. Wait for the first real measurement instead.
      if (hostSize.width < 40 || hostSize.height < 40) return;
      const view = viewRef.current;
      const initial = defaultViewport();
      if (view.x !== initial.x || view.y !== initial.y || view.zoom !== initial.zoom) {
        framedPageRef.current = pageId;
        return;
      }
      // Mark only when the frame actually runs: React re-runs effects in strict
      // mode, and an early cleanup must not consume the one-time framing.
      const frame = requestAnimationFrame(() => {
        framedPageRef.current = pageId;
        fitToContent();
      });
      return () => cancelAnimationFrame(frame);
    }, [pageId, fitToContent, nodeCount, hostSize.width, hostSize.height]);

    /* ---------------- history ---------------- */

    const pushHistory = useCallback(() => {
      const past = historyRef.current.past;
      past.push(canvasRef.current);
      if (past.length > 60) past.shift();
      historyRef.current.future = [];
    }, []);

    const undo = useCallback(() => {
      const entry = historyRef.current.past.pop();
      if (!entry) return;
      historyRef.current.future.push(canvasRef.current);
      setEditingId(null);
      onChangeRef.current(() => entry);
      applyView(entry.viewport, false);
      onSelectionChange([]);
      onSelectConnector(null);
    }, [applyView, onSelectionChange, onSelectConnector]);

    const redo = useCallback(() => {
      const entry = historyRef.current.future.pop();
      if (!entry) return;
      historyRef.current.past.push(canvasRef.current);
      setEditingId(null);
      onChangeRef.current(() => entry);
      applyView(entry.viewport, false);
      onSelectionChange([]);
      onSelectConnector(null);
    }, [applyView, onSelectionChange, onSelectConnector]);

    /* ---------------- node creation ---------------- */

    const nextZ = (current: CanvasState): number =>
      current.nodes.reduce((max, node) => Math.max(max, node.z), 0) + 1;

    const createAt = useCallback(
      (activeTool: CanvasTool, point: Point) => {
        if (activeTool === 'image') {
          pendingImagePoint.current = point;
          imageInputRef.current?.click();
          return;
        }
        if (activeTool === 'mindmap') {
          const created = createMindMap('Central topic');
          const center = created.canvas.nodes.find((node) => node.id === created.nodeId);
          const dx = point.x - (center ? center.x + center.width / 2 : 0);
          const dy = point.y - (center ? center.y + center.height / 2 : 0);
          pushHistory();
          const baseZ = nextZ(canvasRef.current);
          onChangeRef.current((current) => ({
            ...current,
            nodes: [
              ...current.nodes,
              ...created.canvas.nodes.map((node, index) => ({
                ...node,
                x: node.x + dx,
                y: node.y + dy,
                z: baseZ + index,
              })),
            ],
            connectors: [...current.connectors, ...created.canvas.connectors],
          }));
          onSelectionChange([created.nodeId]);
          onToolChange('select');
          return;
        }
        const kind = kindForTool(activeTool);
        const seed: Partial<CanvasNode> = {};
        if (kind === 'checklist') {
          seed.items = [
            { id: uid(), text: 'First item', done: false },
            { id: uid(), text: 'Second item', done: false },
          ];
          seed.height = 120;
          seed.width = 260;
        }
        if (activeTool === 'sticky') {
          seed.style = {
            fill: 'var(--warning-soft)',
            border: 'var(--warning)',
            radius: 6,
            fontSize: 15,
          };
          seed.width = 220;
          seed.height = 160;
        }
        if (kind === 'text') {
          seed.text = '';
          seed.width = 260;
          seed.height = 70;
        }
        const node = createNode(kind, point.x - 100, point.y - 36, {
          ...seed,
          z: nextZ(canvasRef.current),
        });
        pushHistory();
        onChangeRef.current((current) => ({ ...current, nodes: [...current.nodes, node] }));
        onSelectionChange([node.id]);
        onToolChange('select');
        setEditingId(node.id);
      },
      [onSelectionChange, onToolChange, pushHistory],
    );

    const addNodeAtCenter = useCallback(
      (kind: CanvasNodeKind) => {
        const point = centerPoint();
        const toolForKind: CanvasTool =
          kind === 'note' ? 'note' : (kind as CanvasTool);
        createAt(toolForKind, point);
      },
      [centerPoint, createAt],
    );

    const handleImageFiles = useCallback(
      async (file: File, at?: Point) => {
        try {
          const stored = await storeAttachment(file);
          const dimensions = await new Promise<{ width: number; height: number }>((resolve) => {
            const image = new Image();
            const url = URL.createObjectURL(file);
            image.onload = () => {
              resolve({ width: image.naturalWidth || 640, height: image.naturalHeight || 440 });
              URL.revokeObjectURL(url);
            };
            image.onerror = () => {
              resolve({ width: 640, height: 440 });
              URL.revokeObjectURL(url);
            };
            image.src = url;
          });
          // Keep the card the same shape as the picture so it opens uncropped.
          const aspect = dimensions.width / Math.max(1, dimensions.height);
          let width = clamp(Math.round(dimensions.width / 2), 180, 520);
          let height = Math.round(width / aspect);
          if (height > 520) {
            height = 520;
            width = Math.round(height * aspect);
          }
          if (height < 120) {
            height = 120;
            width = Math.round(height * aspect);
          }
          const point = at ?? centerPoint();
          const node = createNode('image', point.x - width / 2, point.y - height / 2, {
            width,
            height,
            image: {
              attachmentId: stored.id,
              alt: file.name,
              rotation: 0,
              crop: { zoom: 1, x: 0, y: 0 },
              lockAspect: true,
            },
            z: nextZ(canvasRef.current),
          });
          pushHistory();
          onChangeRef.current((current) => ({ ...current, nodes: [...current.nodes, node] }));
          onSelectionChange([node.id]);
          onToolChange('select');
        } catch {
          /* storage failure: nothing is added, the user can retry */
        }
      },
      [centerPoint, onSelectionChange, onToolChange, pushHistory],
    );

    /* ---------------- editing helpers ---------------- */

    const beginEdit = useCallback(
      (node: CanvasNode) => {
        if (node.locked || node.kind === 'image') return;
        pushHistory();
        onSelectionChange([node.id]);
        setEditingId(node.id);
      },
      [onSelectionChange, pushHistory],
    );

    const patchNode = useCallback(
      (nodeId: string, patch: Partial<CanvasNode>) => {
        onChangeRef.current((current) => ({
          ...current,
          nodes: current.nodes.map((node) => (node.id === nodeId ? { ...node, ...patch } : node)),
        }));
      },
      [],
    );

    const toggleItem = useCallback(
      (node: CanvasNode, itemId: string) => {
        const items = (node.items ?? []).map((item) =>
          item.id === itemId ? { ...item, done: !item.done } : item,
        );
        pushHistory();
        patchNode(node.id, { items });
      },
      [patchNode, pushHistory],
    );

    const setItemText = useCallback(
      (node: CanvasNode, itemId: string, value: string) => {
        patchNode(node.id, {
          items: (node.items ?? []).map((item) =>
            item.id === itemId ? { ...item, text: value } : item,
          ),
        });
      },
      [patchNode],
    );

    const addItem = useCallback(
      (node: CanvasNode) => {
        patchNode(node.id, {
          items: [...(node.items ?? []), { id: uid(), text: '', done: false }],
          height: node.height + 30,
        });
      },
      [patchNode],
    );

    /* ---------------- selection actions ---------------- */

    const deleteSelection = useCallback(() => {
      const ids = new Set(selectionRef.current);
      const connectorId = selectedConnectorId;
      if (!ids.size && !connectorId) return;
      pushHistory();
      onChangeRef.current((current) => ({
        ...current,
        nodes: current.nodes.filter((node) => !ids.has(node.id) || node.locked),
        connectors: current.connectors.filter(
          (connector) =>
            connector.id !== connectorId &&
            !(connector.from.nodeId && ids.has(connector.from.nodeId)) &&
            !(connector.to.nodeId && ids.has(connector.to.nodeId)),
        ),
      }));
      setEditingId(null);
      onSelectionChange([]);
      onSelectConnector(null);
    }, [onSelectConnector, onSelectionChange, pushHistory, selectedConnectorId]);

    const copySelection = useCallback(() => {
      const ids = new Set(selectionRef.current);
      const nodes = canvasRef.current.nodes
        .filter((node) => ids.has(node.id))
        .map((node) => ({ ...node }));
      if (!nodes.length) return;
      const connectors = canvasRef.current.connectors
        .filter(
          (connector) =>
            connector.from.nodeId &&
            connector.to.nodeId &&
            ids.has(connector.from.nodeId) &&
            ids.has(connector.to.nodeId),
        )
        .map((connector) => ({ ...connector }));
      clipboardRef.current = { nodes, connectors };
    }, []);

    const pasteClipboard = useCallback(
      (at?: Point) => {
        const clip = clipboardRef.current;
        if (!clip || !clip.nodes.length) return;
        const target = at ?? centerPoint();
        const minX = Math.min(...clip.nodes.map((node) => node.x));
        const minY = Math.min(...clip.nodes.map((node) => node.y));
        const idMap = new Map<string, string>();
        const baseZ = nextZ(canvasRef.current);
        const nodes = clip.nodes.map((node, index) => {
          const id = uid();
          idMap.set(node.id, id);
          return {
            ...node,
            id,
            x: Math.round(node.x - minX + target.x),
            y: Math.round(node.y - minY + target.y),
            z: baseZ + index,
          };
        });
        const connectors = clip.connectors.map((connector) => ({
          ...connector,
          id: uid(),
          from: {
            ...connector.from,
            nodeId: connector.from.nodeId ? idMap.get(connector.from.nodeId) : undefined,
          },
          to: {
            ...connector.to,
            nodeId: connector.to.nodeId ? idMap.get(connector.to.nodeId) : undefined,
          },
        }));
        pushHistory();
        onChangeRef.current((current) => ({
          ...current,
          nodes: [...current.nodes, ...nodes],
          connectors: [...current.connectors, ...connectors],
        }));
        onSelectionChange(nodes.map((node) => node.id));
      },
      [centerPoint, onSelectionChange, pushHistory],
    );

    const duplicateSelection = useCallback(() => {
      copySelection();
      pasteClipboard({ x: centerPoint().x + 24, y: centerPoint().y + 24 });
    }, [centerPoint, copySelection, pasteClipboard]);

    const selectAll = useCallback(() => {
      onSelectionChange(canvasRef.current.nodes.map((node) => node.id));
    }, [onSelectionChange]);

    const groupSelection = useCallback(() => {
      const ids = new Set(selectionRef.current);
      if (ids.size < 2) return;
      const groupId = uid();
      pushHistory();
      onChangeRef.current((current) => ({
        ...current,
        groups: [...current.groups, { id: groupId, name: 'Group' }],
        nodes: current.nodes.map((node) => (ids.has(node.id) ? { ...node, groupId } : node)),
      }));
    }, [pushHistory]);

    const ungroupSelection = useCallback(() => {
      const ids = new Set(selectionRef.current);
      pushHistory();
      onChangeRef.current((current) => {
        const removed = new Set(
          current.nodes.filter((node) => ids.has(node.id) && node.groupId).map((node) => node.groupId!),
        );
        return {
          ...current,
          groups: current.groups.filter((group) => !removed.has(group.id)),
          nodes: current.nodes.map((node) => (ids.has(node.id) ? { ...node, groupId: undefined } : node)),
        };
      });
    }, [pushHistory]);

    const arrange = useCallback(
      (direction: 'front' | 'back') => {
        const ids = new Set(selectionRef.current);
        if (!ids.size) return;
        pushHistory();
        onChangeRef.current((current) => {
          const ordered = [...current.nodes].sort((a, b) => a.z - b.z);
          const picks = ordered.filter((node) => ids.has(node.id));
          const rest = ordered.filter((node) => !ids.has(node.id));
          const moved = direction === 'front' ? [...rest, ...picks] : [...picks, ...rest];
          const zMap = new Map(moved.map((node, index) => [node.id, index + 1]));
          return {
            ...current,
            nodes: current.nodes.map((node) => ({ ...node, z: zMap.get(node.id) ?? node.z })),
          };
        });
      },
      [pushHistory],
    );

    const nudge = useCallback(
      (dx: number, dy: number) => {
        const ids = new Set(selectionRef.current);
        if (!ids.size) return;
        onChangeRef.current((current) => ({
          ...current,
          nodes: current.nodes.map((node) =>
            ids.has(node.id) && !node.locked
              ? { ...node, x: node.x + dx, y: node.y + dy }
              : node,
          ),
        }));
      },
      [],
    );

    const connectSelected = useCallback(() => {
      if (selectionRef.current.length !== 2) return;
      const [fromId, toId] = selectionRef.current;
      pushHistory();
      onChangeRef.current((current) => ({
        ...current,
        connectors: [
          ...current.connectors,
          createConnector({ nodeId: fromId }, { nodeId: toId }),
        ],
      }));
    }, [pushHistory]);

    /* ---------------- pointer interaction ---------------- */

    const capture = (event: ReactPointerEvent) => {
      try {
        hostRef.current?.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture can fail for synthetic events */
      }
    };

    const beginPan = (event: ReactPointerEvent) => {
      capture(event);
      dragRef.current = {
        mode: 'pan',
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        startView: { ...viewRef.current },
      };
    };

    const snapDelta = useCallback(
      (primary: CanvasNode, origin: Point, dx: number, dy: number) => {
        const ids = new Set(selectionRef.current);
        const threshold = 6 / viewRef.current.zoom;
        const others = canvasRef.current.nodes.filter((node) => !ids.has(node.id));
        const px = origin.x + dx;
        const py = origin.y + dy;
        const xEdges = [px, px + primary.width / 2, px + primary.width];
        const yEdges = [py, py + primary.height / 2, py + primary.height];
        const xHits: { diff: number; guide: number }[] = [];
        const yHits: { diff: number; guide: number }[] = [];
        others.forEach((other) => {
          [other.x, other.x + other.width / 2, other.x + other.width].forEach((edge) => {
            xEdges.forEach((self) => {
              const diff = edge - self;
              if (Math.abs(diff) <= threshold) xHits.push({ diff, guide: edge });
            });
          });
          [other.y, other.y + other.height / 2, other.y + other.height].forEach((edge) => {
            yEdges.forEach((self) => {
              const diff = edge - self;
              if (Math.abs(diff) <= threshold) yHits.push({ diff, guide: edge });
            });
          });
        });
        xHits.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff));
        yHits.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff));
        const bestX = xHits[0] ?? null;
        const bestY = yHits[0] ?? null;
        return {
          dx: bestX ? dx + bestX.diff : Math.round(px / GRID) * GRID - origin.x,
          dy: bestY ? dy + bestY.diff : Math.round(py / GRID) * GRID - origin.y,
          guides: bestX || bestY ? { x: bestX?.guide, y: bestY?.guide } : null,
        };
      },
      [],
    );

    const handleNodePointerDown = (event: ReactPointerEvent<HTMLDivElement>, node: CanvasNode) => {
      if (event.button === 2) return;
      event.stopPropagation();
      hostRef.current?.focus();
      setContextMenu(null);
      if (cropId && cropId !== node.id) setCropId(null);

      if (tool === 'connect') {
        if (!connectFrom) {
          setConnectFrom(node.id);
        } else if (connectFrom !== node.id) {
          pushHistory();
          onChangeRef.current((current) => ({
            ...current,
            connectors: [
              ...current.connectors,
              createConnector({ nodeId: connectFrom }, { nodeId: node.id }),
            ],
          }));
          setConnectFrom(null);
          onToolChange('select');
        }
        return;
      }

      if (tool === 'hand' || spaceRef.current) {
        beginPan(event);
        return;
      }
      if (tool !== 'select') onToolChange('select');

      const additive = event.shiftKey || event.metaKey || event.ctrlKey;
      let ids = selectedIds;
      if (node.groupId) {
        const groupIds = canvas.nodes.filter((item) => item.groupId === node.groupId).map((item) => item.id);
        ids = additive ? Array.from(new Set([...selectedIds, ...groupIds])) : groupIds;
        onSelectionChange(ids);
      } else if (additive) {
        ids = selectedIds.includes(node.id)
          ? selectedIds.filter((id) => id !== node.id)
          : [...selectedIds, node.id];
        onSelectionChange(ids);
        if (!ids.includes(node.id)) return;
      } else if (!selectedIds.includes(node.id)) {
        ids = [node.id];
        onSelectionChange(ids);
      }
      onSelectConnector(null);
      if (editingId && editingId !== node.id) setEditingId(null);
      if (node.locked) return;

      if (cropId === node.id) {
        pushHistory();
        dragRef.current = {
          mode: 'crop',
          pointerId: event.pointerId,
          nodeId: node.id,
          start: { clientX: event.clientX, clientY: event.clientY },
          crop: pictureCrop(node),
        };
        capture(event);
        return;
      }

      const origin = new Map<string, Point>();
      canvas.nodes.forEach((item) => {
        if (ids.includes(item.id) && !item.locked) origin.set(item.id, { x: item.x, y: item.y });
      });
      if (!origin.size) return;
      pushHistory();
      dragRef.current = {
        mode: 'move',
        pointerId: event.pointerId,
        start: toWorld(event.clientX, event.clientY),
        origin,
      };
      capture(event);
    };

    const handleMarqueeEnd = useCallback(
      (drag: Extract<DragState, { mode: 'marquee' }>, point: Point) => {
        const box = {
          x: Math.min(drag.start.x, point.x),
          y: Math.min(drag.start.y, point.y),
          width: Math.abs(point.x - drag.start.x),
          height: Math.abs(point.y - drag.start.y),
        };
        const hits =
          box.width < 3 && box.height < 3
            ? []
            : canvasRef.current.nodes
                .filter(
                  (node) =>
                    node.x < box.x + box.width &&
                    node.x + node.width > box.x &&
                    node.y < box.y + box.height &&
                    node.y + node.height > box.y,
                )
                .map((node) => node.id);
        onSelectionChange(drag.additive ? Array.from(new Set([...drag.base, ...hits])) : hits);
      },
      [onSelectionChange],
    );

    const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const point = toWorld(event.clientX, event.clientY);

      if (drag.mode === 'pan') {
        applyView(
          {
            ...drag.startView,
            x: drag.startView.x + (event.clientX - drag.clientX),
            y: drag.startView.y + (event.clientY - drag.clientY),
          },
          false,
        );
        return;
      }

      if (drag.mode === 'marquee') {
        setMarquee({
          x: Math.min(drag.start.x, point.x),
          y: Math.min(drag.start.y, point.y),
          width: Math.abs(point.x - drag.start.x),
          height: Math.abs(point.y - drag.start.y),
        });
        return;
      }

      if (drag.mode === 'connect') {
        setConnectGhost(point);
        return;
      }

      if (drag.mode === 'endpoint') {
        setEndpointGhost(point);
        return;
      }

      if (drag.mode === 'move') {
        let dx = point.x - drag.start.x;
        let dy = point.y - drag.start.y;
        const primaryId = Array.from(drag.origin.keys())[0];
        const primary = canvas.nodes.find((node) => node.id === primaryId);
        const origin = drag.origin.get(primaryId);
        if (!event.altKey && primary && origin) {
          const snapped = snapDelta(primary, origin, dx, dy);
          dx = snapped.dx;
          dy = snapped.dy;
          setGuides(snapped.guides);
        } else {
          setGuides(null);
        }
        onChangeRef.current((current) => ({
          ...current,
          nodes: current.nodes.map((node) => {
            const start = drag.origin.get(node.id);
            return start
              ? { ...node, x: Math.round(start.x + dx), y: Math.round(start.y + dy) }
              : node;
          }),
        }));
        return;
      }

      if (drag.mode === 'crop') {
        const node = canvasRef.current.nodes.find((item) => item.id === drag.nodeId);
        if (!node) return;
        const dx = ((event.clientX - drag.start.clientX) / viewRef.current.zoom / node.width) * 100;
        const dy = ((event.clientY - drag.start.clientY) / viewRef.current.zoom / node.height) * 100;
        const limit = Math.max(100, drag.crop.zoom * 100);
        const crop = {
          zoom: drag.crop.zoom,
          x: clamp(drag.crop.x + dx, -limit, limit),
          y: clamp(drag.crop.y + dy, -limit, limit),
        };
        onChangeRef.current((current) => ({
          ...current,
          nodes: current.nodes.map((item) =>
            item.id === drag.nodeId && item.image
              ? { ...item, image: { ...item.image, crop } }
              : item,
          ),
        }));
        return;
      }

      if (drag.mode === 'resize') {
        const rect = drag.rect;
        let { x, y, width, height } = rect;
        const dx = point.x - drag.start.x;
        const dy = point.y - drag.start.y;
        if (drag.dir.includes('e')) width = rect.width + dx;
        if (drag.dir.includes('s')) height = rect.height + dy;
        if (drag.dir.includes('w')) {
          width = rect.width - dx;
          x = rect.x + dx;
        }
        if (drag.dir.includes('n')) {
          height = rect.height - dy;
          y = rect.y + dy;
        }
        if (width < 48) {
          width = 48;
          x = drag.dir.includes('w') ? rect.x + rect.width - 48 : rect.x;
        }
        if (height < 40) {
          height = 40;
          y = drag.dir.includes('n') ? rect.y + rect.height - 40 : rect.y;
        }
        const resizeNode = canvasRef.current.nodes.find((item) => item.id === drag.nodeId);
        const keepAspect = resizeNode?.kind === 'image' && (resizeNode.image?.lockAspect ?? true);
        if (keepAspect) {
          // Images keep their proportions: the dragged axis drives the other one.
          const ratio = rect.width / rect.height;
          const horizontal = drag.dir.includes('e') || drag.dir.includes('w');
          const vertical = drag.dir.includes('n') || drag.dir.includes('s');
          if (horizontal && vertical) {
            if (Math.abs(width - rect.width) >= Math.abs(height - rect.height)) height = width / ratio;
            else width = height * ratio;
          } else if (horizontal) {
            height = width / ratio;
          } else {
            width = height * ratio;
          }
          width = Math.max(48, width);
          height = Math.max(40, height);
          x = drag.dir.includes('w')
            ? rect.x + rect.width - width
            : drag.dir.includes('e')
              ? rect.x
              : rect.x + (rect.width - width) / 2;
          y = drag.dir.includes('n')
            ? rect.y + rect.height - height
            : drag.dir.includes('s')
              ? rect.y
              : rect.y + (rect.height - height) / 2;
        } else if (!event.altKey) {
          const snappedWidth = Math.round(width / GRID) * GRID;
          const snappedHeight = Math.round(height / GRID) * GRID;
          if (drag.dir.includes('w')) x += width - snappedWidth;
          if (drag.dir.includes('n')) y += height - snappedHeight;
          width = snappedWidth;
          height = snappedHeight;
        }
        onChangeRef.current((current) => ({
          ...current,
          nodes: current.nodes.map((node) =>
            node.id === drag.nodeId
              ? { ...node, x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
              : node,
          ),
        }));
      }
    };

    const finishConnect = (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.mode !== 'connect') return;
      const element = document.elementFromPoint(event.clientX, event.clientY);
      const target = element?.closest<HTMLElement>('[data-node-id]');
      const targetId = target?.dataset.nodeId;
      if (targetId && targetId !== drag.fromId) {
        pushHistory();
        onChangeRef.current((current) => ({
          ...current,
          connectors: [
            ...current.connectors,
            createConnector({ nodeId: drag.fromId }, { nodeId: targetId }),
          ],
        }));
      }
      setConnectGhost(null);
    };

    const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      dragRef.current = null;
      setGuides(null);
      if (!drag) return;
      try {
        hostRef.current?.releasePointerCapture(event.pointerId);
      } catch {
        /* already released */
      }
      const point = toWorld(event.clientX, event.clientY);
      if (drag.mode === 'marquee') {
        handleMarqueeEnd(drag, point);
        setMarquee(null);
        return;
      }
      if (drag.mode === 'pan') {
        persistView(viewRef.current);
        return;
      }
      if (drag.mode === 'connect') {
        finishConnect(event);
        return;
      }
      if (drag.mode === 'endpoint') {
        const element = document.elementFromPoint(event.clientX, event.clientY);
        const target = element?.closest<HTMLElement>('[data-node-id]');
        const targetId = target?.dataset.nodeId;
        pushHistory();
        onChangeRef.current((current) => ({
          ...current,
          connectors: current.connectors.map((connector) => {
            if (connector.id !== drag.connectorId) return connector;
            const nextEnd = targetId
              ? { nodeId: targetId }
              : { nodeId: undefined, x: Math.round(point.x), y: Math.round(point.y) };
            return drag.end === 'from'
              ? { ...connector, from: nextEnd }
              : { ...connector, to: nextEnd };
          }),
        }));
        setEndpointGhost(null);
      }
    };

    const handleSurfacePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button === 2) return;
      setContextMenu(null);
      setCropId(null);
      hostRef.current?.focus();
      if (event.button === 1 || spaceRef.current || tool === 'hand') {
        beginPan(event);
        return;
      }
      const point = toWorld(event.clientX, event.clientY);
      if (tool === 'select') {
        const base = event.shiftKey ? selectedIds : [];
        if (!event.shiftKey) {
          onSelectionChange([]);
          onSelectConnector(null);
        }
        setEditingId(null);
        dragRef.current = {
          mode: 'marquee',
          pointerId: event.pointerId,
          start: point,
          additive: event.shiftKey,
          base,
        };
        setMarquee({ x: point.x, y: point.y, width: 0, height: 0 });
        capture(event);
        return;
      }
      if (tool === 'connect') {
        setConnectFrom(null);
        return;
      }
      createAt(tool, point);
    };

    const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
      if (tool !== 'select') return;
      const element = event.target as HTMLElement;
      if (element.closest('[data-node-id]')) return;
      const point = toWorld(event.clientX, event.clientY);
      const node = createNode('text', point.x - 110, point.y - 28, {
        z: nextZ(canvasRef.current),
        width: 240,
        height: 64,
      });
      pushHistory();
      onChangeRef.current((current) => ({ ...current, nodes: [...current.nodes, node] }));
      onSelectionChange([node.id]);
      setEditingId(node.id);
    };

    /* ---------------- wheel ---------------- */

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;
      const onWheel = (event: WheelEvent) => {
        event.preventDefault();
        // In crop mode the wheel zooms the picture instead of the board.
        const cropTarget = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-node-id]');
        if (cropIdRef.current && cropTarget?.dataset.nodeId === cropIdRef.current) {
          const node = canvasRef.current.nodes.find((item) => item.id === cropIdRef.current);
          if (node?.image) {
            const crop = pictureCrop(node);
            const zoom = clamp(
              Number((crop.zoom * (event.deltaY > 0 ? 0.92 : 1.08)).toFixed(3)),
              1,
              4,
            );
            onChangeRef.current((current) => ({
              ...current,
              nodes: current.nodes.map((item) =>
                item.id === node.id && item.image
                  ? { ...item, image: { ...item.image, crop: { ...crop, zoom } } }
                  : item,
              ),
            }));
          }
          return;
        }
        if (event.ctrlKey || event.metaKey) {
          const rect = host.getBoundingClientRect();
          zoomAt(event.deltaY > 0 ? 0.92 : 1.08, {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          });
          return;
        }
        const current = viewRef.current;
        applyView(
          {
            ...current,
            x: current.x - (event.shiftKey ? event.deltaY : event.deltaX),
            y: current.y - (event.shiftKey ? 0 : event.deltaY),
          },
          false,
        );
        persistView(viewRef.current);
      };
      host.addEventListener('wheel', onWheel, { passive: false });
      return () => host.removeEventListener('wheel', onWheel);
    }, [applyView, persistView, zoomAt]);

    /* ---------------- keyboard ---------------- */

    const addChildToSelection = useCallback(() => {
      const [nodeId] = selectionRef.current;
      if (!nodeId) return;
      const parent = canvasRef.current.nodes.find((node) => node.id === nodeId);
      if (!parent) return;
      const node = createNode('note', parent.x + parent.width + 120, parent.y + 10, {
        z: nextZ(canvasRef.current),
      });
      pushHistory();
      onChangeRef.current((current) => ({
        ...current,
        nodes: [...current.nodes, node],
        connectors: [
          ...current.connectors,
          createConnector({ nodeId: parent.id }, { nodeId: node.id }),
        ],
      }));
      onSelectionChange([node.id]);
      setEditingId(node.id);
    }, [onSelectionChange, pushHistory]);

    const addSiblingToSelection = useCallback(() => {
      const [nodeId] = selectionRef.current;
      if (!nodeId) return;
      const node = canvasRef.current.nodes.find((item) => item.id === nodeId);
      if (!node) return;
      const incoming = canvasRef.current.connectors.find((connector) => connector.to.nodeId === nodeId);
      const sibling = createNode('note', node.x, node.y + node.height + 48, {
        z: nextZ(canvasRef.current),
      });
      pushHistory();
      onChangeRef.current((current) => ({
        ...current,
        nodes: [...current.nodes, sibling],
        connectors: incoming?.from.nodeId
          ? [
              ...current.connectors,
              createConnector({ nodeId: incoming.from.nodeId }, { nodeId: sibling.id }),
            ]
          : current.connectors,
      }));
      onSelectionChange([sibling.id]);
      setEditingId(sibling.id);
    }, [onSelectionChange, pushHistory]);

    const actionsRef = useRef({
      undo,
      redo,
      deleteSelection,
      copySelection,
      pasteClipboard,
      duplicateSelection,
      selectAll,
      groupSelection,
      ungroupSelection,
      connectSelected,
      nudge,
      addChildToSelection,
      addSiblingToSelection,
      fitToContent,
      zoomAt,
      setEditingId,
      onSelectionChange,
      onSelectConnector,
      onToolChange,
    });
    actionsRef.current = {
      undo,
      redo,
      deleteSelection,
      copySelection,
      pasteClipboard,
      duplicateSelection,
      selectAll,
      groupSelection,
      ungroupSelection,
      connectSelected,
      nudge,
      addChildToSelection,
      addSiblingToSelection,
      fitToContent,
      zoomAt,
      setEditingId,
      onSelectionChange,
      onSelectConnector,
      onToolChange,
    };

    useEffect(() => {
      const handler = (event: KeyboardEvent) => {
        const actions = actionsRef.current;
        if (event.key === 'Escape') {
          if (isTypingTarget(event.target)) {
            (event.target as HTMLElement).blur();
            return;
          }
          actions.setEditingId(null);
          setContextMenu(null);
          setConnectFrom(null);
          setCropId(null);
          actions.onSelectionChange([]);
          actions.onSelectConnector(null);
          return;
        }
        if (isTypingTarget(event.target)) return;
        const host = hostRef.current;
        const active = document.activeElement;
        if (host && active && active !== document.body && !host.contains(active)) return;

        const mod = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();

        if (event.key === ' ') {
          spaceRef.current = true;
          setSpaceDown(true);
          event.preventDefault();
          return;
        }
        if (mod && key === 'z') {
          event.preventDefault();
          if (event.shiftKey) actions.redo();
          else actions.undo();
          return;
        }
        if (mod && key === 'y') {
          event.preventDefault();
          actions.redo();
          return;
        }
        if (mod && key === 'a') {
          event.preventDefault();
          actions.selectAll();
          return;
        }
        if (mod && key === 'c') {
          actions.copySelection();
          return;
        }
        if (mod && key === 'v') {
          event.preventDefault();
          actions.pasteClipboard();
          return;
        }
        if (mod && key === 'd') {
          event.preventDefault();
          actions.duplicateSelection();
          return;
        }
        if (mod && key === 'g') {
          event.preventDefault();
          if (event.shiftKey) actions.ungroupSelection();
          else actions.groupSelection();
          return;
        }
        if (mod && key === 'k') {
          event.preventDefault();
          actions.connectSelected();
          return;
        }
        if (!mod && (event.key === 'Delete' || event.key === 'Backspace')) {
          event.preventDefault();
          actions.deleteSelection();
          return;
        }
        if (!mod && event.key === 'Tab') {
          event.preventDefault();
          actions.addChildToSelection();
          return;
        }
        if (!mod && event.key === 'Enter') {
          const [first] = selectionRef.current;
          if (first && selectionRef.current.length === 1) {
            const node = canvasRef.current.nodes.find((item) => item.id === first);
            if (node) {
              event.preventDefault();
              actions.addSiblingToSelection();
            }
          }
          return;
        }
        if (!mod && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          const step = event.shiftKey ? 16 : 1;
          if (event.key === 'ArrowUp') actions.nudge(0, -step);
          if (event.key === 'ArrowDown') actions.nudge(0, step);
          if (event.key === 'ArrowLeft') actions.nudge(-step, 0);
          if (event.key === 'ArrowRight') actions.nudge(step, 0);
          return;
        }
        if (mod && event.key === '0') {
          event.preventDefault();
          actions.zoomAt(1 / viewRef.current.zoom);
          return;
        }
        if (mod && (event.key === '=' || event.key === '+')) {
          event.preventDefault();
          actions.zoomAt(1.15);
          return;
        }
        if (mod && event.key === '-') {
          event.preventDefault();
          actions.zoomAt(0.87);
          return;
        }
        if (!mod && key === 'v') actions.onToolChange('select');
        if (!mod && key === 'h') actions.onToolChange('hand');
        if (!mod && key === 'c') actions.onToolChange('connect');
        if (!mod && key === 'f') actions.fitToContent();
      };
      const up = (event: KeyboardEvent) => {
        if (event.key === ' ') {
          spaceRef.current = false;
          setSpaceDown(false);
        }
      };
      const blur = () => {
        spaceRef.current = false;
        setSpaceDown(false);
      };
      window.addEventListener('keydown', handler);
      window.addEventListener('keyup', up);
      window.addEventListener('blur', blur);
      return () => {
        window.removeEventListener('keydown', handler);
        window.removeEventListener('keyup', up);
        window.removeEventListener('blur', blur);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        fit: fitToContent,
        zoomIn: () => zoomAt(1.15),
        zoomOut: () => zoomAt(0.87),
        resetZoom: () => zoomAt(1 / viewRef.current.zoom),
        focusNode,
        undo,
        redo,
        addNode: addNodeAtCenter,
        selectAll,
      }),
      [addNodeAtCenter, fitToContent, focusNode, redo, selectAll, undo, zoomAt],
    );

    /* ---------------- context menu ---------------- */

    const openMenu = (event: React.MouseEvent, nodeId?: string) => {
      event.preventDefault();
      event.stopPropagation();
      const host = hostRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      const x = clamp(event.clientX - rect.left, 8, Math.max(8, rect.width - 244));
      const y = clamp(event.clientY - rect.top, 8, Math.max(8, rect.height - 200));
      setContextMenu({ x, y, nodeId });
      if (nodeId && !selectedIds.includes(nodeId)) onSelectionChange([nodeId]);
    };

    const menuNode = contextMenu?.nodeId
      ? canvas.nodes.find((node) => node.id === contextMenu.nodeId) ?? null
      : null;

    const matches = useMemo(() => {
      const query = (searchQuery ?? '').trim().toLowerCase();
      if (!query) return new Set<string>();
      return new Set(
        canvas.nodes
          .filter((node) => nodePlainText(node).toLowerCase().includes(query))
          .map((node) => node.id),
      );
    }, [canvas.nodes, searchQuery]);

    const soleSelected = selectedIds.length === 1
      ? canvas.nodes.find((node) => node.id === selectedIds[0]) ?? null
      : null;

    return (
      <div
        ref={hostRef}
        className={cn(
          'cv',
          `cv--tool-${tool}`,
          spaceDown && 'cv--space',
          tool === 'hand' && 'cv--hand',
        )}
        tabIndex={0}
        role="application"
        aria-label="VSnote canvas"
        onPointerDown={handleSurfacePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(event) => openMenu(event)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith('image/'));
          if (file) void handleImageFiles(file, toWorld(event.clientX, event.clientY));
        }}
        style={{
          backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
      >
        <div
          className="cv__world"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
        >
          <svg
            className="cv__wires"
            width={100000}
            height={100000}
            style={{ left: -50000, top: -50000 }}
            aria-hidden="true"
          >
            <g transform="translate(50000 50000)">
            {canvas.connectors.map((connector) => {
              const geometry = connectorGeometry(canvas, connector);
              if (!geometry) return null;
              const stroke = connectorStroke(connector);
              return (
                <g
                  key={connector.id}
                  className={cn('cv-wire', connector.id === selectedConnectorId && 'is-selected')}
                >
                  <path className="cv-wire__line" d={geometry.path} style={stroke} />
                  {connector.arrow !== 'none' ? (
                    <path className="cv-wire__head" d={geometry.arrowEnd} style={{ fill: connectorColor(connector) }} />
                  ) : null}
                  {connector.arrow === 'both' ? (
                    <path className="cv-wire__head" d={geometry.arrowStart} style={{ fill: connectorColor(connector) }} />
                  ) : null}
                  <path
                    className="cv-wire__hit"
                    d={geometry.path}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      onSelectionChange([]);
                      onSelectConnector(connector.id);
                    }}
                    onDoubleClick={(event) => {
                      event.stopPropagation();
                    }}
                  />
                  {connector.id === selectedConnectorId ? (
                    <>
                      <circle
                        className="cv-wire__anchor"
                        cx={geometry.start.x}
                        cy={geometry.start.y}
                        r={5}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          capture(event as unknown as ReactPointerEvent);
                          dragRef.current = {
                            mode: 'endpoint',
                            pointerId: event.pointerId,
                            connectorId: connector.id,
                            end: 'from',
                          };
                        }}
                      />
                      <circle
                        className="cv-wire__anchor"
                        cx={geometry.end.x}
                        cy={geometry.end.y}
                        r={5}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          capture(event as unknown as ReactPointerEvent);
                          dragRef.current = {
                            mode: 'endpoint',
                            pointerId: event.pointerId,
                            connectorId: connector.id,
                            end: 'to',
                          };
                        }}
                      />
                    </>
                  ) : null}
                </g>
              );
            })}
            {connectGhost && connectFrom ? (() => {
              const source = canvas.nodes.find((node) => node.id === connectFrom);
              if (!source) return null;
              return (
                <line
                  className="cv-wire cv-wire--ghost"
                  x1={source.x + source.width / 2}
                  y1={source.y + source.height / 2}
                  x2={connectGhost.x}
                  y2={connectGhost.y}
                />
              );
            })() : null}
            {endpointGhost ? (() => {
              const connector = canvas.connectors.find((item) => item.id === selectedConnectorId);
              if (!connector) return null;
              const geometry = connectorGeometry(canvas, connector);
              if (!geometry) return null;
              const from = connector.id === selectedConnectorId && dragRef.current?.mode === 'endpoint' && dragRef.current.end === 'to'
                ? geometry.start
                : geometry.end;
              return (
                <line
                  className="cv-wire cv-wire--ghost"
                  x1={from.x}
                  y1={from.y}
                  x2={endpointGhost.x}
                  y2={endpointGhost.y}
                />
              );
            })() : null}
            </g>
          </svg>

          {canvas.connectors.map((connector) => {
            if (!connector.label) return null;
            const geometry = connectorGeometry(canvas, connector);
            if (!geometry) return null;
            return (
              <div
                key={`label-${connector.id}`}
                className="cv-wire__label"
                style={{ left: geometry.mid.x, top: geometry.mid.y }}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onSelectionChange([]);
                  onSelectConnector(connector.id);
                }}
              >
                {connector.label}
              </div>
            );
          })}

          {canvas.nodes.map((node) => {
            const selected = selectedIds.includes(node.id);
            return (
              <div
                key={node.id}
                data-node-id={node.id}
                className={cn(
                  'cv-node',
                  `cv-node--${node.kind}`,
                  selected && 'is-selected',
                  editingId === node.id && 'is-editing',
                  node.locked && 'is-locked',
                  cropId === node.id && 'is-cropping',
                  matches.has(node.id) && 'is-match',
                  node.id === connectFrom && 'is-connect-source',
                )}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                  zIndex: node.z,
                  ...nodeSurfaceStyle(node),
                }}
                onPointerDown={(event) => handleNodePointerDown(event, node)}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  beginEdit(node);
                }}
                onContextMenu={(event) => openMenu(event, node.id)}
              >
                <NodeContent
                  node={node}
                  editing={editingId === node.id}
                  onText={(value) => patchNode(node.id, { text: value })}
                  onBlur={() => setEditingId(null)}
                  onToggleItem={(itemId) => toggleItem(node, itemId)}
                  onItemText={(itemId, value) => setItemText(node, itemId, value)}
                  onAddItem={() => addItem(node)}
                />
                {cropId === node.id ? (
                  <>
                    <div className="cv-crop-grid" aria-hidden="true" />
                    <div className="cv-crop-bar" onPointerDown={(event) => event.stopPropagation()}>
                      <button
                        type="button"
                        className="cv-crop-bar__btn"
                        aria-label="Zoom the picture out"
                        onClick={() => {
                          const crop = pictureCrop(node);
                          patchNode(node.id, {
                            image: {
                              ...(node.image ?? { alt: '' }),
                              crop: { ...crop, zoom: clamp(Number((crop.zoom * 0.9).toFixed(2)), 1, 4) },
                            },
                          });
                        }}
                      >
                        <Icon name="minus" size={11} />
                      </button>
                      <span className="cv-crop-bar__value">
                        {Math.round(pictureCrop(node).zoom * 100)}%
                      </span>
                      <button
                        type="button"
                        className="cv-crop-bar__btn"
                        aria-label="Zoom the picture in"
                        onClick={() => {
                          const crop = pictureCrop(node);
                          patchNode(node.id, {
                            image: {
                              ...(node.image ?? { alt: '' }),
                              crop: { ...crop, zoom: clamp(Number((crop.zoom * 1.11).toFixed(2)), 1, 4) },
                            },
                          });
                        }}
                      >
                        <Icon name="plus" size={11} />
                      </button>
                      <span className="cv-crop-bar__divider" />
                      <button
                        type="button"
                        className="cv-crop-bar__btn"
                        onClick={() => {
                          pushHistory();
                          patchNode(node.id, {
                            image: {
                              ...(node.image ?? { alt: '' }),
                              crop: { zoom: 1, x: 0, y: 0 },
                            },
                          });
                        }}
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        className="cv-crop-bar__btn cv-crop-bar__btn--done"
                        onClick={() => setCropId(null)}
                      >
                        Done
                      </button>
                    </div>
                  </>
                ) : null}
                {node.locked ? (
                  <span className="cv-node__lock" aria-label="Locked">
                    <Icon name="lock" size={11} />
                  </span>
                ) : null}
                {selected && !node.locked ? (
                  <span className="cv-node__port" title="Drag to connect" onPointerDown={(event) => {
                    event.stopPropagation();
                    capture(event);
                    dragRef.current = {
                      mode: 'connect',
                      pointerId: event.pointerId,
                      fromId: node.id,
                    };
                    setConnectGhost({ x: node.x + node.width + 60, y: node.y + node.height / 2 });
                  }} />
                ) : null}
                {soleSelected?.id === node.id && !node.locked ? (
                  HANDLE_DIRS.map((dir) => (
                    <span
                      key={dir}
                      className={`cv-handle cv-handle--${dir}`}
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        capture(event);
                        dragRef.current = {
                          mode: 'resize',
                          pointerId: event.pointerId,
                          start: toWorld(event.clientX, event.clientY),
                          dir,
                          rect: {
                            x: node.x,
                            y: node.y,
                            width: node.width,
                            height: node.height,
                          },
                          nodeId: node.id,
                        };
                        pushHistory();
                      }}
                    />
                  ))
                ) : null}
              </div>
            );
          })}

          {marquee ? (
            <div
              className="cv-marquee"
              style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }}
            />
          ) : null}

          {guides?.x !== undefined ? (
            <div className="cv-guide cv-guide--v" style={{ left: guides.x }} />
          ) : null}
          {guides?.y !== undefined ? (
            <div className="cv-guide cv-guide--h" style={{ top: guides.y }} />
          ) : null}
        </div>

        <div className="cv-zoombar" onPointerDown={(event) => event.stopPropagation()}>
          <button type="button" className="cv-zoombar__btn" aria-label="Zoom out" onClick={() => zoomAt(0.87)}>
            <Icon name="minus" size={14} />
          </button>
          <button
            type="button"
            className="cv-zoombar__value"
            aria-label="Reset zoom"
            onClick={() => zoomAt(1 / viewRef.current.zoom)}
          >
            {Math.round(view.zoom * 100)}%
          </button>
          <button type="button" className="cv-zoombar__btn" aria-label="Zoom in" onClick={() => zoomAt(1.15)}>
            <Icon name="plus" size={14} />
          </button>
          <span className="cv-zoombar__divider" />
          <button type="button" className="cv-zoombar__btn" aria-label="Fit to content" onClick={fitToContent}>
            <Icon name="maximize" size={14} />
          </button>
        </div>

        <div className="cv-corner" onPointerDown={(event) => event.stopPropagation()}>
          <button
            type="button"
            className="cv-corner__btn"
            aria-label={showMinimap ? 'Hide minimap' : 'Show minimap'}
            onClick={() => setShowMinimap((value) => !value)}
          >
            <Icon name="grid" size={13} />
          </button>
          {showMinimap ? (
            <Minimap
              canvas={canvas}
              view={view}
              hostWidth={hostSize.width}
              hostHeight={hostSize.height}
              onJump={(point) => {
                const host = hostRef.current;
                if (!host) return;
                applyView({
                  zoom: view.zoom,
                  x: host.clientWidth / 2 - point.x * view.zoom,
                  y: host.clientHeight / 2 - point.y * view.zoom,
                });
              }}
            />
          ) : null}
        </div>

        {tool === 'connect' ? (
          <div className="cv-hint">
            {connectFrom ? 'Click the target card to connect (Esc to cancel)' : 'Click the source card'}
          </div>
        ) : null}
        {tool !== 'select' && tool !== 'hand' && tool !== 'connect' ? (
          <div className="cv-hint">Click the canvas to place a {tool === 'note' ? 'note card' : tool}</div>
        ) : null}

        {contextMenu ? (
          <div
            className="cv-menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onPointerDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            {menuNode ? (
              <>
                <MenuItem
                  icon="edit"
                  disabled={menuNode.locked}
                  onClick={() => {
                    setContextMenu(null);
                    beginEdit(menuNode);
                  }}
                >
                  Edit text
                </MenuItem>
                <MenuItem icon="copy" onClick={() => { setContextMenu(null); onSelectionChange([menuNode.id]); copySelection(); }}>
                  Copy
                </MenuItem>
                <MenuItem icon="plus" disabled={!clipboardRef.current} onClick={() => {
                  const point = { x: menuNode.x + menuNode.width + 40, y: menuNode.y };
                  setContextMenu(null);
                  pasteClipboard(point);
                }}>
                  Paste next to it
                </MenuItem>
                <MenuItem icon="grid" onClick={() => { setContextMenu(null); onSelectionChange([menuNode.id]); duplicateSelection(); }}>
                  Duplicate
                </MenuItem>
                {menuNode.kind === 'image' ? (
                  <>
                    <div className="menu-separator" />
                    <MenuItem
                      icon="maximize"
                      disabled={menuNode.locked}
                      onClick={() => {
                        setContextMenu(null);
                        onSelectionChange([menuNode.id]);
                        setCropId(menuNode.id);
                      }}
                    >
                      Crop / frame image
                    </MenuItem>
                    <MenuItem
                      icon="refresh"
                      disabled={menuNode.locked}
                      onClick={() => {
                        setContextMenu(null);
                        pushHistory();
                        patchNode(menuNode.id, {
                          image: {
                            ...(menuNode.image ?? { alt: '' }),
                            rotation: ((menuNode.image?.rotation ?? 0) - 90 + 360) % 360,
                          },
                        });
                      }}
                    >
                      Rotate left
                    </MenuItem>
                    <MenuItem
                      icon="refresh"
                      disabled={menuNode.locked}
                      onClick={() => {
                        setContextMenu(null);
                        pushHistory();
                        patchNode(menuNode.id, {
                          image: {
                            ...(menuNode.image ?? { alt: '' }),
                            rotation: ((menuNode.image?.rotation ?? 0) + 90) % 360,
                          },
                        });
                      }}
                    >
                      Rotate right
                    </MenuItem>
                  </>
                ) : null}
                <div className="menu-separator" />
                <MenuItem icon="lock" onClick={() => {
                  setContextMenu(null);
                  pushHistory();
                  patchNode(menuNode.id, { locked: !menuNode.locked });
                }}>
                  {menuNode.locked ? 'Unlock' : 'Lock'}
                </MenuItem>
                    <MenuItem icon="grid" disabled={selectedIds.length < 2 && !menuNode.groupId} onClick={() => {
                  setContextMenu(null);
                  if (menuNode.groupId) ungroupSelection();
                  else groupSelection();
                }}>
                  {menuNode.groupId ? 'Ungroup' : 'Group selection'}
                </MenuItem>
                <MenuItem icon="chevron-up" onClick={() => { setContextMenu(null); arrange('front'); }}>
                  Bring to front
                </MenuItem>
                <MenuItem icon="chevron-down" onClick={() => { setContextMenu(null); arrange('back'); }}>
                  Send to back
                </MenuItem>
                <div className="menu-separator" />
                <MenuItem icon="link" onClick={() => {
                  setContextMenu(null);
                  onSelectionChange([menuNode.id]);
                  onSelectConnector(null);
                  setConnectFrom(menuNode.id);
                  onToolChange('connect');
                }}>
                  Connect from this card
                </MenuItem>
                <div className="menu-separator" />
                <span className="menu-label">Turn into</span>
                <div className="cv-menu__kinds">
                  {(['note', 'definition', 'important', 'example', 'question', 'checklist', 'formula'] as CanvasNodeKind[]).map(
                    (kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={cn('cv-menu__chip', menuNode.kind === kind && 'is-active')}
                        onClick={() => {
                          setContextMenu(null);
                          pushHistory();
                          onChangeRef.current((current) => ({
                            ...current,
                            nodes: current.nodes.map((node) =>
                              node.id === menuNode.id ? changeNodeKind(node, kind) : node,
                            ),
                          }));
                        }}
                      >
                        {kind}
                      </button>
                    ),
                  )}
                </div>
                <div className="menu-separator" />
                <MenuItem icon="trash" onClick={() => {
                  setContextMenu(null);
                  onSelectionChange([menuNode.id]);
                  deleteSelection();
                }}>
                  Delete
                </MenuItem>
              </>
            ) : (
              <>
                <span className="menu-label">Add to canvas</span>
                <MenuItem icon="font" onClick={() => {
                  setContextMenu(null);
                  const v = viewRef.current;
                  createAt('text', {
                    x: (contextMenu.x - v.x) / v.zoom,
                    y: (contextMenu.y - v.y) / v.zoom,
                  });
                }}>
                  Text
                </MenuItem>
                <MenuItem icon="note" onClick={() => { setContextMenu(null); createAt('note', centerPoint()); }}>
                  Note card
                </MenuItem>
                <MenuItem icon="sticky" onClick={() => { setContextMenu(null); createAt('sticky', centerPoint()); }}>
                  Sticky note
                </MenuItem>
                <MenuItem icon="image" onClick={() => { setContextMenu(null); createAt('image', centerPoint()); }}>
                  Image…
                </MenuItem>
                <MenuItem icon="shape" onClick={() => { setContextMenu(null); createAt('shape', centerPoint()); }}>
                  Shape
                </MenuItem>
                <MenuItem icon="plus" disabled={!clipboardRef.current} onClick={() => { setContextMenu(null); pasteClipboard(); }}>
                  Paste
                </MenuItem>
                <div className="menu-separator" />
                <MenuItem icon="grid" onClick={() => { setContextMenu(null); createAt('mindmap', centerPoint()); }}>
                  Create mind map
                </MenuItem>
                <MenuItem icon="target" onClick={() => { setContextMenu(null); fitToContent(); }}>
                  Fit canvas
                </MenuItem>
                <MenuItem icon="columns" onClick={() => { setContextMenu(null); selectAll(); }}>
                  Select all
                </MenuItem>
              </>
            )}
          </div>
        ) : null}

        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void handleImageFiles(file, pendingImagePoint.current ?? undefined);
            pendingImagePoint.current = null;
          }}
        />
      </div>
    );
  },
);

CanvasEditor.displayName = 'CanvasEditor';
