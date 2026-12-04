import { useEffect } from 'react';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import { Icon, type IconName } from './Icon';
import { IconButton } from './ui';
import type { Route, Theme } from '../lib/types';
import { cn } from '../lib/utils';

const NAV_ITEMS: { route: Route; label: string; icon: IconName }[] = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'study', label: 'Study', icon: 'study' },
  { route: 'tasks', label: 'Tasks', icon: 'tasks' },
  { route: 'vsnote', label: 'VSnote', icon: 'note' },
  { route: 'calendar', label: 'Calendar', icon: 'calendar' },
  { route: 'progress', label: 'Progress', icon: 'progress' },
  { route: 'files', label: 'Files', icon: 'files' },
];

const THEME_ORDER: Theme[] = ['light', 'dark', 'system'];
const THEME_ICON: Record<Theme, IconName> = { light: 'sun', dark: 'moon', system: 'monitor' };
const THEME_LABEL: Record<Theme, string> = {
  light: 'Light theme',
  dark: 'Dark theme',
  system: 'System theme',
};

export const Sidebar = () => {
  const { data, updateSettings, saveState } = useStore();
  const { route, navigate } = useNav();
  const { settings } = data;
  const pendingTasks = data.tasks.filter((task) => task.status !== 'completed').length;
  const collapsed = settings.sidebarCollapsed;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.ctrlKey || event.metaKey;
      if (meta && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.sidebarCollapsed, updateSettings]);

  const nextTheme = THEME_ORDER[(THEME_ORDER.indexOf(settings.theme) + 1) % THEME_ORDER.length];

  return (
    <nav className={cn('sidebar', collapsed && 'sidebar--collapsed')} aria-label="Main navigation">
      <div className="sidebar__nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.route}
            type="button"
            className={cn('nav-item', route === item.route && 'is-active')}
            aria-current={route === item.route ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
            onClick={() => navigate(item.route)}
          >
            <Icon name={item.icon} size={18} />
            <span className="nav-item__label">{item.label}</span>
            {item.route === 'tasks' && pendingTasks > 0 ? (
              <span className="nav-item__count">{pendingTasks}</span>
            ) : null}
          </button>
        ))}
      </div>

      <span className="sidebar__spacer" />

      <div className="sidebar__footer">
        <button
          type="button"
          className={cn('nav-item', route === 'settings' && 'is-active')}
          aria-current={route === 'settings' ? 'page' : undefined}
          title={collapsed ? 'Settings' : undefined}
          onClick={() => navigate('settings')}
        >
          <Icon name="settings" size={18} />
          <span className="nav-item__label">Settings</span>
        </button>
        <div className="sidebar__row">
          <IconButton
            icon={THEME_ICON[settings.theme]}
            label={`${THEME_LABEL[settings.theme]} — switch to ${THEME_LABEL[nextTheme]}`}
            onClick={() => updateSettings({ theme: nextTheme })}
          />
          <IconButton
            icon="sidebar"
            label={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
            onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
          />
          <IconButton
            icon="pin"
            label="Open MiniNote (Ctrl+Shift+M)"
            onClick={() => {
              const event = new KeyboardEvent('keydown', {
                key: 'm',
                ctrlKey: true,
                shiftKey: true,
                bubbles: true,
              });
              window.dispatchEvent(event);
            }}
          />
        </div>
        <div className="sidebar__save">
          <span className={cn('save-dot', saveState === 'saving' && 'is-saving')} />
          <span>{saveState === 'saving' ? 'Saving…' : 'Saved locally'}</span>
        </div>
      </div>
    </nav>
  );
};
