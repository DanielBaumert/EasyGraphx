import type { UMLClassifierKind } from '../api/Uml';

export type AddKind = UMLClassifierKind | 'note' | 'package';

export const ADD_ITEMS: { kind: AddKind; label: string; icon: string }[] = [
  { kind: 'class', label: 'Class', icon: '' },
  { kind: 'interface', label: 'Interface', icon: '«i»' },
  { kind: 'enumeration', label: 'Enumeration', icon: '«e»' },
  { kind: 'dataType', label: 'Data type', icon: '«d»' },
  { kind: 'primitiveType', label: 'Primitive', icon: '«p»' },
  { kind: 'note', label: 'Note', icon: '' },
  { kind: 'package', label: 'Package', icon: '' },
];
