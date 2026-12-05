import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  IconButton,
  MenuItem,
  Modal,
  Popover,
  Select,
  Slider,
  TextInput,
  useToast,
} from '../components/ui';
import { Icon } from '../components/Icon';
import {
  CANVAS_TOOLS,
  CanvasEditor,
  type CanvasEditorHandle,
  type CanvasTool,
} from '../components/CanvasEditor';
import { useStore } from '../lib/store';
import { NOTE_TEMPLATES } from '../lib/templates';
import { EXPORT_FORMATS, exportDocument, type ExportFormat } from '../lib/export';
import {
  NODE_KIND_LABEL,
  SHAPE_OPTIONS,
  addConnectedNode,
  addParentNode,
  addSiblingNode,
  autoLayoutTree,
  canvasWordCount,
  changeNodeKind,
  createMindMap,
  emptyCanvas,
  nodePlainText,
} from '../lib/canvas';
import type {
  CanvasConnector,
  CanvasNode,
  CanvasNodeKind,
  CanvasNodeStyle,
  ConnectorRoute,
} from '../lib/types';
import { cn, formatDate, formatTime, pluralize } from '../lib/utils';

const FONT_CHOICES = [
  { value: '', label: 'Board default' },
  { value: 'var(--font-ui)', label: 'Interface sans' },
  { value: 'var(--font-reading)', label: 'Reading serif' },
  { value: '"Segoe UI", "Vazirmatn", Tahoma, sans-serif', label: 'Segoe UI / Vazirmatn' },
  { value: 'Vazirmatn, "Segoe UI", Tahoma, sans-serif', label: 'Vazirmatn' },
  { value: 'var(--font-mono)', label: 'Monospace' },
];

const TEXT_COLORS = ['', 'var(--text-soft)', 'var(--text-muted)', 'var(--accent-text)', 'var(--warning)', 'var(--danger)', 'var(--info)'];
const FILLS = [
  'transparent',
  'var(--bg-raised)',
  'var(--bg-inset)',
  'var(--accent-softer)',
  'var(--accent-soft)',
  'var(--warning-soft)',
  'var(--info-soft)',
  'var(--danger-soft)',
];
const BORDERS = [
  'transparent',
  'var(--border)',
  'var(--border-strong)',
  'var(--accent)',
  'var(--warning)',
  'var(--info)',
  'var(--danger)',
];

const NODE_KINDS = Object.keys(NODE_KIND_LABEL) as CanvasNodeKind[];

export const VsnotePage = ({ initialDocumentId }: { initialDocumentId?: string }) => {
  const {
    data,
    createDocument,
    updateDocument,
    deleteDocument,
    duplicateDocument,
    setPageCanvas,
    addPage,
    deletePage,
    updatePage,
  } = useStore();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string | undefined>(
    initialDocumentId ?? data.documents[0]?.id,
  );
  const [selectedPageId, setSelectedPageId] = useState<string | undefined>();
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedConnectorId, setSelectedConnectorId] = useState<string | null>(null);
  const [tool, setTool] = useState<CanvasTool>('select');
  const [librarySearch, setLibrarySearch] = useState('');
  const [showProps, setShowProps] = useState(true);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const editorRef = useRef<CanvasEditorHandle>(null);

  const document = useMemo(
    () => data.documents.find((doc) => doc.id === selectedId) ?? data.documents[0],
    [data.documents, selectedId],
  );
  const page = useMemo(
    () => document?.pages.find((item) => item.id === selectedPageId) ?? document?.pages[0],
    [document, selectedPageId],
  );
  const canvas = useMemo(() => page?.canvas ?? emptyCanvas(), [page]);

  const canvasRef = useRef(canvas);
  canvasRef.current = canvas;

  useEffect(() => {
    if (initialDocumentId) {
      setSelectedId(initialDocumentId);
      setSelectedPageId(undefined);
    }
  }, [initialDocumentId]);

  useEffect(() => {
    if (document && document.id !== selectedId) setSelectedId(document.id);
    if (document && page && page.id !== selectedPageId) setSelectedPageId(page.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.id, page?.id]);

  useEffect(() => {
    if (!document) return;
    updateDocument(document.id, { lastOpenedAt: new Date().toISOString() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.id]);

  useEffect(() => {
    setSelectedNodeIds([]);
    setSelectedConnectorId(null);
    setTool('select');
    setMatchIndex(0);
  }, [page?.id]);

  const changeCanvas = useCallback(
    (updater: (current: typeof canvas) => typeof canvas) => {
      if (!document || !page) return;
      const next = updater(canvasRef.current);
      canvasRef.current = next;
      setPageCanvas(document.id, page.id, next);
    },
    [document, page, setPageCanvas],
  );

  const wordCount = useMemo(() => canvasWordCount(canvas), [canvas]);

  const searchMatches = useMemo(() => {
    const query = findText.trim().toLowerCase();
    if (!query) return [];
    return canvas.nodes
      .filter((node) => nodePlainText(node).toLowerCase().includes(query))
      .map((node) => node.id);
  }, [canvas.nodes, findText]);

  useEffect(() => {
    setMatchIndex(0);
  }, [findText]);

  const goMatch = (direction: number) => {
    if (!searchMatches.length) return;
    const next = (matchIndex + direction + searchMatches.length) % searchMatches.length;
    setMatchIndex(next);
    editorRef.current?.focusNode(searchMatches[next]);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setFindOpen(true);
      }
      if (event.key.toLowerCase() === 'p' && document) {
        event.preventDefault();
        void runExport('pdf');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.id]);

  const filteredDocuments = useMemo(() => {
    const query = librarySearch.trim().toLowerCase();
    return [...data.documents]
      .filter((doc) =>
        query
          ? doc.title.toLowerCase().includes(query) ||
            doc.tags.some((tag) => tag.toLowerCase().includes(query))
          : true,
      )
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [data.documents, librarySearch]);

  const runExport = async (format: ExportFormat) => {
    if (!document) return;
    setExporting(format);
    const result = await exportDocument(document, format);
    setExporting(null);
    toast(result.message, result.ok ? 'success' : 'danger');
  };

  const soleNode: CanvasNode | null =
    selectedNodeIds.length === 1
      ? canvas.nodes.find((node) => node.id === selectedNodeIds[0]) ?? null
      : null;
  const soleImage = soleNode?.kind === 'image' ? soleNode.image ?? { alt: '' } : null;
  const soleCrop = soleImage?.crop ?? { zoom: 1, x: 0, y: 0 };
  const soleRotation = soleImage?.rotation ?? 0;
  const selectedConnector: CanvasConnector | null =
    canvas.connectors.find((connector) => connector.id === selectedConnectorId) ?? null;

  const patchNodes = (patch: Partial<CanvasNode>) => {
    if (!selectedNodeIds.length) return;
    changeCanvas((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        selectedNodeIds.includes(node.id) ? { ...node, ...patch } : node,
      ),
    }));
  };

  const patchNodeStyle = (patch: Partial<CanvasNodeStyle>) => {
    if (!selectedNodeIds.length) return;
    changeCanvas((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        selectedNodeIds.includes(node.id)
          ? { ...node, style: { ...node.style, ...patch } }
          : node,
      ),
    }));
  };

  const patchImage = (patch: Partial<NonNullable<CanvasNode['image']>>) => {
    if (!selectedNodeIds.length) return;
    changeCanvas((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        selectedNodeIds.includes(node.id) && node.kind === 'image'
          ? { ...node, image: { ...(node.image ?? { alt: '' }), ...patch } }
          : node,
      ),
    }));
  };

  const patchConnector = (patch: Partial<CanvasConnector>) => {
    if (!selectedConnector) return;
    changeCanvas((current) => ({
      ...current,
      connectors: current.connectors.map((connector) =>
        connector.id === selectedConnector.id ? { ...connector, ...patch } : connector,
      ),
    }));
  };

  const deleteNodes = () => {
    if (!selectedNodeIds.length) return;
    const ids = new Set(selectedNodeIds);
    changeCanvas((current) => ({
      ...current,
      nodes: current.nodes.filter((node) => !ids.has(node.id)),
      connectors: current.connectors.filter(
        (connector) =>
          !(connector.from.nodeId && ids.has(connector.from.nodeId)) &&
          !(connector.to.nodeId && ids.has(connector.to.nodeId)),
      ),
    }));
    setSelectedNodeIds([]);
  };

  const deleteConnector = () => {
    if (!selectedConnector) return;
    changeCanvas((current) => ({
      ...current,
      connectors: current.connectors.filter((connector) => connector.id !== selectedConnector.id),
    }));
    setSelectedConnectorId(null);
  };

  const arrangeNodes = (direction: 'front' | 'back') => {
    if (!selectedNodeIds.length) return;
    changeCanvas((current) => {
      const ids = new Set(selectedNodeIds);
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
  };

  const groupNodes = () => {
    if (selectedNodeIds.length < 2) return;
    const groupId = crypto.randomUUID();
    changeCanvas((current) => ({
      ...current,
      groups: [...current.groups, { id: groupId, name: 'Group' }],
      nodes: current.nodes.map((node) =>
        selectedNodeIds.includes(node.id) ? { ...node, groupId } : node,
      ),
    }));
  };

  const ungroupNodes = () => {
    if (!selectedNodeIds.length) return;
    changeCanvas((current) => {
      const removed = new Set(
        current.nodes
          .filter((node) => selectedNodeIds.includes(node.id) && node.groupId)
          .map((node) => node.groupId!),
      );
      return {
        ...current,
        groups: current.groups.filter((group) => !removed.has(group.id)),
        nodes: current.nodes.map((node) =>
          selectedNodeIds.includes(node.id) ? { ...node, groupId: undefined } : node,
        ),
      };
    });
  };

  const duplicateNode = () => {
    if (!soleNode) return;
    const clone: CanvasNode = {
      ...soleNode,
      id: crypto.randomUUID(),
      x: soleNode.x + 32,
      y: soleNode.y + 32,
      z: soleNode.z + 1,
      items: soleNode.items?.map((item) => ({ ...item, id: crypto.randomUUID() })),
      image: soleNode.image ? { ...soleNode.image } : undefined,
      style: soleNode.style ? { ...soleNode.style } : undefined,
    };
    changeCanvas((current) => ({ ...current, nodes: [...current.nodes, clone] }));
    setSelectedNodeIds([clone.id]);
  };

  const addMindChild = (kind: 'child' | 'sibling' | 'parent') => {
    const [first] = selectedNodeIds;
    if (!first) return;
    const current = canvasRef.current;
    if (kind === 'child') {
      const result = addConnectedNode(current, first, 'note', '');
      changeCanvas(() => result.canvas);
      setSelectedNodeIds([result.nodeId]);
    } else if (kind === 'sibling') {
      const result = addSiblingNode(current, first);
      changeCanvas(() => result.canvas);
      setSelectedNodeIds([result.nodeId]);
    } else {
      const result = addParentNode(current, first);
      changeCanvas(() => result.canvas);
      setSelectedNodeIds([result.nodeId]);
    }
  };

  const createMindMapHere = () => {
    const created = createMindMap('Central topic');
    changeCanvas((current) => ({
      ...current,
      nodes: [...current.nodes, ...created.canvas.nodes],
      connectors: [...current.connectors, ...created.canvas.connectors],
    }));
    setSelectedNodeIds([created.nodeId]);
  };

  if (!document) {
    return (
      <div className="page">
        <EmptyState
          icon="note"
          title="VSnote is empty"
          description="Create a board from a visual template and start building your study map."
          action={
            <Button variant="primary" icon="plus" onClick={() => setTemplateOpen(true)}>
              New board
            </Button>
          }
        />
        <TemplateModal
          open={templateOpen}
          onClose={() => setTemplateOpen(false)}
          onPick={(templateId, title) => {
            const created = createDocument(templateId, title || undefined);
            setSelectedId(created.id);
            setSelectedPageId(created.pages[0].id);
            setTemplateOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className={cn('vsnote', !showProps && 'vsnote--no-props')}>
      <aside className="vsnote__library">
        <div className="vsnote__library-head">
          <span className="section-title">VSnote</span>
          <IconButton icon="plus" label="New board" onClick={() => setTemplateOpen(true)} />
        </div>
        <TextInput
          data-search-input
          icon="search"
          placeholder="Search boards"
          value={librarySearch}
          onChange={(event) => setLibrarySearch(event.target.value)}
          aria-label="Search boards"
        />
        <div className="doc-list">
          {filteredDocuments.length === 0 ? (
            <p className="tiny muted doc-list__empty">No boards match.</p>
          ) : (
            filteredDocuments.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn('doc-item', item.id === document.id && 'is-active')}
                onClick={() => {
                  setSelectedId(item.id);
                  setSelectedPageId(item.pages[0]?.id);
                  setSelectedNodeIds([]);
                  setSelectedConnectorId(null);
                }}
              >
                <span className="doc-item__icon">
                  <Icon name={item.favorite ? 'book' : 'grid'} size={15} />
                </span>
                <span className="doc-item__body">
                  <strong className="truncate">{item.title}</strong>
                  <small>
                    {pluralize(item.pages.length, 'board')} · {formatDate(item.updatedAt)}
                  </small>
                </span>
              </button>
            ))
          )}
        </div>
        <div className="vsnote__library-foot">
          <Button variant="ghost" size="sm" icon="grid" block onClick={() => setTemplateOpen(true)}>
            Templates
          </Button>
        </div>
      </aside>

      <section className="vsnote__main">
        <header className="doc-header">
          <div className="doc-header__title">
            <TextInput
              className="doc-title-input"
              value={document.title}
              aria-label="Board document title"
              onChange={(event) => updateDocument(document.id, { title: event.target.value })}
            />
            <div className="doc-header__meta">
              <span>{pluralize(document.pages.length, 'board')}</span>
              <span>·</span>
              <span>{canvas.nodes.length} cards</span>
              <span>·</span>
              <span>{wordCount} words</span>
            </div>
          </div>
          <div className="doc-header__actions">
            <IconButton icon="undo" label="Undo (Ctrl+Z)" onClick={() => editorRef.current?.undo()} />
            <IconButton icon="redo" label="Redo (Ctrl+Shift+Z)" onClick={() => editorRef.current?.redo()} />
            <IconButton
              icon="search"
              label="Search the board (Ctrl+F)"
              active={findOpen}
              onClick={() => setFindOpen((value) => !value)}
            />
            <Popover
              trigger={({ toggle }) => (
                <Button variant="secondary" size="sm" icon="download" iconAfter="chevron-down" onClick={toggle}>
                  {exporting ? 'Exporting…' : 'Export'}
                </Button>
              )}
            >
              {({ close }) => (
                <div className="export-menu">
                  <span className="menu-label">Export board</span>
                  {EXPORT_FORMATS.map((format) => (
                    <MenuItem
                      key={format.id}
                      icon={format.available ? 'download' : 'warning'}
                      disabled={!format.available || exporting !== null}
                      hint={format.hint}
                      onClick={() => {
                        close();
                        void runExport(format.id);
                      }}
                    >
                      {format.label}
                      {!format.available ? <span className="tiny faint"> · unavailable</span> : null}
                    </MenuItem>
                  ))}
                  <div className="menu-separator" />
                  <p className="export-menu__note">
                    Image and PDF exports render the board itself — positions, connectors and text
                    included. DOCX and PPTX are not available.
                  </p>
                </div>
              )}
            </Popover>
            <IconButton
              icon="sidebar"
              label={showProps ? 'Hide properties' : 'Show properties'}
              active={showProps}
              onClick={() => setShowProps((value) => !value)}
            />
          </div>
        </header>

        {findOpen ? (
          <div className="find-bar">
            <Icon name="search" size={15} />
            <TextInput
              value={findText}
              placeholder="Find text on this board"
              aria-label="Find text on this board"
              onChange={(event) => setFindText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  goMatch(event.shiftKey ? -1 : 1);
                }
              }}
            />
            <span className="tiny muted">
              {findText ? `${searchMatches.length ? matchIndex + 1 : 0} / ${searchMatches.length}` : ''}
            </span>
            <Button size="sm" variant="secondary" disabled={!searchMatches.length} onClick={() => goMatch(-1)}>
              Previous
            </Button>
            <Button size="sm" variant="secondary" disabled={!searchMatches.length} onClick={() => goMatch(1)}>
              Next
            </Button>
            <IconButton icon="close" label="Close search" onClick={() => setFindOpen(false)} />
          </div>
        ) : null}

        <div className="page-tabs" role="tablist" aria-label="Boards">
          {document.pages.map((item, index) => (
            <div key={item.id} className={cn('page-tab', item.id === page?.id && 'is-active')}>
              <button
                type="button"
                role="tab"
                aria-selected={item.id === page?.id}
                onClick={() => setSelectedPageId(item.id)}
              >
                <span className="page-tab__index">{index + 1}</span>
                <span className="truncate">{item.title}</span>
              </button>
              {document.pages.length > 1 ? (
                <button
                  type="button"
                  className="page-tab__close"
                  aria-label={`Delete board ${item.title}`}
                  onClick={() => {
                    deletePage(document.id, item.id);
                    setSelectedPageId(document.pages.find((entry) => entry.id !== item.id)?.id);
                  }}
                >
                  <Icon name="close" size={11} />
                </button>
              ) : null}
            </div>
          ))}
          <button
            type="button"
            className="page-tab page-tab--add"
            aria-label="Add board"
            onClick={() => {
              const created = addPage(document.id, `Board ${document.pages.length + 1}`);
              setSelectedPageId(created.id);
            }}
          >
            <Icon name="plus" size={13} />
          </button>
        </div>

        <div className="vsnote__stage">
          <CanvasEditor
            ref={editorRef}
            pageId={page?.id ?? ''}
            canvas={canvas}
            onChange={changeCanvas}
            selectedIds={selectedNodeIds}
            onSelectionChange={(ids) => {
              setSelectedNodeIds(ids);
              if (ids.length) setSelectedConnectorId(null);
            }}
            selectedConnectorId={selectedConnectorId}
            onSelectConnector={setSelectedConnectorId}
            tool={tool}
            onToolChange={setTool}
            searchQuery={findText}
          />
          <div className="cv-rail" role="toolbar" aria-label="Canvas tools">
            {CANVAS_TOOLS.map((item, index) => {
              const previous = CANVAS_TOOLS[index - 1];
              return (
                <Fragment key={item.id}>
                  {previous && previous.group !== item.group ? <span className="cv-rail__sep" /> : null}
                  <button
                    type="button"
                    className={cn('cv-rail__btn', tool === item.id && 'is-active')}
                    aria-label={item.label}
                    aria-pressed={tool === item.id}
                    title={item.label}
                    onClick={() => setTool(item.id)}
                  >
                    <Icon name={item.icon} size={15} />
                  </button>
                </Fragment>
              );
            })}
          </div>
        </div>

        <footer className="editor-status">
          <span>{pluralize(canvas.nodes.length, 'card')}</span>
          <span>·</span>
          <span>{pluralize(canvas.connectors.length, 'connector')}</span>
          <span>·</span>
          <span>Saved locally at {formatTime(document.updatedAt)}</span>
          <span className="grow" />
          <span className="tiny muted">
            Wheel pan · Ctrl+Wheel zoom · Tab child · Enter sibling · Ctrl+Z undo
          </span>
        </footer>
      </section>

      {showProps ? (
        <aside className="vsnote__props">
          <section className="props-section">
            <h2 className="section-title">Board</h2>
            <label className="field">
              <span className="field__label">Board name</span>
              <TextInput
                value={page?.title ?? ''}
                aria-label="Board name"
                onChange={(event) => {
                  if (!page) return;
                  updatePage(document.id, page.id, { title: event.target.value });
                }}
              />
            </label>
            <div className="row">
              <Button
                size="sm"
                variant="quiet"
                icon="plus"
                onClick={() => {
                  const created = addPage(document.id, `Board ${document.pages.length + 1}`);
                  setSelectedPageId(created.id);
                }}
              >
                New board
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon="maximize"
                onClick={() => editorRef.current?.fit()}
              >
                Fit
              </Button>
            </div>
            <div className="row">
              <Button
                size="sm"
                variant="secondary"
                icon="grid"
                onClick={() => changeCanvas((current) => autoLayoutTree(current))}
              >
                Auto-arrange tree
              </Button>
            </div>
            <p className="tiny muted">
              Auto-arrange is optional: it only runs when you ask, and cards stay movable afterwards.
            </p>
          </section>

          {soleNode ? (
            <section className="props-section">
              <h2 className="section-title">{NODE_KIND_LABEL[soleNode.kind]}</h2>
              <label className="field">
                <span className="field__label">Card type</span>
                <Select
                  value={soleNode.kind}
                  onChange={(event) =>
                    changeCanvas((current) => ({
                      ...current,
                      nodes: current.nodes.map((node) =>
                        node.id === soleNode.id
                          ? changeNodeKind(node, event.target.value as CanvasNodeKind)
                          : node,
                      ),
                    }))
                  }
                >
                  {NODE_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {NODE_KIND_LABEL[kind]}
                    </option>
                  ))}
                </Select>
              </label>

              {soleNode.kind !== 'image' ? (
                <>
                  <label className="field">
                    <span className="field__label">Font</span>
                    <Select
                      value={soleNode.style?.fontFamily ?? ''}
                      onChange={(event) => patchNodeStyle({ fontFamily: event.target.value || undefined })}
                    >
                      {FONT_CHOICES.map((font) => (
                        <option key={font.value} value={font.value}>
                          {font.label}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <Slider
                    label="Text size"
                    min={10}
                    max={48}
                    step={1}
                    value={soleNode.style?.fontSize ?? 14}
                    format={(value) => `${value}px`}
                    onChange={(value) => patchNodeStyle({ fontSize: value })}
                  />
                  <div className="row">
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <IconButton
                        key={align}
                        icon={`align-${align}`}
                        label={`Align ${align}`}
                        active={(soleNode.style?.align ?? 'left') === align}
                        onClick={() => patchNodeStyle({ align })}
                      />
                    ))}
                    <IconButton
                      icon="bold"
                      label="Bold"
                      active={(soleNode.style?.fontWeight ?? 400) >= 600}
                      onClick={() =>
                        patchNodeStyle({
                          fontWeight: (soleNode.style?.fontWeight ?? 400) >= 600 ? 400 : 650,
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <span className="field__label">Text colour</span>
                    <div className="swatches">
                      <button
                        type="button"
                        className="swatch swatch--auto"
                        aria-label="Automatic text colour"
                        onClick={() => patchNodeStyle({ color: undefined })}
                      >
                        A
                      </button>
                      {TEXT_COLORS.slice(1).map((color) => (
                        <button
                          key={color}
                          type="button"
                          className="swatch"
                          style={{ background: color }}
                          aria-label={`Text colour ${color}`}
                          onClick={() => patchNodeStyle({ color })}
                        />
                      ))}
                    </div>
                  </div>
                </>
              ) : null}

              {soleNode.kind === 'image' ? (
                <>
                  <Slider
                    label="Rotate picture"
                    min={-180}
                    max={180}
                    step={1}
                    value={soleRotation}
                    format={(value) => `${value}°`}
                    onChange={(rotation) => patchImage({ rotation })}
                  />
                  <div className="row">
                    <Button
                      size="sm"
                      variant="quiet"
                      icon="refresh"
                      onClick={() => patchImage({ rotation: ((soleRotation - 90 + 360) % 360) })}
                    >
                      −90°
                    </Button>
                    <Button
                      size="sm"
                      variant="quiet"
                      icon="refresh"
                      onClick={() => patchImage({ rotation: (soleRotation + 90) % 360 })}
                    >
                      +90°
                    </Button>
                  </div>
                  <Slider
                    label="Crop zoom"
                    min={1}
                    max={4}
                    step={0.05}
                    value={soleCrop.zoom}
                    format={(value) => `${Math.round(value * 100)}%`}
                    onChange={(zoom) => patchImage({ crop: { ...soleCrop, zoom } })}
                  />
                  <p className="tiny muted">
                    Drag the picture on the board to frame it, or right-click it and choose Crop.
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="refresh"
                    onClick={() => patchImage({ rotation: 0, crop: { zoom: 1, x: 0, y: 0 } })}
                  >
                    Reset picture
                  </Button>
                  <Checkbox
                    checked={soleNode.image?.lockAspect ?? true}
                    onChange={(checked) => patchImage({ lockAspect: checked })}
                    label="Lock aspect ratio"
                  />
                </>
              ) : null}

              <div className="field">
                <span className="field__label">Fill</span>
                <div className="swatches">
                  {FILLS.map((fill) => (
                    <button
                      key={fill}
                      type="button"
                      className={cn('swatch', fill === 'transparent' && 'swatch--none')}
                      style={fill === 'transparent' ? undefined : { background: fill }}
                      aria-label={`Fill ${fill}`}
                      onClick={() => patchNodeStyle({ fill })}
                    >
                      {fill === 'transparent' ? '—' : null}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="field__label">Border</span>
                <div className="swatches">
                  {BORDERS.map((border) => (
                    <button
                      key={border}
                      type="button"
                      className={cn('swatch', border === 'transparent' && 'swatch--none')}
                      style={border === 'transparent' ? undefined : { borderColor: border, background: 'transparent' }}
                      aria-label={`Border ${border}`}
                      onClick={() => patchNodeStyle({ border })}
                    >
                      {border === 'transparent' ? '—' : null}
                    </button>
                  ))}
                </div>
              </div>
              <Slider
                label="Corner radius"
                min={0}
                max={40}
                step={1}
                value={soleNode.style?.radius ?? 8}
                format={(value) => `${value}px`}
                onChange={(value) => patchNodeStyle({ radius: value })}
              />
              {soleNode.kind === 'shape' ? (
                <label className="field">
                  <span className="field__label">Shape</span>
                  <Select
                    value={soleNode.style?.shape ?? 'rounded'}
                    onChange={(event) =>
                      patchNodeStyle({ shape: event.target.value as CanvasNodeStyle['shape'] })
                    }
                  >
                    {SHAPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </label>
              ) : null}

              <div className="props-grid">
                {(['x', 'y', 'width', 'height'] as const).map((key) => (
                  <label className="field" key={key}>
                    <span className="field__label">{key === 'width' ? 'W' : key === 'height' ? 'H' : key.toUpperCase()}</span>
                    <TextInput
                      type="number"
                      value={Math.round(soleNode[key])}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isNaN(value)) return;
                        const sized = key === 'width' || key === 'height' ? Math.max(40, value) : value;
                        const keepsAspect =
                          soleNode.kind === 'image' && (soleNode.image?.lockAspect ?? true);
                        if (keepsAspect && (key === 'width' || key === 'height')) {
                          const ratio = soleNode.width / Math.max(1, soleNode.height);
                          patchNodes(
                            key === 'width'
                              ? { width: sized, height: Math.round(sized / ratio) }
                              : { height: sized, width: Math.round(sized * ratio) },
                          );
                        } else {
                          patchNodes({ [key]: sized });
                        }
                      }}
                    />
                  </label>
                ))}
              </div>

              <div className="row">
                <Button size="sm" variant="quiet" icon="arrow-right" onClick={() => addMindChild('child')}>
                  Add child
                </Button>
                <Button size="sm" variant="quiet" icon="plus" onClick={() => addMindChild('sibling')}>
                  Sibling
                </Button>
              </div>
              <div className="row">
                <Button size="sm" variant="ghost" icon="plus" onClick={() => addMindChild('parent')}>
                  Add parent
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="link"
                  onClick={() => {
                    setTool('connect');
                    toast('Click the target card to connect it', 'info');
                  }}
                >
                  Connect
                </Button>
              </div>
              <div className="row">
                <IconButton icon="chevron-up" label="Bring to front" onClick={() => arrangeNodes('front')} />
                <IconButton icon="chevron-down" label="Send to back" onClick={() => arrangeNodes('back')} />
                <IconButton icon="copy" label="Duplicate card" onClick={duplicateNode} />
                <IconButton icon="trash" label="Delete card" tone="danger" onClick={deleteNodes} />
              </div>
              <Checkbox
                checked={Boolean(soleNode.locked)}
                onChange={(checked) => patchNodes({ locked: checked })}
                label="Lock position and size"
              />
            </section>
          ) : selectedNodeIds.length > 1 ? (
            <section className="props-section">
              <h2 className="section-title">{selectedNodeIds.length} cards</h2>
              <div className="row">
                <Button size="sm" variant="secondary" icon="grid" onClick={groupNodes}>
                  Group
                </Button>
                <Button size="sm" variant="ghost" icon="columns" onClick={ungroupNodes}>
                  Ungroup
                </Button>
              </div>
              <div className="row">
                <IconButton icon="chevron-up" label="Bring to front" onClick={() => arrangeNodes('front')} />
                <IconButton icon="chevron-down" label="Send to back" onClick={() => arrangeNodes('back')} />
                <IconButton icon="trash" label="Delete selection" tone="danger" onClick={deleteNodes} />
              </div>
              <p className="tiny muted">Drag any grouped card to move the whole group.</p>
            </section>
          ) : selectedConnector ? (
            <section className="props-section">
              <h2 className="section-title">Connector</h2>
              <label className="field">
                <span className="field__label">Label</span>
                <TextInput
                  value={selectedConnector.label ?? ''}
                  placeholder="causes, leads to…"
                  onChange={(event) => patchConnector({ label: event.target.value || undefined })}
                />
              </label>
              <label className="field">
                <span className="field__label">Route</span>
                <Select
                  value={selectedConnector.route}
                  onChange={(event) => patchConnector({ route: event.target.value as ConnectorRoute })}
                >
                  <option value="straight">Straight</option>
                  <option value="elbow">Elbow</option>
                  <option value="curved">Curved</option>
                </Select>
              </label>
              <label className="field">
                <span className="field__label">Arrow</span>
                <Select
                  value={selectedConnector.arrow}
                  onChange={(event) =>
                    patchConnector({ arrow: event.target.value as CanvasConnector['arrow'] })
                  }
                >
                  <option value="end">At the end</option>
                  <option value="both">Both ends</option>
                  <option value="none">No arrowhead</option>
                </Select>
              </label>
              <label className="field">
                <span className="field__label">Colour</span>
                <Select
                  value={selectedConnector.color ?? 'accent'}
                  onChange={(event) => patchConnector({ color: event.target.value })}
                >
                  <option value="accent">Accent</option>
                  <option value="muted">Muted</option>
                  <option value="var(--warning)">Warm</option>
                  <option value="var(--danger)">Red</option>
                  <option value="var(--info)">Blue</option>
                </Select>
              </label>
              <Checkbox
                checked={Boolean(selectedConnector.dashed)}
                onChange={(checked) => patchConnector({ dashed: checked })}
                label="Dashed line"
              />
              <p className="tiny muted">Drag the round handle at either end onto another card to re-attach it.</p>
              <Button size="sm" variant="ghost" icon="trash" onClick={deleteConnector}>
                Delete connector
              </Button>
            </section>
          ) : (
            <section className="props-section">
              <h2 className="section-title">Canvas</h2>
              <p className="tiny muted">
                {pluralize(canvas.nodes.length, 'card')} · {pluralize(canvas.connectors.length, 'connector')}
              </p>
              <Button size="sm" variant="secondary" icon="brain" block onClick={createMindMapHere}>
                Insert a mind map
              </Button>
              <ul className="props-tips">
                <li>Double-click empty space to write.</li>
                <li>Drag the dot on a selected card to connect it.</li>
                <li>Tab adds a child card, Enter adds a sibling.</li>
                <li>Right-click for card actions.</li>
              </ul>
            </section>
          )}

          <section className="props-section">
            <h2 className="section-title">Document</h2>
            <label className="field">
              <span className="field__label">Title</span>
              <TextInput
                value={document.title}
                onChange={(event) => updateDocument(document.id, { title: event.target.value })}
              />
            </label>
            <label className="field">
              <span className="field__label">Subject</span>
              <Select
                value={document.subjectId ?? ''}
                onChange={(event) => updateDocument(document.id, { subjectId: event.target.value || undefined })}
              >
                <option value="">No subject</option>
                {data.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="field">
              <span className="field__label">Tags</span>
              <TextInput
                value={document.tags.join(', ')}
                placeholder="exam, chapter-4"
                onChange={(event) =>
                  updateDocument(document.id, {
                    tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean),
                  })
                }
              />
            </label>
            <div className="row">
              <Button
                size="sm"
                variant="quiet"
                icon={document.favorite ? 'book' : 'pin'}
                onClick={() => updateDocument(document.id, { favorite: !document.favorite })}
              >
                {document.favorite ? 'Pinned' : 'Pin document'}
              </Button>
              <IconButton icon="copy" label="Duplicate document" onClick={() => duplicateDocument(document.id)} />
              <IconButton
                icon="trash"
                label="Delete document"
                tone="danger"
                onClick={() => setDeleteOpen(true)}
              />
            </div>
            {document.template ? <Badge tone="neutral">Template: {document.template}</Badge> : null}
          </section>
        </aside>
      ) : null}

      <TemplateModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onPick={(templateId, title) => {
          const created = createDocument(templateId, title || undefined);
          setSelectedId(created.id);
          setSelectedPageId(created.pages[0].id);
          setTemplateOpen(false);
          toast('Board created', 'success');
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this document?"
        message={`“${document.title}” and all of its boards will be removed from this device. This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          deleteDocument(document.id);
          setDeleteOpen(false);
          setSelectedId(undefined);
          toast('Document deleted');
        }}
      />
    </div>
  );
};

const TemplateModal = ({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (templateId: string, title?: string) => void;
}) => {
  const [selected, setSelected] = useState<string>('blank');
  const [title, setTitle] = useState('');
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New visual board"
      description="Templates place a few connected cards on the canvas. Everything stays movable and editable."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon="plus"
            onClick={() => {
              onPick(selected, title.trim() || undefined);
              setTitle('');
            }}
          >
            Create board
          </Button>
        </>
      }
    >
      <label className="field">
        <span className="field__label">Title (optional)</span>
        <TextInput
          value={title}
          placeholder="Leave empty to use the template name"
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <div className="template-grid">
        {NOTE_TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            className={cn('template-card', selected === template.id && 'is-active')}
            onClick={() => setSelected(template.id)}
          >
            <span className="template-card__icon">
              <Icon
                name={
                  template.id === 'mind-map' || template.id === 'concept-map'
                    ? 'grid'
                    : template.id === 'comparison'
                      ? 'columns'
                      : template.id === 'formula-sheet'
                        ? 'code'
                        : 'note'
                }
                size={16}
              />
            </span>
            <strong>{template.name}</strong>
            <small>{template.description}</small>
            {selected === template.id ? <Badge tone="accent">Selected</Badge> : null}
          </button>
        ))}
      </div>
    </Modal>
  );
};
