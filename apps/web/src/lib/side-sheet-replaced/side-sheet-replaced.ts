import { createContext } from 'react';

export const SideSheetReplacedContext = createContext<() => boolean>(() => false);
