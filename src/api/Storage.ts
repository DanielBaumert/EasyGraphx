import type { Edge, Node } from '@xyflow/react';
import {
  createAttribute, createClassifier, createConstraint, createLiteral, createOperation, createParameter, createRelationship,
  elementMeta, newId, normalizeClassifier, normalizeElement, normalizeRelationship, objects,
  type UMLClass, type UMLElement, type UMLNote, type UMLPackage, type UMLRelationship, type UMLRelationshipKind,
} from './Uml';
import { isDiagramKind, type DiagramKind } from './Diagrams';
import type { ClassLevel } from './Uml';

export type ClassNode = Node<UMLClass, 'class'>;
export type NoteNode = Node<UMLNote, 'note'>;
export type PackageNode = Node<UMLPackage, 'package'>;
export type ElementNode = Node<UMLElement, 'element'>;
export type UMLFlowNode = ClassNode | NoteNode | PackageNode | ElementNode;

/** Nodes with a user-set size (packages and resizable elements such as swimlanes or lifelines). */
export const hasExplicitSize = (n: UMLFlowNode) => n.type === 'package' || (n.type === 'element' && !!elementMeta(n.data.kind).resizable);
/** Nodes that own the nodes lying inside them (packages, system boundaries, swimlanes, nodes, components). */
export const isContainerNode = (n: UMLFlowNode) => n.type === 'package' || (n.type === 'element' && !!elementMeta(n.data.kind).container);

export function createElementNode(id: string, position: { x: number; y: number }, data: UMLElement): ElementNode {
  const meta = elementMeta(data.kind);
  return {
    id, type: 'element', position, data,
    // A zero default height means the element grows with its content (structograms).
    ...(meta.resizable ? { width: meta.size.w, ...(meta.size.h ? { height: meta.size.h } : {}) } : {}),
    ...(meta.container || data.kind === 'fragment' ? { zIndex: -1 } : {}),
  };
}
export type UMLFlowEdge = Edge<UMLRelationship, 'uml'>;

export type Diagram = {
  format: 'easygraphx';
  version: 2;
  nodes: UMLFlowNode[];
  edges: UMLFlowEdge[];
};

/** Single-diagram autosave of earlier versions; migrated into a project on first load. */
const LEGACY_STORAGE_KEY = 'easygraphx.diagram.v2';
const PROJECT_KEY = 'easygraphx.project.v3';
const MAX_DIAGRAMS = 200;

/** One diagram (canvas) of a project. */
/** `level`: class diagrams only, analysis (OOA) or design (OOD, the default). */
export type DiagramPage = { id: string; name: string; kind: DiagramKind; level?: ClassLevel; nodes: UMLFlowNode[]; edges: UMLFlowEdge[] };

/** A project is a list of class diagrams; `activeId` is the one open in the editor. */
export type Project = { format: 'easygraphx'; version: 3; activeId: string; diagrams: DiagramPage[] };

export function createPage(name: string, d: { nodes: UMLFlowNode[]; edges: UMLFlowEdge[] } = { nodes: [], edges: [] }, kind: DiagramKind = 'class'): DiagramPage {
  return { id: newId('diagram'), name, kind, nodes: d.nodes, edges: d.edges };
}

export function singlePageProject(d: { nodes: UMLFlowNode[]; edges: UMLFlowEdge[] }, name = 'Main', kind: DiagramKind = 'class'): Project {
  const page = createPage(name, d, kind);
  return { format: 'easygraphx', version: 3, activeId: page.id, diagrams: [page] };
}

/** A name like "Diagram 3" that is not used yet. */
export function nextDiagramName(pages: { name: string }[], base = 'Diagram'): string {
  const names = new Set(pages.map(p => p.name));
  for (let i = 1; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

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
      makeEdge('circle', 'shape', 'generalization'),
      makeEdge('polygon', 'shape', 'generalization'),
      makeEdge('shape', 'drawable', 'realization'),
      makeEdge('point', 'polygon', 'composition', {
        source: { role: 'vertices', multiplicity: '3..*', navigability: 'navigable', isOrdered: true, ownedByOpposite: true },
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
      ...(hasExplicitSize(n) ? { width: n.width ?? n.measured?.width, height: n.height ?? n.measured?.height } : {}),
      ...(n.zIndex !== undefined ? { zIndex: n.zIndex } : {}),
    }) as UMLFlowNode),
    edges: edges.map(e => ({ id: e.id, source: e.source, target: e.target, type: 'uml', data: e.data }) as UMLFlowEdge),
  };
}

export function serializeProject(p: Project): Project {
  return {
    format: 'easygraphx', version: 3, activeId: p.activeId,
    diagrams: p.diagrams.map(d => ({ id: d.id, name: d.name, kind: d.kind, ...(d.kind === 'class' && d.level === 'ooa' ? { level: d.level } : {}), ...pick(serialize(d.nodes, d.edges)) })),
  };
}
const pick = (d: Diagram) => ({ nodes: d.nodes, edges: d.edges });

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

// Imported files are untrusted: keep coordinates and sizes finite and within a sane range
// (an absurd package size would otherwise make the PNG export allocate a gigantic canvas).
const MAX_COORD = 1_000_000;
export const coord = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-MAX_COORD, Math.min(MAX_COORD, n)) : 0; };
export const size = (v: unknown, fallback: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.max(4, Math.min(20_000, n)) : fallback; };

/** Returns `id` if it is a non-empty string not used yet, otherwise a fresh id. Records the result in `used`. */
export function uniqueId(id: unknown, used: Set<string>, prefix: string): string {
  const result = typeof id === 'string' && id && !used.has(id) ? id : newId(prefix);
  used.add(result);
  return result;
}

/** Import the JSON produced by the earlier SolidJS version ({ classes, relationships }). */
function fromLegacy(json: Loose): Diagram {
  const classes = objects(json.classes);
  const rels = objects(json.relationships);
  const usedNodeIds = new Set<string>();
  const nodes: ClassNode[] = classes.map(c => ({
    id: uniqueId(c.uuid, usedNodeIds, 'class'),
    type: 'class',
    position: { x: coord(c.x), y: coord(c.y) },
    data: normalizeClassifier(c),
  }));
  const ids = new Set(nodes.map(n => n.id));
  const usedEdgeIds = new Set<string>();
  const edges: UMLFlowEdge[] = rels
    .filter(r => typeof r.children === 'string' && typeof r.parent === 'string' && ids.has(r.children) && ids.has(r.parent))
    .map(r => {
      const type = String(r.type);
      const { kind, ...rest } = Object.hasOwn(LEGACY_RELATIONSHIPS, type) ? LEGACY_RELATIONSHIPS[type] : { kind: 'association' as const };
      const e = makeEdge(r.children as string, r.parent as string, kind, rest);
      return { ...e, id: uniqueId(r.uuid, usedEdgeIds, 'edge'), data: normalizeRelationship(e.data) };
    });
  return { format: 'easygraphx', version: 2, nodes, edges };
}

/** Older files could show a note "as constraint"; StarUML has no such flag, so the braces become part of the text. */
function noteText(data: Loose): string {
  const text = typeof data.text === 'string' ? data.text : '';
  return data.isConstraint === true && text.trim() ? `{${text.trim()}}` : text;
}

export function parseDiagram(text: string): Diagram {
  const json = JSON.parse(text) as Loose;
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('Not a diagram file.');
  return diagramFromJson(json);
}

/** Reads an EasyGraphx file: a project (version 3) or a single diagram of an older version. */
export function parseProject(text: string): Project {
  const json = JSON.parse(text) as Loose;
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('Not a diagram file.');
  if (!Array.isArray(json.diagrams)) return singlePageProject(diagramFromJson(json));
  const used = new Set<string>();
  const diagrams = objects(json.diagrams).slice(0, MAX_DIAGRAMS).map((d, i) => ({
    id: uniqueId(d.id, used, 'diagram'),
    kind: isDiagramKind(d.kind) ? d.kind : 'class' as DiagramKind,
    ...(d.level === 'ooa' && (d.kind === 'class' || d.kind === undefined) ? { level: 'ooa' as const } : {}),
    name: typeof d.name === 'string' && d.name.trim() ? d.name.slice(0, 200) : `Diagram ${i + 1}`,
    // A damaged entry becomes an empty diagram instead of failing the whole project.
    ...pick(diagramFromJson({ ...d, nodes: Array.isArray(d.nodes) ? d.nodes : [], edges: Array.isArray(d.edges) ? d.edges : [] })),
  }));
  if (diagrams.length === 0) throw new Error('The project contains no diagrams.');
  const activeId = diagrams.some(d => d.id === json.activeId) ? json.activeId as string : diagrams[0].id;
  return { format: 'easygraphx', version: 3, activeId, diagrams };
}

function diagramFromJson(json: Loose): Diagram {
  if (Array.isArray(json.classes)) return fromLegacy(json);
  if (!Array.isArray(json.nodes) || !Array.isArray(json.edges)) throw new Error('File contains no nodes/edges.');

  const nodes: UMLFlowNode[] = [];
  const usedNodeIds = new Set<string>();
  for (const raw of objects(json.nodes)) {
    const id = uniqueId(raw.id, usedNodeIds, 'node');
    const p = objects([raw.position])[0] ?? {};
    const position = { x: coord(p.x), y: coord(p.y) };
    const data = objects([raw.data])[0] ?? {};
    if (raw.type === 'note') {
      nodes.push({ id, type: 'note', position, data: { __type__: 'note', text: noteText(data) } });
    } else if (raw.type === 'package') {
      nodes.push({
        id, type: 'package', position, zIndex: -1,
        width: size(raw.width, 400), height: size(raw.height, 300),
        data: { __type__: 'package', name: String(data.name ?? 'package'), stereotypes: typeof data.stereotypes === 'string' ? data.stereotypes : undefined },
      });
    } else if (raw.type === 'element') {
      const el = normalizeElement(data);
      const node = createElementNode(id, position, el);
      if (node.width !== undefined) { node.width = size(raw.width, node.width); node.height = size(raw.height, node.height!); }
      nodes.push(node);
    } else {
      nodes.push({ id, type: 'class', position, data: normalizeClassifier(data) });
    }
  }
  const ids = new Set(nodes.map(n => n.id));
  const classIds = new Set(nodes.filter(n => n.type === 'class').map(n => n.id));
  const usedEdgeIds = new Set<string>();
  const edges: UMLFlowEdge[] = objects(json.edges)
    .filter(e => typeof e.source === 'string' && typeof e.target === 'string' && ids.has(e.source) && ids.has(e.target))
    .map(e => ({
      id: uniqueId(e.id, usedEdgeIds, 'edge'),
      source: e.source as string,
      target: e.target as string,
      type: 'uml' as const,
      data: normalizeRelationship(e.data),
    }))
    .map(e => (e.data.associationClassId && !classIds.has(e.data.associationClassId)
      ? { ...e, data: { ...e.data, associationClassId: undefined } }
      : e));
  return { format: 'easygraphx', version: 2, nodes, edges };
}

// ---------------------------------------------------------------------------
// Browser persistence
// ---------------------------------------------------------------------------

export function loadProjectFromLocalStorage(): Project | undefined {
  try {
    const text = localStorage.getItem(PROJECT_KEY);
    if (text) return parseProject(text);
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    return legacy ? singlePageProject(parseDiagram(legacy)) : undefined;
  } catch (err) {
    console.warn('Could not restore the project from localStorage', err);
    return undefined;
  }
}

export function saveProjectToLocalStorage(p: Project) {
  try {
    localStorage.setItem(PROJECT_KEY, JSON.stringify(serializeProject(p)));
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch (err) {
    console.warn('Could not save the project to localStorage', err);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function downloadProject(p: Project, filename = 'project.json') {
  const blob = new Blob([JSON.stringify(serializeProject(p), null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, filename);
}

/** A file name made from a user-chosen name: no path separators or control characters. */
export function safeFileName(name: string, ext: string): string {
  const base = [...name].map(ch => (ch.charCodeAt(0) < 32 ? '_' : ch)).join('').replace(/[\\/:*?"<>|]+/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80);
  return `${base || 'diagram'}.${ext}`;
}

/** Opens a file picker. `parse` turns the file text into the result. */
export function pickDiagramFile<T>(parse: (text: string) => T): Promise<T> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json,.mdj';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return reject(new Error('No file selected.'));
      try {
        resolve(parse(await file.text()));
      } catch (err) {
        reject(err);
      }
    });
    input.click();
  });
}
