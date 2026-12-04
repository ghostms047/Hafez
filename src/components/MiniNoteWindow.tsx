import { useEffect } from 'react';
import { useStore } from '../lib/store';
import { MiniNoteSurface } from './MiniNote';
import { NavContext, type NavApi } from '../lib/nav';
import { useToast } from './ui';
import { desktop } from '../lib/desktop';

/**
 * Renderer for the separate always-on-top Electron window (loaded with
 * `#/mininote`). It shares the same local database as the main window.
 */
export const MiniNoteWindow = () => {
  const { data } = useStore();
  const toast = useToast();
  const bridge = desktop();

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const theme = data.settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : data.settings.theme;
      root.dataset.theme = theme;
      root.dataset.accent = data.settings.accent;
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [data.settings.theme, data.settings.accent]);

  useEffect(() => {
    if (bridge) bridge.miniNote.setOpacity(data.settings.mini.opacity);
  }, [bridge, data.settings.mini.opacity]);

  const navValue: NavApi = {
    route: 'vsnote',
    navigate: () => undefined,
    openTaskDialog: () => toast('Open the main Hafez window to edit tasks', 'accent'),
    openNote: () => undefined,
    openMiniNote: () => undefined,
    studyTask: () => undefined,
  };

  return (
    <NavContext.Provider value={navValue}>
      <div className="mini-window-root">
        <MiniNoteSurface
          variant="window"
          onClose={() => {
            if (bridge) bridge.miniNote.close();
            else window.close();
          }}
        />
      </div>
    </NavContext.Provider>
  );
};
