import { createContext, useContext } from 'react';
import type { DiagramKind } from '../../api/Diagrams';
import type { ClassLevel } from '../../api/Uml';

/** Kind of the diagram being edited; some elements (lifelines, messages) are drawn differently per kind. */
export const DiagramKindContext = createContext<DiagramKind>('class');
export const useDiagramKind = () => useContext(DiagramKindContext);

/** Class diagrams: analysis (OOA) or design (OOD) level; OOA hides the design details. */
export const ClassLevelContext = createContext<ClassLevel>('ood');
/** True while an OOA class diagram is shown. */
export function useAnalysis() {
  const level = useContext(ClassLevelContext);
  const kind = useContext(DiagramKindContext);
  return level === 'ooa' && kind === 'class';
}

/** Selected block of a structogram (shared by the canvas and the outline editor in the inspector). */
export const StructogramSelection = createContext<{ blockId?: string; select: (id: string | undefined, focus?: boolean) => void }>({
  select: () => {},
});

/** Structograms and flowchart programs of the project that can implement an operation (code generation). */
export type BehaviourLink = {
  behaviours: { id: string; label: string; kind: 'structogram' | 'flowchart' }[];
  /** Creates a new structogram / flowchart diagram for the operation and returns the id to link. */
  create: (kind: 'structogram' | 'flowchart', title: string, signature: string) => string;
  /** Opens the diagram of a behaviour and selects it. */
  open: (id: string) => void;
};
export const BehaviourContext = createContext<BehaviourLink>({ behaviours: [], create: () => '', open: () => {} });
