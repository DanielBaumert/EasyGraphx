import {
  CLASSIFIER_KINDS, elementMeta,
  type ClassLevel, type UMLClassifierKind, type UMLElementKind, type UMLNodeData, type UMLRelationshipKind,
} from './Uml';

/** Vertical layout of sequence diagrams: lifeline head, gap to the first message, distance between messages. */
export const SEQUENCE_LAYOUT = { head: 48, first: 40, step: 44 } as const;

/** Rank of each message in interaction order (`order`, then position in the list). */
export function messageRanks<E extends { id: string; data?: { kind: string; order?: number } }>(edges: E[]): Map<string, number> {
  const msgs = edges.map((e, i) => ({ e, i })).filter(x => x.e.data?.kind === 'message');
  msgs.sort((a, b) => (a.e.data!.order ?? a.i) - (b.e.data!.order ?? b.i) || a.i - b.i);
  return new Map(msgs.map((x, rank) => [x.e.id, rank]));
}

/** The 14 diagram types of UML 2.5. */
export type DiagramKind =
  | 'class' | 'package' | 'object' | 'component' | 'deployment' | 'compositeStructure' | 'profile'
  | 'useCase' | 'activity' | 'stateMachine'
  | 'sequence' | 'communication' | 'timing' | 'interactionOverview'
  // not UML: program flowchart (DIN 66001) and Nassi-Shneiderman structogram (DIN 66261)
  | 'flowchart' | 'structogram'
  // not UML: entity-relationship model (Chen notation)
  | 'er';

/** Something that can be put on the canvas: a classifier, an element, a note or a package. */
export type PaletteItem =
  | { node: 'class'; kind: UMLClassifierKind }
  | { node: 'element'; kind: UMLElementKind }
  | { node: 'note' }
  | { node: 'package' };

export type DiagramMeta = {
  kind: DiagramKind;
  label: string;
  group: 'Structure' | 'Behavior' | 'Interaction' | 'Programming';
  description: string;
  /** StarUML diagram type (.mdj); empty for diagrams that are not UML and are not exported. */
  starUml: string;
  palette: PaletteItem[];
  /** Relationship kinds offered when connecting; the first is the default. */
  relationships: UMLRelationshipKind[];
};

const cls = (kind: UMLClassifierKind): PaletteItem => ({ node: 'class', kind });
const el = (kind: UMLElementKind): PaletteItem => ({ node: 'element', kind });
const NOTE: PaletteItem = { node: 'note' };
const PACKAGE: PaletteItem = { node: 'package' };
const CLASS_RELS: UMLRelationshipKind[] = ['association', 'aggregation', 'composition', 'generalization', 'realization', 'dependency', 'usage', 'containment'];

export const DIAGRAM_KINDS: DiagramMeta[] = [
  {
    kind: 'class', label: 'Class diagram', group: 'Structure', starUml: 'UMLClassDiagram',
    description: 'Classes, their features and relationships.',
    palette: [cls('class'), cls('interface'), cls('enumeration'), cls('dataType'), cls('primitiveType'), NOTE, PACKAGE],
    relationships: CLASS_RELS,
  },
  {
    kind: 'package', label: 'Package diagram', group: 'Structure', starUml: 'UMLPackageDiagram',
    description: 'Packages and the dependencies between them («import», «merge»).',
    palette: [PACKAGE, cls('class'), cls('interface'), NOTE],
    relationships: ['dependency', 'usage', 'containment', 'generalization'],
  },
  {
    kind: 'object', label: 'Object diagram', group: 'Structure', starUml: 'UMLObjectDiagram',
    description: 'Instances and links at one moment in time.',
    palette: [el('object'), cls('class'), NOTE],
    relationships: ['link', 'dependency'],
  },
  {
    kind: 'component', label: 'Component diagram', group: 'Structure', starUml: 'UMLComponentDiagram',
    description: 'Components, their interfaces and dependencies.',
    palette: [el('component'), cls('interface'), el('port'), el('artifact'), cls('class'), NOTE, PACKAGE],
    relationships: ['dependency', 'usage', 'realization', 'association', 'generalization', 'connector', 'containment'],
  },
  {
    kind: 'deployment', label: 'Deployment diagram', group: 'Structure', starUml: 'UMLDeploymentDiagram',
    description: 'Nodes and the artifacts deployed on them.',
    palette: [el('node'), el('artifact'), el('component'), NOTE, PACKAGE],
    relationships: ['communicationPath', 'deployment', 'dependency', 'generalization', 'association', 'containment'],
  },
  {
    kind: 'compositeStructure', label: 'Composite structure diagram', group: 'Structure', starUml: 'UMLCompositeStructureDiagram',
    description: 'The internal parts of a classifier and how they are connected.',
    palette: [cls('class'), el('part'), el('port'), el('collaboration'), cls('interface'), NOTE],
    relationships: ['connector', 'dependency', 'usage', 'realization', 'association'],
  },
  {
    kind: 'profile', label: 'Profile diagram', group: 'Structure', starUml: 'UMLProfileDiagram',
    description: 'Stereotypes extending UML metaclasses.',
    palette: [el('stereotype'), el('metaclass'), PACKAGE, cls('enumeration'), NOTE],
    relationships: ['extension', 'generalization', 'association', 'dependency'],
  },
  {
    kind: 'useCase', label: 'Use case diagram', group: 'Behavior', starUml: 'UMLUseCaseDiagram',
    description: 'Actors and the use cases of a system.',
    palette: [el('actor'), el('useCase'), el('subject'), NOTE, PACKAGE],
    relationships: ['association', 'include', 'extend', 'generalization', 'dependency'],
  },
  {
    kind: 'activity', label: 'Activity diagram', group: 'Behavior', starUml: 'UMLActivityDiagram',
    description: 'The flow of actions, decisions and concurrency.',
    palette: [el('initial'), el('action'), el('decision'), el('fork'), el('final'), el('flowFinal'), el('objectNode'), el('sendSignal'), el('acceptEvent'), el('partition'), NOTE],
    relationships: ['controlFlow', 'objectFlow'],
  },
  {
    kind: 'stateMachine', label: 'State machine diagram', group: 'Behavior', starUml: 'UMLStatechartDiagram',
    description: 'States of an object and the transitions between them.',
    palette: [el('initial'), el('state'), el('final'), el('decision'), el('junction'), el('fork'), el('history'), el('terminate'), NOTE],
    relationships: ['transition'],
  },
  {
    kind: 'sequence', label: 'Sequence diagram', group: 'Interaction', starUml: 'UMLSequenceDiagram',
    description: 'Messages between lifelines, in time order from top to bottom.',
    palette: [el('lifeline'), el('fragment'), el('interactionUse'), NOTE],
    relationships: ['message'],
  },
  {
    kind: 'communication', label: 'Communication diagram', group: 'Interaction', starUml: 'UMLCommunicationDiagram',
    description: 'Numbered messages along the links between lifelines.',
    palette: [el('lifeline'), NOTE],
    relationships: ['message'],
  },
  {
    kind: 'timing', label: 'Timing diagram', group: 'Interaction', starUml: 'UMLTimingDiagram',
    description: 'The state of lifelines over time.',
    palette: [el('timingLifeline'), NOTE],
    relationships: [],
  },
  {
    kind: 'interactionOverview', label: 'Interaction overview diagram', group: 'Interaction', starUml: 'UMLInteractionOverviewDiagram',
    description: 'An activity whose nodes are interactions.',
    palette: [el('initial'), el('interactionUse'), el('decision'), el('fork'), el('final'), NOTE],
    relationships: ['controlFlow'],
  },
  {
    kind: 'flowchart', label: 'Program flowchart (PAP)', group: 'Programming', starUml: '',
    description: 'Program flow with the symbols of DIN 66001 (Programmablaufplan).',
    palette: [el('terminator'), el('process'), el('branch'), el('io'), el('subroutine'), el('loopStart'), el('loopEnd'), el('connector'), NOTE],
    relationships: ['flow'],
  },
  {
    kind: 'er', label: 'Entity-relationship model', group: 'Programming', starUml: '',
    description: 'Entities, relationships and attributes in Chen notation; generates SQL tables (ER-Modell).',
    palette: [el('entity'), el('erRelationship'), el('erAttribute'), NOTE],
    relationships: ['erLink'],
  },
  {
    kind: 'structogram', label: 'Structogram (Nassi-Shneiderman)', group: 'Programming', starUml: '',
    description: 'Structured program logic as nested blocks, DIN 66261 (Struktogramm).',
    palette: [el('structogram'), NOTE],
    relationships: [],
  },
];

/**
 * Palette and relationships of a diagram. An OOA class diagram models the domain: classes and enumerations,
 * associations, aggregation, composition, generalization and dependency; interfaces, data types and
 * interface realization belong to the design (OOD).
 */
export function diagramTools(kind: DiagramKind, level?: ClassLevel): Pick<DiagramMeta, 'palette' | 'relationships'> {
  const meta = diagramMeta(kind);
  if (kind !== 'class' || level !== 'ooa') return meta;
  return {
    palette: [cls('class'), cls('enumeration'), NOTE, PACKAGE],
    relationships: ['association', 'aggregation', 'composition', 'generalization', 'dependency'],
  };
}

const DIAGRAM_KIND_SET = new Set<string>(DIAGRAM_KINDS.map(d => d.kind));
export const isDiagramKind = (v: unknown): v is DiagramKind => typeof v === 'string' && DIAGRAM_KIND_SET.has(v);

export function diagramMeta(kind: DiagramKind | undefined): DiagramMeta {
  return DIAGRAM_KINDS.find(d => d.kind === kind) ?? DIAGRAM_KINDS[0];
}

export function paletteLabel(item: PaletteItem): string {
  switch (item.node) {
    case 'class': return CLASSIFIER_KINDS.find(k => k.kind === item.kind)?.label ?? item.kind;
    case 'element': return elementMeta(item.kind).label;
    case 'note': return 'Note';
    case 'package': return 'Package';
  }
}

export const paletteKey = (item: PaletteItem) => (item.node === 'class' || item.node === 'element' ? `${item.node}:${item.kind}` : item.node);

// ---------------------------------------------------------------------------
// Which relationships may connect which elements (what StarUML can represent)
// ---------------------------------------------------------------------------

type End = { type?: string; data?: UMLNodeData };

const elementKind = (e: End): UMLElementKind | undefined => (e.data?.__type__ === 'element' ? e.data.kind : undefined);
/** Classes and classifier-like elements (actor, use case, component, node, artifact, …). */
const isClassifier = (e: End) => e.type === 'class' || (e.data?.__type__ === 'element' && !!elementMeta(e.data.kind).classifier);
const is = (e: End, ...kinds: UMLElementKind[]) => kinds.includes(elementKind(e) as UMLElementKind);

const ACTIVITY_NODES: UMLElementKind[] = ['initial', 'final', 'flowFinal', 'decision', 'fork', 'action', 'objectNode', 'sendSignal', 'acceptEvent', 'interactionUse'];
const PAP_NODES: UMLElementKind[] = ['terminator', 'process', 'branch', 'io', 'subroutine', 'connector', 'loopStart', 'loopEnd'];
const ER_NODES: UMLElementKind[] = ['entity', 'erRelationship', 'erAttribute'];
const STATE_VERTICES: UMLElementKind[] = ['initial', 'final', 'decision', 'fork', 'state', 'junction', 'history', 'terminate'];

function fits(kind: UMLRelationshipKind, s: End, t: End): boolean {
  switch (kind) {
    case 'association': case 'aggregation': case 'composition': case 'generalization':
      return isClassifier(s) && isClassifier(t);
    case 'realization': return isClassifier(s) && t.type === 'class';
    case 'include': case 'extend': return is(s, 'useCase') && is(t, 'useCase');
    case 'controlFlow': case 'objectFlow': return is(s, ...ACTIVITY_NODES) && is(t, ...ACTIVITY_NODES) && !is(s, 'final', 'flowFinal') && !is(t, 'initial');
    case 'transition': return is(s, ...STATE_VERTICES) && is(t, ...STATE_VERTICES) && !is(s, 'final', 'terminate') && !is(t, 'initial');
    case 'message': return is(s, 'lifeline') && is(t, 'lifeline');
    case 'link': return is(s, 'object') && is(t, 'object');
    case 'connector': return (is(s, 'part', 'port') || s.type === 'class') && (is(t, 'part', 'port') || t.type === 'class');
    case 'deployment': return is(s, 'artifact', 'component') && is(t, 'node');
    case 'communicationPath': return is(s, 'node') && is(t, 'node');
    case 'extension': return is(s, 'stereotype') && is(t, 'metaclass');
    case 'flow': return is(s, ...PAP_NODES) && is(t, ...PAP_NODES);
    case 'erLink':
      // entity — relationship, attribute — owner (entity, relationship or a composite attribute).
      return (is(s, 'entity') && is(t, 'erRelationship')) || (is(s, 'erRelationship') && is(t, 'entity'))
        || (is(s, 'erAttribute') && is(t, 'entity', 'erRelationship', 'erAttribute'))
        || (is(t, 'erAttribute') && is(s, 'entity', 'erRelationship', 'erAttribute'));
    case 'dependency': case 'usage': case 'containment':
      return !!s.type && !!t.type && !is(s, ...ACTIVITY_NODES, ...STATE_VERTICES, ...PAP_NODES, 'lifeline', 'fragment', 'timingLifeline', 'partition', 'structogram', ...ER_NODES)
        && !is(t, ...ACTIVITY_NODES, ...STATE_VERTICES, ...PAP_NODES, 'lifeline', 'fragment', 'timingLifeline', 'partition', 'structogram', ...ER_NODES);
    case 'anchor': return true;
  }
}

/**
 * Relationship kinds that can connect `source` to `target` in a diagram of the given kind.
 * Notes only attach with anchors; everything else follows the diagram's relationship list.
 */
export function allowedRelationshipKinds(diagram: DiagramKind | undefined, source: End, target: End): UMLRelationshipKind[] {
  if (source.type === 'note' || target.type === 'note') return ['anchor'];
  return diagramMeta(diagram).relationships.filter(k => fits(k, source, target));
}
