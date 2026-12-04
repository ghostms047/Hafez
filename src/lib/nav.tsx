import { createContext, useContext } from 'react';
import type { Route, Task } from './types';

export interface NavApi {
  route: Route;
  navigate: (route: Route) => void;
  openTaskDialog: (task?: Task | null) => void;
  openNote: (documentId?: string) => void;
  openMiniNote: () => void;
  studyTask: (task: Task) => void;
}

export const NavContext = createContext<NavApi>({
  route: 'home',
  navigate: () => undefined,
  openTaskDialog: () => undefined,
  openNote: () => undefined,
  openMiniNote: () => undefined,
  studyTask: () => undefined,
});

export const useNav = (): NavApi => useContext(NavContext);
