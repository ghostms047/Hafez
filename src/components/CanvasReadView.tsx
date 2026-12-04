/**
 * A readable, in-flow rendering of a canvas board.
 * Used by MiniNote (the full infinite canvas is not practical in a small
 * always-on-top window) and by text exports.
 */

import type { CanvasNode, CanvasState } from '../lib/types';
import { canvasConnections, readableOrder } from '../lib/canvas';
import { useAssetUrl } from '../lib/assets';
import { cn } from '../lib/utils';

const ReadImage = ({ node }: { node: CanvasNode }) => {
  const url = useAssetUrl(node.image?.attachmentId);
  if (!url) return <p className="cv-read__missing">[{node.image?.alt || 'image'} unavailable]</p>;
  return <img className="cv-read__image" src={url} alt={node.image?.alt ?? ''} />;
};

const ReadNode = ({ node }: { node: CanvasNode }) => {
  if (node.kind === 'image') return <ReadImage node={node} />;

  if (node.kind === 'checklist') {
    return (
      <div className="cv-read__node">
        {node.label ? <span className="cv-read__label">{node.label}</span> : null}
        <ul className="cv-read__checks">
          {(node.items ?? []).map((item) => (
            <li key={item.id} className={cn(item.done && 'is-done')}>
              <span aria-hidden="true">{item.done ? '☑' : '☐'}</span> {item.text}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const isHeading = node.kind === 'heading';
  return (
    <div className={cn('cv-read__node', `cv-read__node--${node.kind}`)}>
      {node.label ? <span className="cv-read__label">{node.label}</span> : null}
      {node.text ? (
        <div
          className={cn(
            isHeading && 'cv-read__heading',
            node.kind === 'formula' && 'cv-read__formula',
            node.kind === 'question' && 'cv-read__question',
          )}
          dangerouslySetInnerHTML={{ __html: node.text }}
        />
      ) : (
        <p className="cv-read__empty">Empty {node.kind}</p>
      )}
    </div>
  );
};

export const CanvasReadView = ({
  canvas,
  className,
  zoom = 1,
}: {
  canvas: CanvasState;
  className?: string;
  zoom?: number;
}) => {
  const nodes = readableOrder(canvas.nodes);
  const connections = canvasConnections(canvas);

  return (
    <div className={cn('cv-read', className)} style={{ fontSize: `${14 * zoom}px` }}>
      {nodes.length === 0 ? <p className="cv-read__empty">This board is empty.</p> : null}
      {nodes.map((node) => (
        <ReadNode key={node.id} node={node} />
      ))}
      {connections.length ? (
        <section className="cv-read__links">
          <h3 className="cv-read__links-title">Connections</h3>
          {connections.map((connection, index) => (
            <p key={`${connection.from}-${connection.to}-${index}`}>
              {connection.from} <span className="cv-read__arrow">→</span> {connection.to}
              {connection.label ? <span className="cv-read__link-label"> ({connection.label})</span> : null}
            </p>
          ))}
        </section>
      ) : null}
    </div>
  );
};
