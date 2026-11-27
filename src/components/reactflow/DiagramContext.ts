import { createContext, useContext } from 'react';
import type { DiagramKind } from '../../api/Diagrams';

/** Kind of the diagram being edited; some elements (lifelines, messages) are drawn differently per kind. */
export const DiagramKindContext = createContext<DiagramKind>('class');
export const useDiagramKind = () => useContext(DiagramKindContext);
