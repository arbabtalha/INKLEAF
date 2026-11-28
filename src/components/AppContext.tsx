import { createContext, useContext } from 'react';
import type { EditorView } from 'prosemirror-view';
import type { AppApi, UIState } from '../app/types';

export interface AppContextValue {
  ui: UIState;
  view: EditorView | null;
  revision: number;
  run: (id: string) => void;
  api: AppApi;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider = AppContext.Provider;

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside the INKLEAF app shell');
  return value;
}
