import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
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
import { NoteEditor } from '../components/NoteEditor';
import { useStore } from '../lib/store';
import { NOTE_TEMPLATES } from '../lib/templates';
import { EXPORT_FORMATS, exportDocument, type ExportFormat } from '../lib/export';
import type { BlockStyle } from '../lib/types';
import { cn, formatDate, formatTime, pluralize, stripHtml } from '../lib/utils';

const FONT_CHOICES = [
  { value: '', label: 'Document default' },
  { value: 'var(--font-ui)', label: 'Interface sans' },
  { value: 'var(--font-reading)', label: 'Reading serif' },
  { value: 'Georgia, "Vazirmatn", serif', label: 'Georgia' },
  { value: 'Cambria, "Vazirmatn", serif', label: 'Cambria' },
  { value: '"Segoe UI", "Vazirmatn", Tahoma, sans-serif', label: 'Segoe UI / Vazirmatn' },
  { value: 'Vazirmatn, "Segoe UI", Tahoma, sans-serif', label: 'Vazirmatn' },
  { value: '"Trebuchet MS", "Vazirmatn", sans-serif', label: 'Trebuchet' },
  { value: 'var(--font-mono)', label: 'Monospace' },
];

const TEXT_COLORS = ['#2a2b27', '#55564e', '#7e7d72', '#366a5d', '#3f5f7e', '#8a5740', '#a1483a'];
const HIGHLIGHT_COLORS = ['', '#e3ece7', '#f3ecdb', '#f4e5e1', '#e4eaf1', '#efe5de'];

const replaceInHtml = (html: string, find: string, replace: string): string => {
  if (!find) return html;
  const container = document.createElement('div');
  container.innerHTML = html;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  nodes.forEach((node) => {
    if (node.nodeValue?.includes(find)) {
      node.nodeValue = node.nodeValue.split(find).join(replace);
    }
  });
  return container.innerHTML;
};

export const VsnotePage = ({ initialDocumentId }: { initialDocumentId?: string }) => {
  const {
    data,
    createDocument,
    updateDocument,
    deleteDocument,
    duplicateDocument,
    setPageBlocks,
    addPage,
    deletePage,
    updatePage,
  } = useStore();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string | undefined>(
    initialDocumentId ?? data.documents[0]?.id,
  );
  const [selectedPageId, setSelectedPageId] = useState<string | undefined>();
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [librarySearch, setLibrarySearch] = useState('');
  const [showProps, setShowProps] = useState(true);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  const document = useMemo(
    () => data.documents.find((doc) => doc.id === selectedId) ?? data.documents[0],
    [data.documents, selectedId],
  );
  const page = useMemo(
    () => document?.pages.find((item) => item.id === selectedPageId) ?? document?.pages[0],
    [document, selectedPageId],
  );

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
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === 'h') {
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

  const wordCount = useMemo(() => {
    if (!document) return 0;
    return document.pages.reduce(
      (total, item) =>
        total +
        item.blocks.reduce((sum, block) => sum + (stripHtml(block.text).trim().split(/\s+/).filter(Boolean).length || 0), 0),
      0,
    );
  }, [document]);

  const activeBlock = page?.blocks.find((block) => block.id === activeBlockId) ?? null;
  const occurrences = page && findText
    ? page.blocks.reduce((count, block) => {
        const text = stripHtml(block.text);
        return count + (text.match(new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'))?.length ?? 0);
      }, 0)
    : 0;

  const runExport = async (format: ExportFormat) => {
    if (!document) return;
    setExporting(format);
    const result = await exportDocument(document, format);
    setExporting(null);
    toast(result.message, result.ok ? 'success' : 'danger');
  };

  const patchStyle = (patch: BlockStyle) => {
    if (!page || !activeBlock) return;
    setPageBlocks(
      document!.id,
      page.id,
      page.blocks.map((block) =>
        block.id === activeBlock.id ? { ...block, style: { ...block.style, ...patch } } : block,
      ),
    );
  };

  if (!document) {
    return (
      <div className="page">
        <EmptyState
          icon="note"
          title="VSnote is empty"
          description="Create a document from a template and start building your study material."
          action={
            <Button variant="primary" icon="plus" onClick={() => setTemplateOpen(true)}>
              New document
            </Button>
          }
        />
        <TemplateModal
          open={templateOpen}
          onClose={() => setTemplateOpen(false)}
          onPick={(templateId, title) => {
            const doc = createDocument(templateId, title || undefined);
            setSelectedId(doc.id);
            setSelectedPageId(doc.pages[0].id);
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
          <IconButton icon="plus" label="New document" onClick={() => setTemplateOpen(true)} />
        </div>
        <TextInput
          data-search-input
          icon="search"
          placeholder="Search documents"
          value={librarySearch}
          onChange={(event) => setLibrarySearch(event.target.value)}
          aria-label="Search documents"
        />
        <div className="doc-list">
          {filteredDocuments.length === 0 ? (
            <p className="tiny muted doc-list__empty">No documents match.</p>
          ) : (
            filteredDocuments.map((doc) => (
              <button
                key={doc.id}
                type="button"
                className={cn('doc-item', doc.id === document.id && 'is-active')}
                onClick={() => {
                  setSelectedId(doc.id);
                  setSelectedPageId(doc.pages[0]?.id);
                  setActiveBlockId(null);
                }}
              >
                <span className="doc-item__icon">
                  <Icon name={doc.favorite ? 'book' : 'note'} size={15} />
                </span>
                <span className="doc-item__body">
                  <strong className="truncate">{doc.title}</strong>
                  <small>
                    {pluralize(doc.pages.length, 'page')} · {formatDate(doc.updatedAt)}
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
              ref={titleRef}
              className="doc-title-input"
              value={document.title}
              aria-label="Document title"
              onChange={(event) => updateDocument(document.id, { title: event.target.value })}
            />
            <div className="doc-header__meta">
              <span>{pluralize(document.pages.length, 'page')}</span>
              <span>·</span>
              <span>{wordCount} words</span>
              <span>·</span>
              <span>Updated {formatTime(document.updatedAt)}</span>
            </div>
          </div>
          <div className="doc-header__actions">
            <IconButton
              icon="search"
              label="Find and replace (Ctrl+H)"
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
                  <span className="menu-label">Export document</span>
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
                    DOCX and PPTX are planned. Everything else produces a real file, locally.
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
              placeholder="Find in page"
              aria-label="Find in page"
              onChange={(event) => setFindText(event.target.value)}
            />
            <TextInput
              value={replaceText}
              placeholder="Replace with"
              aria-label="Replace with"
              onChange={(event) => setReplaceText(event.target.value)}
            />
            <span className="tiny muted">{findText ? `${occurrences} matches` : ''}</span>
            <Button
              size="sm"
              variant="secondary"
              disabled={!findText || occurrences === 0}
              onClick={() => {
                if (!page || !findText) return;
                setPageBlocks(
                  document.id,
                  page.id,
                  page.blocks.map((block) => ({ ...block, text: replaceInHtml(block.text, findText, replaceText) })),
                );
                toast(`Replaced ${occurrences} matches`, 'success');
              }}
            >
              Replace all
            </Button>
            <IconButton icon="close" label="Close find" onClick={() => setFindOpen(false)} />
          </div>
        ) : null}

        <div className="page-tabs" role="tablist" aria-label="Pages">
          {document.pages.map((item, index) => (
            <div key={item.id} className={cn('page-tab', item.id === page?.id && 'is-active')}>
              <button
                type="button"
                role="tab"
                aria-selected={item.id === page?.id}
                onClick={() => {
                  setSelectedPageId(item.id);
                  setActiveBlockId(null);
                }}
              >
                <span className="page-tab__index">{index + 1}</span>
                <span className="truncate">{item.title}</span>
              </button>
              {document.pages.length > 1 ? (
                <button
                  type="button"
                  className="page-tab__close"
                  aria-label={`Delete page ${item.title}`}
                  onClick={() => {
                    deletePage(document.id, item.id);
                    setSelectedPageId(document.pages.find((p) => p.id !== item.id)?.id);
                  }}
                >
                  <Icon name="close" size={11} />
                </button>
              ) : null}
            </div>
          ))}
          <button type="button" className="page-tab page-tab--add" aria-label="Add page" onClick={() => addPage(document.id)}>
            <Icon name="plus" size={13} />
          </button>
        </div>

        {page ? (
          <NoteEditor
            page={page}
            activeBlockId={activeBlockId}
            onActiveBlockChange={setActiveBlockId}
            onChange={(blocks) => setPageBlocks(document.id, page.id, blocks)}
            registerHistory={() => undefined}
          />
        ) : null}

        <footer className="editor-status">
          <span>{pluralize(document.pages.length, 'page')}</span>
          <span>·</span>
          <span>{wordCount} words</span>
          <span>·</span>
          <span>Autosaved locally at {formatTime(document.updatedAt)}</span>
          <span className="grow" />
          <span className="tiny muted">Ctrl+H find · Ctrl+P export PDF</span>
        </footer>
      </section>

      {showProps ? (
        <aside className="vsnote__props">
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
              <IconButton icon="copy" label="Duplicate" onClick={() => duplicateDocument(document.id)} />
              <IconButton icon="trash" label="Delete document" tone="danger" onClick={() => setDeleteOpen(true)} />
            </div>
          </section>

          <section className="props-section">
            <h2 className="section-title">Page</h2>
            <TextInput
              value={page?.title ?? ''}
              aria-label="Page title"
              onChange={(event) => {
                if (!page) return;
                updatePage(document.id, page.id, { title: event.target.value });
              }}
            />
            <div className="row">
              <Button size="sm" variant="quiet" icon="plus" onClick={() => addPage(document.id)}>
                Add page
              </Button>
              {document.pages.length > 1 ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  onClick={() => {
                    if (!page) return;
                    deletePage(document.id, page.id);
                    setSelectedPageId(document.pages.find((p) => p.id !== page.id)?.id);
                  }}
                >
                  Delete
                </Button>
              ) : null}
            </div>
          </section>

          <section className="props-section">
            <h2 className="section-title">Typography</h2>
            {activeBlock ? (
              <>
                <label className="field">
                  <span className="field__label">Font</span>
                  <Select
                    value={activeBlock.style?.fontFamily ?? ''}
                    onChange={(event) => patchStyle({ fontFamily: event.target.value || undefined })}
                  >
                    {FONT_CHOICES.map((font) => (
                      <option key={font.value} value={font.value}>
                        {font.label}
                      </option>
                    ))}
                  </Select>
                </label>
                <div className="row">
                  <label className="field grow">
                    <span className="field__label">Size</span>
                    <TextInput
                      type="number"
                      min={9}
                      max={64}
                      value={activeBlock.style?.fontSize ?? ''}
                      placeholder="auto"
                      onChange={(event) =>
                        patchStyle({ fontSize: event.target.value ? Number(event.target.value) : undefined })
                      }
                    />
                  </label>
                  <label className="field grow">
                    <span className="field__label">Weight</span>
                    <Select
                      value={String(activeBlock.style?.fontWeight ?? '')}
                      onChange={(event) =>
                        patchStyle({ fontWeight: event.target.value ? Number(event.target.value) : undefined })
                      }
                    >
                      <option value="">auto</option>
                      <option value="300">300</option>
                      <option value="400">400</option>
                      <option value="500">500</option>
                      <option value="600">600</option>
                      <option value="700">700</option>
                    </Select>
                  </label>
                </div>
                <Slider
                  label="Line height"
                  min={1}
                  max={2.2}
                  step={0.05}
                  value={activeBlock.style?.lineHeight ?? 1.7}
                  format={(value) => value.toFixed(2)}
                  onChange={(value) => patchStyle({ lineHeight: value })}
                />
                <Slider
                  label="Letter spacing"
                  min={-1}
                  max={4}
                  step={0.1}
                  value={activeBlock.style?.letterSpacing ?? 0}
                  format={(value) => `${value.toFixed(1)}px`}
                  onChange={(value) => patchStyle({ letterSpacing: value })}
                />
                <div className="field">
                  <span className="field__label">Alignment</span>
                  <div className="row">
                    {(['left', 'center', 'right', 'justify'] as const).map((align) => (
                      <IconButton
                        key={align}
                        icon={`align-${align}`}
                        label={`Align ${align}`}
                        active={(activeBlock.style?.align ?? 'left') === align}
                        onClick={() => patchStyle({ align })}
                      />
                    ))}
                  </div>
                </div>
                <div className="field">
                  <span className="field__label">Text colour</span>
                  <div className="swatches">
                    {TEXT_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className="swatch"
                        style={{ background: color }}
                        aria-label={`Text colour ${color}`}
                        onClick={() => patchStyle({ color })}
                      />
                    ))}
                    <button
                      type="button"
                      className="swatch swatch--auto"
                      aria-label="Automatic text colour"
                      onClick={() => patchStyle({ color: undefined })}
                    >
                      A
                    </button>
                  </div>
                </div>
                <div className="field">
                  <span className="field__label">Highlight</span>
                  <div className="swatches">
                    {HIGHLIGHT_COLORS.map((color) => (
                      <button
                        key={color || 'none'}
                        type="button"
                        className={cn('swatch', !color && 'swatch--none')}
                        style={color ? { background: color } : undefined}
                        aria-label={color ? `Highlight ${color}` : 'No highlight'}
                        onClick={() => patchStyle({ highlight: color || undefined })}
                      >
                        {!color ? '—' : null}
                      </button>
                    ))}
                  </div>
                </div>
                {activeBlock.type === 'image' && activeBlock.image ? (
                  <Slider
                    label="Image width"
                    min={20}
                    max={100}
                    value={activeBlock.image.width}
                    format={(value) => `${value}%`}
                    onChange={(value) => {
                      if (!page) return;
                      setPageBlocks(
                        document.id,
                        page.id,
                        page.blocks.map((block) =>
                          block.id === activeBlock.id && block.image
                            ? { ...block, image: { ...block.image, width: value } }
                            : block,
                        ),
                      );
                    }}
                  />
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  icon="refresh"
                  onClick={() => {
                    if (!page) return;
                    setPageBlocks(
                      document.id,
                      page.id,
                      page.blocks.map((block) =>
                        block.id === activeBlock.id ? { ...block, style: undefined } : block,
                      ),
                    );
                  }}
                >
                  Reset block style
                </Button>
              </>
            ) : (
              <p className="tiny muted">Select a block in the page to change its typography.</p>
            )}
          </section>
        </aside>
      ) : null}

      <TemplateModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onPick={(templateId, title) => {
          const doc = createDocument(templateId, title || undefined);
          setSelectedId(doc.id);
          setSelectedPageId(doc.pages[0].id);
          setTemplateOpen(false);
          toast('Document created', 'success');
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this document?"
        message={`“${document.title}” will be removed from this device. This cannot be undone.`}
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
      title="New document"
      description="Templates are fully editable starting points."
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
            Create document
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
              <Icon name={template.id === 'mind-map' ? 'grid' : template.id === 'flashcards' ? 'table' : 'note'} size={16} />
            </span>
            <strong>{template.name}</strong>
            <small>{template.description}</small>
            {selected === template.id ? <Badge tone="accent">Selected</Badge> : null}
          </button>
        ))}
      </div>
      <p className="tiny muted">
        Tip: the title field above is applied to the first page; you can rename everything later.
      </p>
    </Modal>
  );
};
