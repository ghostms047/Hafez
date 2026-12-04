import { useState } from 'react';
import { Icon } from './Icon';
import { desktop } from '../lib/desktop';

export const TitleBar = ({ context, saving }: { context: string; saving: boolean }) => {
  const bridge = desktop();
  const [maximized, setMaximized] = useState(false);

  return (
    <header className="titlebar">
      <div className="titlebar__brand">
        <span className="titlebar__mark">H</span>
        <span>Hafez</span>
      </div>
      <span className="titlebar__divider" />
      <span className="titlebar__context">
        {context}
        <span className="titlebar__save">
          <span className={saving ? 'save-dot is-saving' : 'save-dot'} />
          {saving ? 'Saving' : 'Saved locally'}
        </span>
      </span>
      <span className="titlebar__spacer" />
      {bridge ? (
        <div className="window-controls">
          <button
            type="button"
            className="window-controls__btn"
            aria-label="Minimize"
            title="Minimize"
            onClick={() => bridge.window.minimize()}
          >
            <Icon name="minimize" size={15} />
          </button>
          <button
            type="button"
            className="window-controls__btn"
            aria-label={maximized ? 'Restore' : 'Maximize'}
            title={maximized ? 'Restore' : 'Maximize'}
            onClick={() => {
              bridge.window.toggleMaximize();
              setMaximized((value) => !value);
            }}
          >
            <Icon name={maximized ? 'restore' : 'maximize'} size={14} />
          </button>
          <button
            type="button"
            className="window-controls__btn window-controls__btn--close"
            aria-label="Close"
            title="Close"
            onClick={() => bridge.window.close()}
          >
            <Icon name="close" size={15} />
          </button>
        </div>
      ) : (
        <span className="titlebar__badge" title="Hafez is running in the browser preview">
          <Icon name="monitor" size={14} /> Web preview
        </span>
      )}
    </header>
  );
};
