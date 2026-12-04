import type { CSSProperties } from 'react';
import type { Block, NotePage } from '../lib/types';
import { useAssetUrl } from '../lib/assets';
import { cn } from '../lib/utils';

export const blockStyle = (block: Block): CSSProperties => {
  const style = block.style ?? {};
  return {
    textAlign: style.align,
    color: style.color === 'muted' ? 'var(--text-muted)' : style.color === 'accent' ? 'var(--accent-text)' : style.color,
    background: style.highlight,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize ? `${style.fontSize}px` : undefined,
    fontWeight: style.fontWeight,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing ? `${style.letterSpacing}px` : undefined,
  };
};

const BlockImage = ({ block }: { block: Block }) => {
  const url = useAssetUrl(block.image?.attachmentId);
  const src = block.image?.src ?? url;
  if (!src) return <p className="muted">[image unavailable]</p>;
  return (
    <img
      className="note-image"
      src={src}
      alt={block.image?.alt ?? ''}
      style={{ width: block.image?.width ? Math.min(block.image.width, 100) : 420 }}
    />
  );
};

export const BlockView = ({ block }: { block: Block }) => {
  const style = blockStyle(block);
  if (block.type === 'divider') return <hr className="block-divider" />;
  if (block.type === 'image') return <BlockImage block={block} />;
  if (block.type === 'table') {
    const rows = block.table?.rows ?? [];
    const header = block.table?.header ? rows[0] : undefined;
    const body = block.table?.header ? rows.slice(1) : rows;
    return (
      <div className="note-table-wrap">
        <table className="note-table">
          {header ? (
            <thead>
              <tr>
                {header.map((cell, index) => (
                  <th key={index} dangerouslySetInnerHTML={{ __html: cell || '&nbsp;' }} />
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {body.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} dangerouslySetInnerHTML={{ __html: cell || '&nbsp;' }} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (block.type === 'code' || block.type === 'math') {
    const Tag = block.type === 'code' ? 'pre' : 'div';
    return (
      <Tag className={block.type === 'code' ? 'block-code' : 'block-math'} style={style}>
        {block.text}
      </Tag>
    );
  }

  const html = block.text || '<span class="faint">—</span>';
  switch (block.type) {
    case 'heading1':
      return <h1 className="block block-h1" style={style} dangerouslySetInnerHTML={{ __html: block.text }} />;
    case 'heading2':
      return <h2 className="block block-h2" style={style} dangerouslySetInnerHTML={{ __html: block.text }} />;
    case 'heading3':
      return <h3 className="block block-h3" style={style} dangerouslySetInnerHTML={{ __html: block.text }} />;
    case 'quote':
      return <blockquote className="block block-quote" style={style} dangerouslySetInnerHTML={{ __html: html }} />;
    case 'callout':
      return <div className="block block-callout" style={style} dangerouslySetInnerHTML={{ __html: html }} />;
    case 'bullet':
      return (
        <div className="block block-line" style={style}>
          <span className="block-line__marker">•</span>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      );
    case 'numbered':
      return (
        <div className="block block-line" style={style}>
          <span className="block-line__marker">1.</span>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      );
    case 'checklist':
      return (
        <div className={cn('block block-line block-check', block.checked && 'is-checked')} style={style}>
          <span className="block-line__marker" aria-hidden="true">
            {block.checked ? '☑' : '☐'}
          </span>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      );
    default:
      return <p className="block" style={style} dangerouslySetInnerHTML={{ __html: html }} />;
  }
};

export const PageView = ({
  page,
  className,
  zoom = 1,
}: {
  page: NotePage;
  className?: string;
  zoom?: number;
}) => (
  <div className={cn('page-surface', className)} style={{ fontSize: `${14 * zoom}px` }}>
    {page.blocks.map((block) => (
      <BlockView key={block.id} block={block} />
    ))}
  </div>
);
