import { contextBridge, ipcRenderer } from 'electron';

const bridge = {
  isDesktop: true as const,
  platform: process.platform,
  version: process.versions.electron,
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    close: () => ipcRenderer.send('window:close'),
    setFullscreen: (fullscreen: boolean) => ipcRenderer.send('window:set-fullscreen', fullscreen),
    isFullscreen: () => ipcRenderer.invoke('window:is-fullscreen') as Promise<boolean>,
    onFullscreenChange: (callback: (fullscreen: boolean) => void) => {
      const listener = (_event: unknown, value: boolean) => callback(value);
      ipcRenderer.on('window:fullscreen', listener);
      return () => ipcRenderer.removeListener('window:fullscreen', listener);
    },
  },
  saveFile: (request: {
    defaultName: string;
    data: string | Uint8Array;
    filters?: { name: string; extensions: string[] }[];
  }) => ipcRenderer.invoke('file:save', request),
  printToPdf: (html: string, defaultName: string) =>
    ipcRenderer.invoke('file:print-pdf', { html, defaultName }),
  notify: (title: string, body: string) => ipcRenderer.send('notify', { title, body }),
  openExternal: (url: string) => ipcRenderer.send('shell:open', url),
  miniNote: {
    open: () => ipcRenderer.send('mini:open'),
    close: () => ipcRenderer.send('mini:close'),
    setOpacity: (opacity: number) => ipcRenderer.send('mini:opacity', opacity),
    setAlwaysOnTop: (value: boolean) => ipcRenderer.send('mini:always-on-top', value),
    setLocked: (value: boolean) => ipcRenderer.send('mini:locked', value),
    isOpen: () => ipcRenderer.invoke('mini:is-open') as Promise<boolean>,
  },
  onShortcut: (callback: (name: string) => void) => {
    const shortcutListener = (_event: unknown, name: string) => callback(name);
    const navigateListener = (_event: unknown, route: string) => callback(`navigate:${route}`);
    ipcRenderer.on('app:shortcut', shortcutListener);
    ipcRenderer.on('app:navigate', navigateListener);
    return () => {
      ipcRenderer.removeListener('app:shortcut', shortcutListener);
      ipcRenderer.removeListener('app:navigate', navigateListener);
    };
  },
};

contextBridge.exposeInMainWorld('hafez', bridge);
