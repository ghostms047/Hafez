import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import { desktop } from '../lib/desktop';
import { Icon } from './Icon';
import { IconButton, Select } from './ui';
import { PageView } from './NoteView';
import { CanvasReadView } from './CanvasReadView';
import { cn } from '../lib/utils';

interface MiniNoteProps {
  variant: 'floating' | 'window';
  onClose: () => void;
}

/**
 * MiniNote: a small, always-available view of one note page.
 * In the desktop build this is a real always-on-top window; in the browser
 * preview it floats above the app so the behaviour is still inspectable.
 */
export const MiniNoteSurface = ({ variant, onClose }: MiniNoteProps) => {
  const { data, updateSettings } = useStore();
  const { navigate, openNote } = useNav();
  const mini = data.settings.mini;
  const bridge = desktop();
  const [familiarity, setFamiliarity] = useState(false);
  const [paused, setPaused] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const document = useMemo(
    () => data.documents.find((doc) => doc.id === mini.documentId) ?? data.documents[0],
    [data.documents, mini.documentId],
  );
  const page = useMemo(
    () => document?.pages.find((item) => item.id === mini.pageId) ?? document?.pages[0],
    [document, mini.pageId],
  );

  useEffect(() => {
    if (!document) return;
    if (mini.documentId !== document.id) {
      updateSettings({ mini: { ...mini, documentId: document.id } });
    }
    if (page && mini.pageId !== page.id) {
      updateSettings({ mini: { ...mini, pageId: page.id } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document?.id, page?.id]);

  useEffect(() => {
    if (bridge) bridge.miniNote.setOpacity(mini.opacity);
  }, [bridge, mini.opacity]);

  useEffect(() => {
    if (bridge) bridge.miniNote.setAlwaysOnTop(mini.alwaysOnTop);
  }, [bridge, mini.alwaysOnTop]);

  useEffect(() => {
    if (bridge) bridge.miniNote.setLocked(mini.locked);
  }, [bridge, mini.locked]);

  useEffect(() => {
    if (!mini.autoScroll || paused || familiarity) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const element = contentRef.current;
      if (element) {
        const delta = ((now - last) / 1000) * 18 * mini.autoScrollSpeed;
        element.scrollTop += delta;
        if (element.scrollTop + element.clientHeight >= element.scrollHeight - 1) {
          element.scrollTop = 0;
        }
      }
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [familiarity, mini.autoScroll, mini.autoScrollSpeed, paused]);

  const patchMini = (patch: Partial<typeof mini>) => updateSettings({ mini: { ...mini, ...patch } });

  return (
    <aside
      className={cn(
        'mininote',
        variant === 'floating' ? 'mininote--floating' : 'mininote--window',
        familiarity && 'mininote--familiarity',
        mini.locked && 'is-locked',
      )}
      style={variant === 'floating' ? { opacity: mini.opacity } : undefined}
      aria-label="MiniNote study window"
    >
      <header className="mininote__chrome mininote__header">
        <span className="mininote__brand">
          <Icon name="pin" size={14} />
          MiniNote
        </span>
        <span className="grow" />
        <IconButton
          icon="eye"
          label={familiarity ? 'Leave familiarity mode' : 'Familiarity mode'}
          active={familiarity}
          size={15}
          onClick={() => setFamiliarity((value) => !value)}
        />
        <IconButton
          icon="lock"
          label={mini.locked ? 'Unlock position' : 'Lock position'}
          active={mini.locked}
          size={15}
          onClick={() => patchMini({ locked: !mini.locked })}
        />
        <IconButton
          icon="pin"
          label={mini.alwaysOnTop ? 'Unpin (stop staying on top)' : 'Pin on top'}
          active={mini.alwaysOnTop}
          size={15}
          onClick={() => patchMini({ alwaysOnTop: !mini.alwaysOnTop })}
        />
        <IconButton icon="close" label="Close MiniNote" size={15} onClick={onClose} />
      </header>

      <div className="mininote__chrome mininote__selectors">
        <Select
          aria-label="Note document"
          value={document?.id ?? ''}
          onChange={(event) => patchMini({ documentId: event.target.value, pageId: undefined })}
        >
          {data.documents.map((doc) => (
            <option key={doc.id} value={doc.id}>
              {doc.title}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Note page"
          value={page?.id ?? ''}
          onChange={(event) => patchMini({ pageId: event.target.value })}
        >
          {document?.pages.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </Select>
      </div>

      <div className="mininote__content" ref={contentRef}>
        {page?.canvas ? (
          <CanvasReadView
            canvas={page.canvas}
            zoom={mini.zoom * mini.fontScale}
            className="cv-read--mini"
          />
        ) : page ? (
          <PageView
            page={page}
            zoom={mini.zoom * mini.fontScale}
            className="page-surface--mini"
          />
        ) : (
          <p className="mininote__empty">No note selected. Create a board in VSnote first.</p>
        )}
      </div>

      <footer className="mininote__chrome mininote__footer">
        <div className="mininote__row">
          <IconButton
            icon="zoom-out"
            label="Smaller text"
            size={15}
            onClick={() => patchMini({ zoom: Math.max(0.6, Number((mini.zoom - 0.1).toFixed(2))) })}
          />
          <span className="tiny muted">{Math.round(mini.zoom * 100)}%</span>
          <IconButton
            icon="zoom-in"
            label="Larger text"
            size={15}
            onClick={() => patchMini({ zoom: Math.min(2, Number((mini.zoom + 0.1).toFixed(2))) })}
          />
          <span className="mininote__divider" />
          <IconButton
            icon={mini.autoScroll && !paused ? 'pause' : 'play'}
            label={mini.autoScroll && !paused ? 'Pause auto-scroll' : 'Auto-scroll'}
            size={15}
            active={mini.autoScroll && !paused}
            onClick={() => {
              if (mini.autoScroll && !paused) {
                setPaused(true);
              } else {
                setPaused(false);
                patchMini({ autoScroll: true });
              }
            }}
          />
          <IconButton
            icon="eye"
            label={familiarity ? 'Leave familiarity mode' : 'Enter familiarity mode'}
            size={15}
            active={familiarity}
            onClick={() => setFamiliarity((value) => !value)}
          />
          {variant === 'floating' ? (
            <IconButton
              icon="external"
              label="Open in VSnote"
              size={15}
              onClick={() => {
                if (document) openNote(document.id);
                else navigate('vsnote');
                onClose();
              }}
            />
          ) : null}
        </div>
        <label className="mininote__opacity">
          <span className="tiny muted">Opacity</span>
          <input
            type="range"
            min={0.45}
            max={1}
            step={0.01}
            value={mini.opacity}
            aria-label="Window opacity"
            onChange={(event) => patchMini({ opacity: Number(event.target.value) })}
          />
        </label>
      </footer>

      {familiarity ? (
        <button type="button" className="mininote__exit" onClick={() => setFamiliarity(false)}>
          Exit familiarity
        </button>
      ) : null}
    </aside>
  );
};
