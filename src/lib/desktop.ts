/**
 * Bridge to the Electron shell. When Hafez runs in a plain browser (including
 * the in-chat preview) every call falls back to a sensible web behaviour.
 */

export interface SaveFileRequest {
  defaultName: string;
  /** utf8 text or binary data */
  data: string | Uint8Array;
  filters?: { name: string; extensions: string[] }[];
}

export interface SaveFileResult {
  saved: boolean;
  path?: string;
  error?: string;
}

export interface DesktopBridge {
  isDesktop: true;
  platform: string;
  version: string;
  window: {
    minimize: () => void;
    toggleMaximize: () => void;
    close: () => void;
    setFullscreen: (fullscreen: boolean) => void;
    isFullscreen: () => Promise<boolean>;
    onFullscreenChange: (callback: (fullscreen: boolean) => void) => () => void;
  };
  saveFile: (request: SaveFileRequest) => Promise<SaveFileResult>;
  printToPdf: (html: string, defaultName: string) => Promise<SaveFileResult>;
  notify: (title: string, body: string) => void;
  openExternal: (url: string) => void;
  miniNote: {
    open: () => void;
    close: () => void;
    setOpacity: (opacity: number) => void;
    setAlwaysOnTop: (value: boolean) => void;
    setLocked: (value: boolean) => void;
    isOpen: () => Promise<boolean>;
  };
  onShortcut: (callback: (name: string) => void) => () => void;
}

declare global {
  interface Window {
    hafez?: DesktopBridge;
  }
}

export const desktop = (): DesktopBridge | null =>
  typeof window !== 'undefined' && window.hafez ? window.hafez : null;

export const isDesktop = (): boolean => Boolean(desktop());

export const isMiniWindow = (): boolean =>
  typeof window !== 'undefined' && window.location.hash.startsWith('#/mininote');

export const saveFile = async (
  defaultName: string,
  data: string | Uint8Array,
  filters?: { name: string; extensions: string[] }[],
): Promise<SaveFileResult> => {
  const bridge = desktop();
  if (bridge) return bridge.saveFile({ defaultName, data, filters });

  try {
    const blob =
      typeof data === 'string'
        ? new Blob([data], { type: 'text/plain;charset=utf-8' })
        : new Blob([data as BlobPart]);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = defaultName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    return { saved: true, path: defaultName };
  } catch (error) {
    return { saved: false, error: error instanceof Error ? error.message : 'Download failed' };
  }
};

export const notifySystem = async (title: string, body: string): Promise<void> => {
  const bridge = desktop();
  if (bridge) {
    bridge.notify(title, body);
    return;
  }
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
    return;
  }
  if (Notification.permission === 'default') {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') new Notification(title, { body });
  }
};

export const requestNotificationPermission = async (): Promise<string> => {
  if (desktop()) return 'granted';
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
};

export const openExternalLink = (url: string): void => {
  const bridge = desktop();
  if (bridge) {
    bridge.openExternal(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
};
