import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { MiniNoteWindow } from './components/MiniNoteWindow';
import { StoreProvider } from './lib/store';
import { ToastProvider } from './components/ui';
import { isMiniWindow } from './lib/desktop';
import './styles/base.css';
import './styles/modules.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing');

const mini = isMiniWindow();

createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <ToastProvider>{mini ? <MiniNoteWindow /> : <App />}</ToastProvider>
    </StoreProvider>
  </StrictMode>,
);
