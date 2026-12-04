import type { CSSProperties } from 'react';

export type IconName =
  | 'home'
  | 'study'
  | 'tasks'
  | 'note'
  | 'calendar'
  | 'progress'
  | 'files'
  | 'settings'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-up'
  | 'plus'
  | 'search'
  | 'play'
  | 'pause'
  | 'stop'
  | 'skip'
  | 'close'
  | 'minimize'
  | 'maximize'
  | 'restore'
  | 'more'
  | 'edit'
  | 'trash'
  | 'clock'
  | 'bell'
  | 'tag'
  | 'check'
  | 'arrow-right'
  | 'pin'
  | 'lock'
  | 'eye'
  | 'download'
  | 'upload'
  | 'zoom-in'
  | 'zoom-out'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'list'
  | 'grid'
  | 'filter'
  | 'drag'
  | 'external'
  | 'image'
  | 'table'
  | 'code'
  | 'quote'
  | 'heading'
  | 'bullet'
  | 'checklist'
  | 'link'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'highlight'
  | 'pointer'
  | 'hand'
  | 'shape'
  | 'sticky'
  | 'undo'
  | 'redo'
  | 'target'
  | 'flame'
  | 'coffee'
  | 'timer'
  | 'book'
  | 'folder'
  | 'refresh'
  | 'info'
  | 'warning'
  | 'copy'
  | 'columns'
  | 'sidebar'
  | 'minus'
  | 'send'
  | 'brain'
  | 'font'
  | 'align-left'
  | 'align-center'
  | 'align-right'
  | 'align-justify'
  | 'sparkle'
  | 'shield'
  | 'grip';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const paths: Record<IconName, JSX.Element> = {
  home: <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />,
  study: (
    <>
      <path d="M12 6.5C10.5 5 8.5 4.5 5 4.5v13c3.5 0 5.5.5 7 2 1.5-1.5 3.5-2 7-2v-13c-3.5 0-5.5.5-7 2z" />
      <path d="M12 6.5v13" />
    </>
  ),
  tasks: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="m8 12 2.5 2.5L16 9" />
    </>
  ),
  note: (
    <>
      <path d="M6 3.5h8.5L19 8v12.5H6z" />
      <path d="M14 3.5V8h4.5M9 12h7M9 15.5h5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="2" />
      <path d="M4 10h16M9 3.5v4M15 3.5v4" />
    </>
  ),
  progress: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="m7.5 15 3.5-4 3 2.5 4-6" />
    </>
  ),
  files: (
    <>
      <path d="M3.5 7.5a2 2 0 0 1 2-2h3.2l1.8 2.2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2M12 18.5v2M4.9 7.5l1.7 1M17.4 15.5l1.7 1M4.9 16.5l1.7-1M17.4 8.5l1.7-1" />
    </>
  ),
  'chevron-left': <path d="m14 6-6 6 6 6" />,
  'chevron-right': <path d="m10 6 6 6-6 6" />,
  'chevron-down': <path d="m6 10 6 6 6-6" />,
  'chevron-up': <path d="m6 14 6-6 6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5z" />,
  pause: <path d="M9 5.5v13M15 5.5v13" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  skip: (
    <>
      <path d="M7 5.5v13l9-6.5z" />
      <path d="M18 5.5v13" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  minimize: <path d="M5 12h14" />,
  maximize: <rect x="5.5" y="5.5" width="13" height="13" rx="1.5" />,
  restore: (
    <>
      <rect x="5" y="8" width="11" height="11" rx="1.5" />
      <path d="M8 8V5.5h10.5V16H16" />
    </>
  ),
  more: (
    <>
      <circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  edit: <path d="M4 20h4l10-10-4-4L4 16zM13.5 5.5l4 4" />,
  trash: (
    <>
      <path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  bell: (
    <>
      <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 3.5 1.5 5 1.5 5H5s1.5-1.5 1.5-5z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </>
  ),
  tag: (
    <>
      <path d="M4 12.5 12.5 4H20v7.5L11.5 20z" />
      <circle cx="16" cy="8" r="1.3" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  'arrow-right': <path d="M5 12h14m-6-6 6 6-6 6" />,
  pin: <path d="M9 4h6l-1 6 3 3v1H7v-1l3-3zM12 14v6" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  download: <path d="M12 4v11m-4-4 4 4 4-4M5 19h14" />,
  upload: <path d="M12 20V9m-4 4 4-4 4 4M5 4h14" />,
  'zoom-in': (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M11 8.5v5M8.5 11h5M16 16l4 4" />
    </>
  ),
  'zoom-out': (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M8.5 11h5M16 16l4 4" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M5.2 18.8l1.4-1.4M17.4 6.6l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  monitor: (
    <>
      <rect x="3.5" y="5" width="17" height="11" rx="1.5" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.2" />
      <rect x="13" y="4" width="7" height="7" rx="1.2" />
      <rect x="4" y="13" width="7" height="7" rx="1.2" />
      <rect x="13" y="13" width="7" height="7" rx="1.2" />
    </>
  ),
  filter: <path d="M4 6h16l-6 7v6l-4 2v-8z" />,
  drag: (
    <>
      <circle cx="9" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="17" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="17" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  external: <path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  image: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.4" />
      <path d="m5 17 4.5-4.5 3 3L16 12l4 4" />
    </>
  ),
  table: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M4 10h16M4 14.5h16M10 5v14" />
    </>
  ),
  code: <path d="m9 8-5 4 5 4M15 8l5 4-5 4" />,
  quote: <path d="M9 7H5.5v5H9v5H5M19 7h-3.5v5H19v5h-4" />,
  heading: <path d="M5 5v14M13 5v14M5 12h8M17 9.5c1 0 2 .8 2 2V19" />,
  bullet: (
    <>
      <path d="M9 7h11M9 12h11M9 17h11" />
      <circle cx="4.5" cy="7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="17" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  checklist: (
    <>
      <path d="m3.5 7 1.8 1.8L8.5 5.6M3.5 16l1.8 1.8 3.2-3.2M11 7h10M11 17h10" />
    </>
  ),
  link: <path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1" />,
  bold: <path d="M7 5h6a4 4 0 0 1 0 8H7zM7 13h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M10 5h8M8 19h8M14 5l-4 14" />,
  underline: <path d="M7 5v7a5 5 0 0 0 10 0V5M5 20h14" />,
  highlight: (
    <>
      <path d="m5 15 8-8 4 4-8 8H5z" />
      <path d="M17 20h3" />
    </>
  ),
  undo: <path d="M9 8H4V3M4.5 8A8 8 0 1 1 5 17" />,
  redo: <path d="M15 8h5V3M19.5 8A8 8 0 1 0 19 17" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  flame: <path d="M12 3s5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .5 1.5 1.5 2 2 1.5C12 7 12 5 12 3z" />,
  coffee: (
    <>
      <path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
      <path d="M16 9.5h2a2.5 2.5 0 0 1 0 5h-2M4 22h14" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13" r="7" />
      <path d="M12 10v3l2 1.5M9 3h6" />
    </>
  ),
  book: <path d="M4 4.5h6a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H4zM20 4.5h-6a3 3 0 0 0-3 3V20a2.5 2.5 0 0 1 2.5-2.5H20z" />,
  folder: <path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4L11 8h8A1.5 1.5 0 0 1 20.5 9.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" />,
  refresh: <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  warning: <path d="M12 4 3 19.5h18zM12 10v4M12 17h.01" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="1.5" />
      <path d="M15 9V5.5A1.5 1.5 0 0 0 13.5 4H5.5A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9" />
    </>
  ),
  columns: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M12 5v14" />
    </>
  ),
  sidebar: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M9.5 5v14" />
    </>
  ),
  send: <path d="m4 12 16-8-6 16-2.5-6z" />,
  brain: (
    <>
      <path d="M9.5 4.5A3 3 0 0 0 6.5 7.5 3 3 0 0 0 5 13a3.5 3.5 0 0 0 4.5 5.5V4.5zM14.5 4.5A3 3 0 0 1 17.5 7.5 3 3 0 0 1 19 13a3.5 3.5 0 0 1-4.5 5.5V4.5z" />
    </>
  ),
  font: <path d="M6 19 12 5l6 14M8.5 14h7" />,
  'align-left': <path d="M4 6h16M4 12h10M4 18h13" />,
  'align-center': <path d="M4 6h16M7 12h10M6 18h12" />,
  'align-right': <path d="M4 6h16M10 12h10M7 18h13" />,
  'align-justify': <path d="M4 6h16M4 12h16M4 18h16" />,
  sparkle: <path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2.5 2.5M14.5 14.5 17 17M17 7l-2.5 2.5M9.5 14.5 7 17" />,
  shield: <path d="M12 3.5 19 6v6c0 4.5-3 7-7 8.5C8 19 5 16.5 5 12V6z" />,
  grip: <path d="M9 6h6M9 12h6M9 18h6" />,
  pointer: <path d="M6 4.5 18 11l-5 1.6L10.5 18z" />,
  hand: (
    <>
      <path d="M9 12V6.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v4.5c0 2.5-2 4.5-4.5 4.5H11a4 4 0 0 1-3-1.4l-2.5-4.1a1.6 1.6 0 0 1 2.4-2.1L9 14" />
    </>
  ),
  shape: (
    <>
      <rect x="3.5" y="3.5" width="10" height="10" rx="2" />
      <circle cx="15.5" cy="15.5" r="5" />
    </>
  ),
  sticky: (
    <>
      <path d="M5 4.5h14v9l-5 5H5z" />
      <path d="M14 18.5v-5h5" />
    </>
  ),
};

export const Icon = ({ name, size = 18, className, style }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={style}
    aria-hidden="true"
    focusable="false"
  >
    {paths[name]}
  </svg>
);
