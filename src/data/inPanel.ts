import { createContext, useContext } from 'react';
import type { Route } from '../router';
import type { Size } from './media';

// What a page asks the window, a panel answers for the pages in it (data/panels.ts). Three apart, so a page isn't drawn
// again for something it doesn't use.
export const PanelSize = createContext<Size | null>(null);
export const PanelRoute = createContext<Route | null>(null);
export interface In { id: number; /** There are others. */ many: boolean; /** It has the whole window for now. */ full: boolean }
export const PanelIn = createContext<In | null>(null);
/** The panel this is in, if it's in one. */
export const usePanel = (): In | null => useContext(PanelIn);
