import type { Edge, Node } from '@xyflow/react';
import {
  createAttribute, createClassifier, createConstraint, createLiteral, createOperation, createParameter, createRelationship,
  newId, normalizeClassifier, normalizeRelationship,
  type UMLClass, type UMLNote, type UMLPackage, type UMLRelationship, type UMLRelationshipKind,
} from './Uml';

export type ClassNode = Node<UMLClass, 'class'>;
export type NoteNode = Node<UMLNote, 'note'>;
export type PackageNode = Node<UMLPackage, 'package'>;
export type UMLFlowNode = ClassNode | NoteNode | PackageNode;
export type UMLFlowEdge = Edge<UMLRelationship, 'uml'>;

export type Diagram = {
  format: 'easygraphx';
  version: 2;
  nodes: UMLFlowNode[];
  edges: UMLFlowEdge[];
};

const STORAGE_KEY = 'easygraphx.diagram.v2';

export function makeEdge(source: string, target: string, kind: UMLRelationshipKind, partial: Partial<UMLRelationship> = {}): UMLFlowEdge {
  return { id: newId('edge'), source, target, type: 'uml', data: createRelationship(kind, partial) };
}

// ---------------------------------------------------------------------------
// Demo diagram
// ---------------------------------------------------------------------------

export function demoDiagram(): Diagram {
  const shape: ClassNode = {
    id: 'shape', type: 'class', position: { x: 360, y: 0 },
    data: createClassifier('class', {
      name: 'Shape', isAbstract: true,
      attributes: [
        createAttribute({ name: 'id', type: 'UUID', visibility: '#', isReadOnly: true }),
        createAttribute({ name: 'instances', type: 'Integer', visibility: '-', isStatic: true, defaultValue: '0' }),
      ],
      methods: [
        createOperation({ name: 'area', returnType: 'Real', isAbstract: true, isQuery: true }),
        createOperation({ name: 'moveBy', parameters: [createParameter({ name: 'dx', type: 'Real' }), createParameter({ name: 'dy', type: 'Real' })] }),
      ],
    }),
  };
  const drawable: ClassNode = {
    id: 'drawable', type: 'class', position: { x: 720, y: 20 },
    data: createClassifier('interface', {
      name: 'Drawable',
      methods: [createOperation({ name: 'draw', parameters: [createParameter({ name: 'ctx', type: 'Canvas', direction: 'inout' })] })],
    }),
  };
  const circle: ClassNode = {
    id: 'circle', type: 'class', position: { x: 200, y: 300 },
    data: createClassifier('class', {
      name: 'Circle',
      constraints: [createConstraint({ name: 'positive', body: 'radius > 0' })],
      attributes: [createAttribute({ name: 'radius', type: 'Real' }), createAttribute({ name: 'diameter', type: 'Real', isDerived: true, visibility: '+' })],
      methods: [createOperation({ name: 'area', returnType: 'Real', isQuery: true })],
    }),
  };
  const polygon: ClassNode = {
    id: 'polygon', type: 'class', position: { x: 520, y: 300 },
    data: createClassifier('class', {
      name: 'Polygon',
      attributes: [createAttribute({ name: 'closed', type: 'Boolean', defaultValue: 'true' })],
      methods: [createOperation({ name: 'area', returnType: 'Real', isQuery: true })],
    }),
  };
  const point: ClassNode = {
    id: 'point', type: 'class', position: { x: 520, y: 560 },
    data: createClassifier('dataType', {
      name: 'Point',
      attributes: [createAttribute({ name: 'x', type: 'Real', visibility: '+' }), createAttribute({ name: 'y', type: 'Real', visibility: '+' })],
    }),
  };
  const color: ClassNode = {
    id: 'color', type: 'class', position: { x: -60, y: 40 },
    data: createClassifier('enumeration', {
      name: 'Color',
      literals: [createLiteral('RED'), createLiteral('GREEN'), createLiteral('BLUE')],
    }),
  };
  const fill: ClassNode = {
    id: 'fill', type: 'class', position: { x: -100, y: 320 },
    data: createClassifier('class', {
      name: 'Fill',
      attributes: [createAttribute({ name: 'opacity', type: 'Real', defaultValue: '1.0' })],
      hideOperations: true,
    }),
  };
  const note: NoteNode = {
    id: 'note', type: 'note', position: { x: 820, y: 320 },
    data: { __type__: 'note', text: 'Decorations are drawn at the\ntarget end of a connection.\n\nDrag from a node\'s edge dot\nonto another node to connect.' },
  };

  return {
    format: 'easygraphx',
    version: 2,
    nodes: [shape, drawable, circle, polygon, point, color, fill, note],
    edges: [
      makeEdge('circle', 'shape', 'generalization', { generalizationSet: { name: 'form', isCovering: false, isDisjoint: true } }),
      makeEdge('polygon', 'shape', 'generalization', { generalizationSet: { name: 'form', isCovering: false, isDisjoint: true } }),
      makeEdge('shape', 'drawable', 'realization'),
      makeEdge('point', 'polygon', 'composition', {
        source: { role: 'vertices', multiplicity: '3..*', navigability: 'navigable', properties: 'ordered', ownedByOpposite: true },
        target: { multiplicity: '1' },
      }),
      makeEdge('shape', 'color', 'association', {
        name: 'fill',
        associationClassId: 'fill',
        source: { multiplicity: '*' },
        target: { role: 'fillColor', multiplicity: '0..1', navigability: 'navigable' },
      }),
      makeEdge('note', 'polygon', 'anchor'),
    ],
  };
}

// ---------------------------------------------------------------------------
// Serialisation
// ---------------------------------------------------------------------------

/** Strip runtime-only react-flow fields before saving. */
export function serialize(nodes: UMLFlowNode[], edges: UMLFlowEdge[]): Diagram {
  return {
    format: 'easygraphx',
    version: 2,
    nodes: nodes.map(n => ({
      id: n.id, type: n.type, position: n.position, data: n.data,
      ...(n.type === 'package' ? { width: n.width ?? n.measured?.width, height: n.height ?? n.measured?.height, zIndex: -1 } : {}),
    }) as UMLFlowNode),
    edges: edges.map(e => ({ id: e.id, source: e.source, target: e.target, type: 'uml', data: e.data }) as UMLFlowEdge),
  };
}

type Loose = Record<string, unknown>;

const LEGACY_RELATIONSHIPS: Record<string, Partial<UMLRelationship> & { kind: UMLRelationshipKind }> = {
  'Association': { kind: 'association' },
  'Directional Association': { kind: 'association', target: { navigability: 'navigable' } },
  'Bidirectional Association': { kind: 'association', source: { navigability: 'navigable' }, target: { navigability: 'navigable' } },
  'Composition': { kind: 'composition' },
  'Aggregation': { kind: 'aggregation' },
  'Usage': { kind: 'usage' },
  'Subsitution': { kind: 'dependency', stereotype: 'substitute' },
  'Abstraction': { kind: 'dependency', stereotype: 'abstraction' },
  'Dependency': { kind: 'dependency' },
  'Information Flow': { kind: 'dependency', stereotype: 'flow' },
  'Containment': { kind: 'containment' },
  'Realization': { kind: 'realization' },
  'Generalization': { kind: 'generalization' },
};

/** Import the JSON produced by the earlier SolidJS version ({ classes, relationships }). */
function fromLegacy(json: Loose): Diagram {
  const classes = Array.isArray(json.classes) ? (json.classes as Loose[]) : [];
  const rels = Array.isArray(json.relationships) ? (json.relationships as Loose[]) : [];
  const nodes: ClassNode[] = classes.map(c => ({
    id: typeof c.uuid === 'string' ? c.uuid : newId('class'),
    type: 'class',
    position: { x: Number(c.x) || 0, y: Number(c.y) || 0 },
    data: normalizeClassifier(c),
  }));
  const ids = new Set(nodes.map(n => n.id));
  const edges: UMLFlowEdge[] = rels
    .filter(r => typeof r.children === 'string' && typeof r.parent === 'string' && ids.has(r.children) && ids.has(r.parent))
    .map(r => {
      const { kind, ...rest } = LEGACY_RELATIONSHIPS[String(r.type)] ?? { kind: 'association' as const };
      const e = makeEdge(r.children as string, r.parent as string, kind, rest);
      return { ...e, id: typeof r.uuid === 'string' ? r.uuid : e.id, data: normalizeRelationship(e.data as unknown as Loose) };
    });
  return { format: 'easygraphx', version: 2, nodes, edges };
}

export function parseDiagram(text: string): Diagram {
  const json = JSON.parse(text) as Loose;
  if (!json || typeof json !== 'object') throw new Error('Not a diagram file.');
  if (Array.isArray(json.classes)) return fromLegacy(json);
  if (!Array.isArray(json.nodes) || !Array.isArray(json.edges)) throw new Error('File contains no nodes/edges.');

  const nodes: UMLFlowNode[] = [];
  for (const raw of json.nodes as Loose[]) {
    const id = typeof raw.id === 'string' ? raw.id : newId('node');
    const p = (raw.position ?? {}) as Loose;
    const position = { x: Number(p.x) || 0, y: Number(p.y) || 0 };
    const data = (raw.data ?? {}) as Loose;
    if (raw.type === 'note') {
      nodes.push({ id, type: 'note', position, data: { __type__: 'note', text: String(data.text ?? ''), isConstraint: data.isConstraint === true || undefined } });
    } else if (raw.type === 'package') {
      nodes.push({
        id, type: 'package', position, zIndex: -1,
        width: Number(raw.width) || 400, height: Number(raw.height) || 300,
        data: { __type__: 'package', name: String(data.name ?? 'package'), stereotypes: typeof data.stereotypes === 'string' ? data.stereotypes : undefined },
      });
    } else {
      nodes.push({ id, type: 'class', position, data: normalizeClassifier(data) });
    }
  }
  const ids = new Set(nodes.map(n => n.id));
  const classIds = new Set(nodes.filter(n => n.type === 'class').map(n => n.id));
  const edges: UMLFlowEdge[] = (json.edges as Loose[])
    .filter(e => typeof e.source === 'string' && typeof e.target === 'string' && ids.has(e.source) && ids.has(e.target))
    .map(e => ({
      id: typeof e.id === 'string' ? e.id : newId('edge'),
      source: e.source as string,
      target: e.target as string,
      type: 'uml' as const,
      data: normalizeRelationship(e.data as Loose),
    }))
    .map(e => (e.data.associationClassId && !classIds.has(e.data.associationClassId)
      ? { ...e, data: { ...e.data, associationClassId: undefined } }
      : e));
  return { format: 'easygraphx', version: 2, nodes, edges };
}

// ---------------------------------------------------------------------------
// Browser persistence
// ---------------------------------------------------------------------------

export function loadFromLocalStorage(): Diagram | undefined {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return text ? parseDiagram(text) : undefined;
  } catch (err) {
    console.warn('Could not restore diagram from localStorage', err);
    return undefined;
  }
}

/** Persist an already serialised diagram (see `serialize`). */
export function saveSnapshot(json: string) {
  try {
    localStorage.setItem(STORAGE_KEY, json);
  } catch (err) {
    console.warn('Could not save diagram to localStorage', err);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function downloadDiagram(nodes: UMLFlowNode[], edges: UMLFlowEdge[], filename = 'diagram.json') {
  const blob = new Blob([JSON.stringify(serialize(nodes, edges), null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, filename);
}

export function pickDiagramFile(): Promise<Diagram> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return reject(new Error('No file selected.'));
      try {
        resolve(parseDiagram(await file.text()));
      } catch (err) {
        reject(err);
      }
    });
    input.click();
  });
}
