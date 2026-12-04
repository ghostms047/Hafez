import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Icon } from './Icon';
import { IconButton, Select } from './ui';
import type { Block, BlockStyle, BlockType, NotePage } from '../lib/types';
import { createBlock } from '../lib/templates';
import { storeAttachment, useAssetUrl } from '../lib/assets';
import { cn, stripHtml } from '../lib/utils';
import { blockStyle } from './NoteView';

const BLOCK_TYPE_OPTIONS: { value: BlockType; label: string }[] = [
  { value: 'heading1', label: 'Heading 1' },
  { value: 'heading2', label: 'Heading 2' },
  { value: 'heading3', label: 'Heading 3' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'bullet', label: 'Bulleted list' },
  { value: 'numbered', label: 'Numbered list' },
  { value: 'checklist', label: 'Checklist' },
  { value: 'quote', label: 'Quote' },
  { value: 'callout', label: 'Callout' },
  { value: 'code', label: 'Code block' },
  { value: 'math', label: 'Math / formula' },
];

interface EditableProps {
  html: string;
  className?: string;
  style?: CSSProperties;
  placeholder?: string;
  onChange: (html: string) => void;
  onEnter: () => void;
  onBackspaceEmpty: () => void;
  onFocus: () => void;
  onPasteImage?: (file: File) => void;
}

const EditableContent = forwardRef<HTMLDivElement, EditableProps>(
  (
    { html, className, style, placeholder, onChange, onEnter, onBackspaceEmpty, onFocus, onPasteImage },
    ref,
  ) => {
    const innerRef = useRef<HTMLDivElement>(null);
    const lastHtml = useRef<string | null>(null);
    useImperativeHandle(ref, () => innerRef.current as HTMLDivElement);

    useEffect(() => {
      const element = innerRef.current;
      if (!element) return;
      if (lastHtml.current === null) {
        element.innerHTML = html;
        lastHtml.current = html;
      } else if (html !== lastHtml.current) {
        element.innerHTML = html;
        lastHtml.current = html;
      }
    });

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        onEnter();
        return;
      }
      if (event.key === 'Backspace' && stripHtml(html).trim().length === 0) {
        event.preventDefault();
        onBackspaceEmpty();
      }
    };

    return (
      <div
        ref={innerRef}
        className={cn('block__text', className)}
        style={style}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        spellCheck
        data-placeholder={placeholder}
        dir="auto"
        onInput={(event) => {
          const next = event.currentTarget.innerHTML;
          lastHtml.current = next;
          onChange(next);
        }}
        onKeyDown={handleKeyDown}
        onFocus={onFocus}
        onPaste={(event) => {
          if (!onPasteImage) return;
          const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith('image/'));
          if (file) {
            event.preventDefault();
            onPasteImage(file);
          }
        }}
      />
    );
  },
);
EditableContent.displayName = 'EditableContent';

const splitAtCaret = (element: HTMLElement): { before: string; after: string } => {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return { before: element.innerHTML, after: '' };
  const range = selection.getRangeAt(0);
  const afterRange = range.cloneRange();
  afterRange.selectNodeContents(element);
  afterRange.setStart(range.endContainer, range.endOffset);
  const fragment = afterRange.extractContents();
  const holder = document.createElement('div');
  holder.appendChild(fragment);
  return { before: element.innerHTML, after: holder.innerHTML };
};

const BlockImage = ({ block }: { block: Block }) => {
  const url = useAssetUrl(block.image?.attachmentId);
  if (!url) return <p className="faint tiny">Loading image…</p>;
  return (
    <img
      className="note-image"
      src={url}
      alt={block.image?.alt ?? ''}
      style={{ width: `${Math.min(block.image?.width ?? 420, 100)}%` }}
    />
  );
};

const TableEditor = ({
  block,
  onChange,
}: {
  block: Block;
  onChange: (table: NonNullable<Block['table']>) => void;
}) => {
  const table = block.table ?? { rows: [['', ''], ['', '']], header: true };
  const updateCell = (rowIndex: number, cellIndex: number, value: string) => {
    const rows = table.rows.map((row) => [...row]);
    rows[rowIndex][cellIndex] = value;
    onChange({ ...table, rows });
  };
  return (
    <div className="table-editor">
      <table className="note-table">
        {table.header ? (
          <thead>
            <tr>
              {table.rows[0].map((cell, cellIndex) => (
                <th key={cellIndex}>
                  <div
                    className="table-editor__cell"
                    contentEditable
                    suppressContentEditableWarning
                    dir="auto"
                    onBlur={(event) => updateCell(0, cellIndex, event.currentTarget.innerHTML)}
                    dangerouslySetInnerHTML={{ __html: cell || '' }}
                  />
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {table.rows.slice(table.header ? 1 : 0).map((row, rowOffset) => {
            const rowIndex = table.header ? rowOffset + 1 : rowOffset;
            return (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>
                    <div
                      className="table-editor__cell"
                      contentEditable
                      suppressContentEditableWarning
                      dir="auto"
                      onBlur={(event) => updateCell(rowIndex, cellIndex, event.currentTarget.innerHTML)}
                      dangerouslySetInnerHTML={{ __html: cell || '' }}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="table-editor__controls">
        <button
          type="button"
          onClick={() => onChange({ ...table, rows: [...table.rows, Array(table.rows[0]?.length ?? 2).fill('')] })}
        >
          + Row
        </button>
        <button
          type="button"
          onClick={() => onChange({ ...table, rows: table.rows.map((row) => [...row, '']) })}
        >
          + Column
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({
              rows: table.rows.map((row) => row.slice(0, Math.max(1, row.length - 1))),
              header: table.header,
            })
          }
        >
          − Column
        </button>
        <button type="button" onClick={() => onChange({ ...table, header: !table.header })}>
          {table.header ? 'Remove header' : 'Use header row'}
        </button>
      </div>
    </div>
  );
};

export interface NoteEditorHandle {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export const NoteEditor = ({
  page,
  onChange,
  activeBlockId,
  onActiveBlockChange,
  registerHistory,
}: {
  page: NotePage;
  onChange: (blocks: Block[]) => void;
  activeBlockId: string | null;
  onActiveBlockChange: (id: string | null) => void;
  registerHistory: (api: { undo: () => void; redo: () => void }) => void;
}) => {
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const blocksRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const history = useRef<{ stack: Block[][]; index: number; lastPush: number }>({
    stack: [page.blocks],
    index: 0,
    lastPush: 0,
  });
  const applyingHistory = useRef(false);

  const commit = (blocks: Block[]) => {
    if (!applyingHistory.current) {
      const now = Date.now();
      const entry = history.current;
      // Coalesce rapid typing into a single undo step.
      if (now - entry.lastPush > 700) {
        entry.stack = entry.stack.slice(0, entry.index + 1);
        entry.stack.push(blocks);
        entry.index = entry.stack.length - 1;
        entry.lastPush = now;
        if (entry.stack.length > 60) {
          entry.stack.shift();
          entry.index -= 1;
        }
      } else {
        entry.stack[entry.index] = blocks;
      }
    }
    onChange(blocks);
  };

  const undo = () => {
    const entry = history.current;
    if (entry.index <= 0) return;
    entry.index -= 1;
    applyingHistory.current = true;
    onChange(entry.stack[entry.index]);
    applyingHistory.current = false;
  };

  const redo = () => {
    const entry = history.current;
    if (entry.index >= entry.stack.length - 1) return;
    entry.index += 1;
    applyingHistory.current = true;
    onChange(entry.stack[entry.index]);
    applyingHistory.current = false;
  };

  useEffect(() => {
    registerHistory({ undo, redo });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  useEffect(() => {
    if (!pendingFocus) return;
    const element = blocksRef.current?.querySelector<HTMLElement>(
      `[data-block-id="${pendingFocus}"] .block__text`,
    );
    if (element) {
      element.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(element);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    setPendingFocus(null);
  }, [pendingFocus, page.blocks]);

  const updateBlock = (id: string, patch: Partial<Block>) => {
    commit(page.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)));
  };

  const insertAfter = (id: string, block: Block, focus = false) => {
    const index = page.blocks.findIndex((item) => item.id === id);
    const next = [...page.blocks];
    next.splice(index + 1, 0, block);
    commit(next);
    if (focus) setPendingFocus(block.id);
  };

  const removeBlock = (id: string) => {
    if (page.blocks.length <= 1) {
      commit([createBlock('paragraph', '')]);
      return;
    }
    const index = page.blocks.findIndex((block) => block.id === id);
    const previous = page.blocks[Math.max(0, index - 1)];
    commit(page.blocks.filter((block) => block.id !== id));
    if (previous) setPendingFocus(previous.id);
  };

  const changeType = (id: string, type: BlockType) => {
    const block = page.blocks.find((item) => item.id === id);
    if (!block) return;
    if (type === 'table') {
      updateBlock(id, { type, table: { rows: [['', ''], ['', ''], ['', '']], header: true } });
      return;
    }
    if (type === 'divider') {
      updateBlock(id, { type, text: '' });
      return;
    }
    updateBlock(id, { type });
  };

  const addBlock = (type: BlockType) => {
    const block =
      type === 'table'
        ? createBlock('table', '', { table: { rows: [['', ''], ['', ''], ['', '']], header: true } })
        : type === 'divider'
          ? createBlock('divider', '')
          : createBlock(type, '');
    insertAfter(activeBlockId ?? page.blocks[page.blocks.length - 1].id, block, true);
  };

  const activeBlock = page.blocks.find((block) => block.id === activeBlockId);

  const applyAlignment = (align: NonNullable<BlockStyle['align']>) => {
    if (!activeBlock) return;
    updateBlock(activeBlock.id, { style: { ...activeBlock.style, align } });
  };

  const handlePasteImage = async (blockId: string, file: File) => {
    const stored = await storeAttachment(file);
    insertAfter(blockId, createBlock('image', '', {
      image: { attachmentId: stored.id, alt: file.name, width: 420 },
    }));
  };

  return (
    <div className="editor">
      <div className="editor__toolbar" role="toolbar" aria-label="Formatting">
        <Select
          aria-label="Block type"
          className="editor__type"
          value={activeBlock?.type ?? 'paragraph'}
          onChange={(event) => {
            if (activeBlock) changeType(activeBlock.id, event.target.value as BlockType);
          }}
        >
          {BLOCK_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <span className="toolbar-divider" />
        <IconButton
          icon="bold"
          label="Bold (Ctrl+B)"
          onClick={() => document.execCommand('bold')}
          disabled={!activeBlock}
          className="editor__format"
        />
        <IconButton
          icon="italic"
          label="Italic (Ctrl+I)"
          onClick={() => document.execCommand('italic')}
          disabled={!activeBlock}
        />
        <IconButton
          icon="underline"
          label="Underline (Ctrl+U)"
          onClick={() => document.execCommand('underline')}
          disabled={!activeBlock}
        />
        <IconButton
          icon="highlight"
          label="Highlight selection"
          onClick={() => document.execCommand('hiliteColor', false, 'var(--accent-soft)')}
          disabled={!activeBlock}
        />
        <span className="toolbar-divider" />
        <IconButton icon="align-left" label="Align left" onClick={() => applyAlignment('left')} disabled={!activeBlock} />
        <IconButton icon="align-center" label="Align centre" onClick={() => applyAlignment('center')} disabled={!activeBlock} />
        <IconButton icon="align-right" label="Align right" onClick={() => applyAlignment('right')} disabled={!activeBlock} />
        <span className="toolbar-divider" />
        <IconButton icon="table" label="Insert table" onClick={() => addBlock('table')} />
        <IconButton
          icon="image"
          label="Insert image"
          onClick={() => imageInput.current?.click()}
        />
        <IconButton icon="code" label="Insert code block" onClick={() => addBlock('code')} />
        <IconButton icon="quote" label="Insert callout" onClick={() => addBlock('callout')} />
        <IconButton icon="checklist" label="Insert checklist" onClick={() => addBlock('checklist')} />
        <span className="grow" />
        <IconButton icon="undo" label="Undo (Ctrl+Z)" onClick={undo} />
        <IconButton icon="redo" label="Redo (Ctrl+Shift+Z)" onClick={redo} />
        <input
          ref={imageInput}
          type="file"
          accept="image/*"
          hidden
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file || !activeBlock) return;
            const stored = await storeAttachment(file);
            insertAfter(activeBlock.id, createBlock('image', '', {
              image: { attachmentId: stored.id, alt: file.name, width: 420 },
            }));
          }}
        />
      </div>

      <div className="editor__canvas" ref={blocksRef}>
        <div className="page-surface page-surface--editor">
          {page.blocks.map((block, index) => {
            const isActive = block.id === activeBlockId;
            return (
              <div
                key={block.id}
                data-block-id={block.id}
                className={cn(
                  'block-wrap',
                  isActive && 'is-active',
                  dragging === block.id && 'is-dragging',
                )}
                draggable
                onDragStart={(event) => {
                  setDragging(block.id);
                  event.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => setDragging(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (!dragging || dragging === block.id) return;
                  const from = page.blocks.findIndex((item) => item.id === dragging);
                  const to = index;
                  const next = [...page.blocks];
                  const [moved] = next.splice(from, 1);
                  next.splice(to, 0, moved);
                  commit(next);
                  setDragging(null);
                }}
              >
                <div className="block-tools" aria-hidden={!isActive}>
                  <span className="block-tools__grip" title="Drag to reorder">
                    <Icon name="drag" size={13} />
                  </span>
                  <button type="button" title="Delete block" onClick={() => removeBlock(block.id)}>
                    <Icon name="trash" size={13} />
                  </button>
                </div>

                {block.type === 'table' ? (
                  <TableEditor block={block} onChange={(table) => updateBlock(block.id, { table })} />
                ) : block.type === 'divider' ? (
                  <hr className="block-divider" />
                ) : block.type === 'image' ? (
                  <BlockImage block={block} />
                ) : block.type === 'code' || block.type === 'math' ? (
                  <EditableContent
                    key={block.id}
                    html={block.text}
                    className={block.type === 'code' ? 'block-code' : 'block-math'}
                    placeholder={block.type === 'code' ? 'Code…' : 'Formula, e.g. E = mc^2'}
                    onFocus={() => onActiveBlockChange(block.id)}
                    onChange={(html) => updateBlock(block.id, { text: html.replace(/<[^>]*>/g, '') })}
                    onEnter={() => insertAfter(block.id, createBlock(block.type, ''), true)}
                    onBackspaceEmpty={() => removeBlock(block.id)}
                  />
                ) : (
                  <div
                    className={cn(
                      'block-editable',
                      `block-editable--${block.type}`,
                      block.checked && 'is-checked',
                    )}
                    style={{ ...blockStyle(block) }}
                  >
                    {block.type === 'checklist' ? (
                      <input
                        type="checkbox"
                        className="block-check__box"
                        checked={Boolean(block.checked)}
                        aria-label="Toggle checklist item"
                        onChange={(event) => updateBlock(block.id, { checked: event.target.checked })}
                      />
                    ) : block.type === 'bullet' || block.type === 'numbered' ? (
                      <span className="block-line__marker" aria-hidden="true">
                        {block.type === 'bullet' ? '•' : `${index + 1}.`}
                      </span>
                    ) : null}
                    <EditableContent
                      key={block.id}
                      html={block.text}
                      placeholder={
                        block.type === 'heading1'
                          ? 'Heading'
                          : block.type === 'heading2'
                            ? 'Subheading'
                            : block.type === 'heading3'
                              ? 'Small heading'
                              : block.type === 'quote'
                                ? 'Quote'
                                : block.type === 'callout'
                                  ? 'Callout — something worth remembering'
                                  : 'Type something, or press Enter for a new block'
                      }
                      onFocus={() => onActiveBlockChange(block.id)}
                      onChange={(html) => updateBlock(block.id, { text: html })}
                      onEnter={() => {
                        const element = blocksRef.current?.querySelector<HTMLElement>(
                          `[data-block-id="${block.id}"] .block__text`,
                        );
                        if (!element) {
                          insertAfter(block.id, createBlock('paragraph', ''), true);
                          return;
                        }
                        const { before, after } = splitAtCaret(element);
                        updateBlock(block.id, { text: before });
                        insertAfter(block.id, createBlock(block.type === 'checklist' ? 'checklist' : 'paragraph', after), true);
                      }}
                      onBackspaceEmpty={() => removeBlock(block.id)}
                      onPasteImage={(file) => void handlePasteImage(block.id, file)}
                    />
                  </div>
                )}
              </div>
            );
          })}
          <button
            type="button"
            className="editor__add-line"
            onClick={() => addBlock('paragraph')}
          >
            <Icon name="plus" size={14} /> Add block
          </button>
        </div>
      </div>
    </div>
  );
};
