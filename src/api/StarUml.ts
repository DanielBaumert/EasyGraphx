import { packageParents, nodeRect } from './Layout';
import { DIAGRAM_KINDS, SEQUENCE_LAYOUT, diagramMeta, messageRanks, type DiagramKind } from './Diagrams';
import {
  coord, createElementNode, downloadBlob, isContainerNode, makeEdge, parseProject, size, uniqueId,
  type DiagramPage, type Project, type UMLFlowEdge, type UMLFlowNode,
} from './Storage';
import {
  MESSAGE_SORTS, bodyLines, createElement, elementMeta, objects, parseTimeline,
  INTERACTION_OPERATORS, type UMLElement, type UMLElementKind, type UMLInteractionOperator, type UMLMessageSort,
  type UMLAssociationEnd, type UMLAttribute, type UMLClass, type UMLClassifierKind, type UMLNavigability, type UMLOperation,
  type UMLParameter, type UMLParameterDirection, type UMLRelationship, type UMLRelationshipKind, type UMLVisibility,
} from './Uml';

/**
 * Export to a StarUML project file (.mdj), checked against StarUML 5.1.
 *
 * An .mdj file is plain JSON: a `Project` holding a `UMLModel`, which owns the model
 * elements and a `UMLClassDiagram`. Every element has `_type`, `_id` and a `_parent`
 * reference; references are written as `{ "$ref": id }`.
 *
 * Views are written with their model reference and geometry only. When StarUML loads a view,
 * missing embedded sub-views (name compartment, attribute/operation compartments, edge labels)
 * keep the ones the view's constructor created, and on the first render `update()` binds the
 * compartments to the model and creates one item view per attribute/operation/literal.
 *
 * Mapping of the EasyGraphx direction convention (the decoration is at the TARGET):
 *  - generalization / realization / dependency: source = specific/client, target = general/supplier.
 *  - associations: end1 = source, end2 = target. StarUML draws the diamond at the end whose
 *    `aggregation` is set, so for aggregation/composition it goes on end2 (the whole).
 *  - edge views: tail = source, head = target.
 */

type Ref = { $ref: string };
type Obj = { _type: string; _id: string; _parent?: Ref; [key: string]: unknown };

const DEFAULT_SIZE = { w: 160, h: 80 };
const MARGIN = 40;
/** EdgeView.LS_OBLIQUE (straight lines, like EasyGraphx). */
const LS_OBLIQUE = 1;

const VISIBILITY: Record<UMLVisibility, string> = { '+': 'public', '-': 'private', '#': 'protected', '~': 'package' };

const CLASSIFIER_TYPES: Record<UMLClassifierKind, { model: string; view: string }> = {
  class: { model: 'UMLClass', view: 'UMLClassView' },
  interface: { model: 'UMLInterface', view: 'UMLInterfaceView' },
  enumeration: { model: 'UMLEnumeration', view: 'UMLEnumerationView' },
  dataType: { model: 'UMLDataType', view: 'UMLDataTypeView' },
  primitiveType: { model: 'UMLPrimitiveType', view: 'UMLPrimitiveTypeView' },
};

/** Ids in StarUML's style: base64 of random bytes. */
function newMdjId(): string {
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

const ref = (o: Obj): Ref => ({ $ref: o._id });

/** Drop undefined values so the file only carries what is set. */
function clean(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

function el(type: string, fields: Record<string, unknown> = {}): Obj {
  return { _type: type, _id: newMdjId(), ...clean(fields) };
}

/** Append `child` to `parent[key]` and set its `_parent`. */
function own(parent: Obj, key: string, child: Obj) {
  child._parent = ref(parent);
  ((parent[key] ??= []) as Obj[]).push(child);
}

function splitList(list?: string): string[] {
  return (list ?? '').split(',').map(s => s.trim()).filter(Boolean);
}

function text(v?: string): string | undefined {
  return v?.trim() || undefined;
}

function multiplicity(m?: string): string | undefined {
  return text(m?.trim().replace(/^\[/, '').replace(/\]$/, ''));
}

const visibility = (v?: UMLVisibility) => (v ? VISIBILITY[v] : undefined);
const flag = (b?: boolean) => b || undefined;
/** StarUML has a single stereotype field; multiple stereotypes are joined. */
const stereotype = (list?: string) => text(splitList(list).join(', '));

export type StarUmlResult = { json: string; warnings: string[] };

export type StarUmlPage = { name: string; kind?: DiagramKind; nodes: UMLFlowNode[]; edges: UMLFlowEdge[] };

/**
 * Builds a StarUML project. Every page becomes a UMLModel (named like the page) that owns its
 * elements and one UMLClassDiagram, so equally named classes on different pages stay separate.
 * The first page is StarUML's default diagram.
 */
export function toStarUml(pages: StarUmlPage[], projectName = 'EasyGraphx'): StarUmlResult {
  const warnings: string[] = [];
  const project = el('Project', { name: projectName });
  const skipped = pages.filter(p => !diagramMeta(p.kind).starUml);
  if (skipped.length) warnings.push(`Not exported (not UML): ${skipped.map(p => `“${p.name}”`).join(', ')}. Use PNG, SVG or PDF for these.`);
  pages = pages.filter(p => diagramMeta(p.kind).starUml);
  pages.forEach((page, i) => {
    const pageWarnings = exportPage(project, page, i === 0, pages.length > 1 ? page.name : 'Model');
    warnings.push(...(pages.length > 1 ? pageWarnings.map(w => `${page.name}: ${w}`) : pageWarnings));
  });
  return { json: JSON.stringify(project, null, '\t'), warnings };
}

function exportPage(project: Obj, page: StarUmlPage, isDefault: boolean, modelName: string): string[] {
  const { nodes } = page;
  const kind: DiagramKind = page.kind ?? 'class';
  const isSM = kind === 'stateMachine';
  const warnings: string[] = [];
  const model = el('UMLModel', { name: modelName });
  own(project, 'ownedElements', model);

  // Behaviours own their diagram and elements, like StarUML's own factory does it.
  let diagramOwner: Obj = model;
  let activity: Obj | undefined;
  let region: Obj | undefined;
  let interaction: Obj | undefined;
  let collaboration: Obj | undefined;
  if (kind === 'activity' || kind === 'interactionOverview') {
    activity = el('UMLActivity', { name: page.name });
    own(model, 'ownedElements', activity);
    diagramOwner = activity;
  } else if (isSM) {
    const sm = el('UMLStateMachine', { name: page.name });
    own(model, 'ownedElements', sm);
    region = el('UMLRegion', {});
    own(sm, 'regions', region);
    diagramOwner = sm;
  } else if (kind === 'sequence' || kind === 'communication' || kind === 'timing') {
    collaboration = el('UMLCollaboration', { name: page.name });
    own(model, 'ownedElements', collaboration);
    interaction = el('UMLInteraction', { name: page.name });
    own(collaboration, 'ownedElements', interaction);
    diagramOwner = interaction;
  }
  const diagram = el(diagramMeta(kind).starUml, { name: page.name, defaultDiagram: isDefault || undefined });
  own(diagramOwner, 'ownedElements', diagram);

  const nodeById = new Map(nodes.map(n => [n.id, n]));
  const elements = new Map<string, Obj>(); // node id -> model element
  const views = new Map<string, Obj>(); // node id -> view
  const linePartOf = new Map<string, Obj>(); // sequence lifeline node id -> UMLLinePartView

  // Messages are exported in interaction order (StarUML numbers them by position).
  const ranks = messageRanks(page.edges);
  const edges = [...page.edges].sort((a, b) => (ranks.get(a.id) ?? -1) - (ranks.get(b.id) ?? -1));

  // ------------------------------------------------------------- geometry
  const rects = new Map(nodes.map(n => {
    const r = nodeRect(n);
    const def = n.type === 'element' ? elementMeta(n.data.kind).size : DEFAULT_SIZE;
    return [n.id, { x: r.x, y: r.y, w: r.w || def.w, h: r.h || def.h }];
  }));
  const minX = Math.min(0, ...[...rects.values()].map(r => r.x));
  const minY = Math.min(0, ...[...rects.values()].map(r => r.y));
  const box = (id: string) => {
    const r = rects.get(id)!;
    return { left: Math.round(r.x - minX + MARGIN), top: Math.round(r.y - minY + MARGIN), width: Math.round(r.w), height: Math.round(r.h) };
  };
  const center = (id: string) => {
    const b = box(id);
    return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
  };
  /** StarUML serialises points as "x1:y1;x2:y2"; it clips the end points to the node borders itself. */
  const points = (pts: { x: number; y: number }[]) => pts.map(p => `${p.x}:${p.y}`).join(';');
  /** Sideways offset of parallel edges (several edges between the same two nodes), as in the editor. */
  const pairOffset = new Map<string, number>();
  {
    const groups = new Map<string, string[]>();
    for (const e of edges) {
      if (e.source === e.target || (e.data?.kind === 'message' && kind === 'communication')) continue;
      const key = [e.source, e.target].sort().join('|');
      groups.set(key, [...(groups.get(key) ?? []), e.id]);
    }
    for (const ids of groups.values()) ids.forEach((id, i) => pairOffset.set(id, (i - (ids.length - 1) / 2) * 26));
  }
  let currentEdge: string | undefined;
  const edgePoints = (source: string, target: string) => {
    const off = currentEdge ? pairOffset.get(currentEdge) ?? 0 : 0;
    if (source !== target && off !== 0) {
      const [a, b] = source < target ? [center(source), center(target)] : [center(target), center(source)];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const n = { x: Math.round((-(b.y - a.y) / len) * off), y: Math.round(((b.x - a.x) / len) * off) };
      // StarUML re-anchors the end points at the node centres; a bend point in the middle keeps the edges apart.
      const s = center(source);
      const t = center(target);
      return points([s, { x: Math.round((s.x + t.x) / 2 + n.x * 1.5), y: Math.round((s.y + t.y) / 2 + n.y * 1.5) }, t]);
    }
    if (source !== target) return points([center(source), center(target)]);
    // Self loop over the top-right corner.
    const b = box(source);
    const r = b.left + b.width;
    return points([
      { x: r, y: b.top + 20 }, { x: r + 30, y: b.top + 20 }, { x: r + 30, y: b.top - 30 },
      { x: r - 30, y: b.top - 30 }, { x: r - 30, y: b.top },
    ]);
  };

  // ------------------------------------------------------------- model elements
  const classNodes = nodes.filter(n => n.type === 'class');
  const classByName = new Map<string, Obj>();
  const inCount = (id: string) => edges.filter(e => e.target === id && e.data?.kind !== 'anchor').length;
  const outCount = (id: string) => edges.filter(e => e.source === id && e.data?.kind !== 'anchor').length;

  for (const n of nodes) {
    if (n.type === 'package') {
      elements.set(n.id, el('UMLPackage', { name: n.data.name, stereotype: stereotype(n.data.stereotypes) }));
    } else if (n.type === 'class') {
      const c = n.data;
      const e = el(CLASSIFIER_TYPES[c.kind].model, {
        name: c.name,
        visibility: visibility(c.visibility),
        stereotype: stereotype(c.stereotypes),
        isAbstract: flag(c.isAbstract),
        isLeaf: flag(c.isLeaf),
      });
      elements.set(n.id, e);
      if (!classByName.has(c.name.trim())) classByName.set(c.name.trim(), e);
    } else if (n.type === 'element') {
      const e = elementModel(n.data, n.id);
      elements.set(n.id, e);
      if (elementMeta(n.data.kind).classifier && n.data.name.trim() && !classByName.has(n.data.name.trim())) classByName.set(n.data.name.trim(), e);
    }
  }

  function elementModel(d: UMLElement, id: string): Obj {
    const common = { name: text(d.name), stereotype: stereotype(d.stereotype) };
    const join = inCount(id) > outCount(id);
    switch (d.kind) {
      case 'actor': return el('UMLActor', { ...common, isAbstract: flag(d.isAbstract) });
      case 'useCase': {
        const u = el('UMLUseCase', { ...common, isAbstract: flag(d.isAbstract) });
        for (const p of bodyLines(d.body)) own(u, 'extensionPoints', el('UMLExtensionPoint', { name: p }));
        return u;
      }
      case 'subject': return el('UMLUseCaseSubject', common);
      case 'initial': return isSM ? el('UMLPseudostate', { kind: 'initial' }) : el('UMLInitialNode', {});
      case 'final': return isSM ? el('UMLFinalState', {}) : el('UMLActivityFinalNode', {});
      case 'flowFinal': return el('UMLFlowFinalNode', {});
      case 'decision': return isSM ? el('UMLPseudostate', { kind: 'choice' }) : el(join || (inCount(id) > 1 && outCount(id) <= 1) ? 'UMLMergeNode' : 'UMLDecisionNode', {});
      case 'fork': return isSM ? el('UMLPseudostate', { kind: join ? 'join' : 'fork' }) : el(join ? 'UMLJoinNode' : 'UMLForkNode', {});
      case 'junction': return el('UMLPseudostate', { kind: 'junction' });
      case 'history': return el('UMLPseudostate', { kind: d.isDeep ? 'deepHistory' : 'shallowHistory' });
      case 'terminate': return el('UMLPseudostate', { kind: 'terminate' });
      case 'action': return el('UMLAction', common);
      case 'sendSignal': return el('UMLAction', { ...common, kind: 'sendSignal' });
      case 'acceptEvent': return el('UMLAction', { ...common, kind: 'acceptEvent' });
      case 'objectNode': return el('UMLObjectNode', common);
      case 'partition': return el('UMLActivityPartition', { name: text(d.name) });
      case 'state': {
        const s = el('UMLState', common);
        for (const line of bodyLines(d.body)) {
          const m = /^(entry|do|exit)\s*\/\s*(.*)$/i.exec(line);
          if (!m) continue;
          const key = { entry: 'entryActivities', do: 'doActivities', exit: 'exitActivities' }[m[1].toLowerCase() as 'entry' | 'do' | 'exit'];
          own(s, key, el('UMLOpaqueBehavior', { name: m[2].trim() }));
        }
        return s;
      }
      case 'component': return el('UMLComponent', { ...common, isAbstract: flag(d.isAbstract) });
      case 'artifact': return el('UMLArtifact', common);
      case 'node': return el('UMLNode', common);
      case 'port': return el('UMLPort', common);
      case 'part': return el('UMLAttribute', { ...common, multiplicity: multiplicity(d.multiplicity), aggregation: 'composite' });
      case 'collaboration': return el('UMLCollaboration', common);
      case 'object': {
        const o = el('UMLObject', common);
        for (const line of bodyLines(d.body)) {
          const m = /^(.*?)\s*=\s*(.*)$/.exec(line);
          own(o, 'slots', el('UMLSlot', m ? { name: m[1].trim(), value: m[2].trim() } : { name: line }));
        }
        return o;
      }
      case 'lifeline':
      case 'timingLifeline': return el('UMLLifeline', common);
      case 'fragment': {
        const f = el('UMLCombinedFragment', { interactionOperator: d.operator ?? 'alt' });
        const guards = bodyLines(d.body);
        for (const g of guards.length ? guards : ['']) own(f, 'operands', el('UMLInteractionOperand', { guard: g || undefined }));
        return f;
      }
      case 'interactionUse': return el('UMLInteractionUse', { name: text(d.name) });
      case 'stereotype': {
        const s = el('UMLStereotype', common);
        for (const line of bodyLines(d.body)) {
          const [name, type] = line.split(':').map(x => x.trim());
          own(s, 'attributes', el('UMLAttribute', { name, type: type || undefined }));
        }
        return s;
      }
      case 'metaclass': return el('UMLMetaClass', { name: text(d.name) });
      // Flowchart and structogram elements have no UML counterpart (their diagrams are not exported).
      default: return el('UMLAction', common);
    }
  }

  /** A type name that matches an exported classifier becomes a reference to it. */
  const typeRef = (t?: string): Ref | string | undefined => {
    const name = text(t);
    const target = name ? classByName.get(name) : undefined;
    return target ? ref(target) : name;
  };

  // Types of typed elements and the roles lifelines represent.
  for (const n of nodes) {
    if (n.type !== 'element') continue;
    const e = elements.get(n.id)!;
    const d = n.data;
    if (d.kind === 'objectNode' || d.kind === 'port' || d.kind === 'part') { if (d.type?.trim()) e.type = typeRef(d.type); }
    if (d.kind === 'object' && d.type?.trim()) e.classifier = typeRef(d.type);
    // StarUML labels an interaction use with the interaction it refers to.
    if (d.kind === 'interactionUse' && d.name.trim()) {
      const target = el('UMLInteraction', { name: d.name.trim() });
      own(collaboration ?? model, 'ownedElements', target);
      e.refersTo = ref(target);
    }
    if ((d.kind === 'lifeline' || d.kind === 'timingLifeline') && collaboration) {
      const role = el('UMLAttribute', { name: text(d.name), type: typeRef(d.type) });
      own(collaboration, 'attributes', role);
      e.represent = ref(role);
    }
  }

  const attribute = (owner: Obj, a: UMLAttribute) => {
    own(owner, 'attributes', el('UMLAttribute', {
      name: a.name,
      visibility: visibility(a.visibility),
      type: typeRef(a.type),
      multiplicity: multiplicity(a.multiplicity),
      defaultValue: text(a.defaultValue),
      isStatic: flag(a.isStatic),
      isDerived: flag(a.isDerived),
      isReadOnly: flag(a.isReadOnly),
      isOrdered: flag(a.isOrdered),
      isUnique: flag(a.isUnique),
      isID: flag(a.isID),
    }));
  };

  const parameter = (op: Obj, p: Pick<UMLParameter, 'name' | 'type' | 'multiplicity' | 'defaultValue' | 'direction'>) => {
    own(op, 'parameters', el('UMLParameter', {
      name: p.name || undefined,
      type: typeRef(p.type),
      multiplicity: multiplicity(p.multiplicity),
      defaultValue: text(p.defaultValue),
      direction: p.direction && p.direction !== 'in' ? p.direction : undefined,
    }));
  };

  const operation = (owner: Obj, o: UMLOperation) => {
    const op = el('UMLOperation', {
      name: o.name,
      visibility: visibility(o.visibility),
      isStatic: flag(o.isStatic),
      isAbstract: flag(o.isAbstract),
      isQuery: flag(o.isQuery),
    });
    // StarUML models the return type as a parameter with direction "return".
    const hasReturnType = !!text(o.returnType);
    for (const p of o.parameters) if (!(hasReturnType && p.direction === 'return')) parameter(op, p);
    if (hasReturnType) parameter(op, { name: '', type: o.returnType, multiplicity: o.returnMultiplicity, direction: 'return' });
    own(owner, 'operations', op);
  };

  for (const n of classNodes) {
    const c = n.data as UMLClass;
    const e = elements.get(n.id)!;
    for (const a of c.attributes) attribute(e, a);
    for (const o of c.methods) operation(e, o);
    if (c.kind === 'enumeration') for (const l of c.literals) own(e, 'literals', el('UMLEnumerationLiteral', { name: l.name }));
    for (const t of splitList(c.templateParameters)) {
      const [name, parameterType] = t.split(/->|:/).map(s => s.trim());
      own(e, 'templateParameters', el('UMLTemplateParameter', { name, parameterType: parameterType || undefined }));
    }
    for (const k of c.constraints ?? []) {
      if (k.body.trim()) own(e, 'ownedElements', el('UMLConstraint', { name: text(k.name), specification: k.body.trim() }));
    }
  }

  // ------------------------------------------------------------- ownership
  // A node belongs to the element it is nested in by a containment edge, else to its enclosing
  // package / component / node. System boundaries and swimlanes group views but own nothing.
  const parents = packageParents(nodes);
  const containedBy = new Map<string, string>();
  for (const e of edges) {
    if (e.data?.kind === 'containment' && elements.has(e.source) && elements.has(e.target)) containedBy.set(e.source, e.target);
  }
  const canOwn = (id: string) => {
    const n = nodeById.get(id);
    return !!n && (n.type === 'package' || n.type === 'class' || (n.type === 'element' && (n.data.kind === 'component' || n.data.kind === 'node')));
  };
  const ownerIdOf = (id: string): string | undefined => {
    let p = containedBy.get(id) ?? parents.get(id);
    const seen = new Set([id]);
    while (p !== undefined && !canOwn(p)) {
      if (seen.has(p)) return undefined;
      seen.add(p);
      p = parents.get(p);
    }
    return p;
  };
  const firstClass = classNodes[0] ? elements.get(classNodes[0].id) : undefined;
  for (const n of nodes) {
    const e = elements.get(n.id);
    if (!e) continue;
    const k = n.type === 'element' ? n.data.kind : undefined;
    if (activity && k) { own(activity, k === 'partition' ? 'groups' : k === 'interactionUse' ? 'ownedElements' : 'nodes', e); continue; }
    if (region && k) { own(region, 'vertices', e); continue; }
    if (interaction && k) { own(interaction, k === 'lifeline' || k === 'timingLifeline' ? 'participants' : 'fragments', e); continue; }
    // Parts and ports are attributes of the structured classifier around them (or the first class).
    if (k === 'part' || k === 'port') {
      const p = ownerIdOf(n.id);
      const cls = p && nodeById.get(p)?.type === 'class' ? elements.get(p) : firstClass;
      own(cls ?? model, cls ? 'attributes' : 'ownedElements', e);
      continue;
    }
    // Fall back to the model on ownership cycles (e.g. two classes containing each other).
    const p = ownerIdOf(n.id);
    const seen = new Set([n.id]);
    let cyclic = false;
    for (let q = p; q !== undefined; q = ownerIdOf(q)) {
      if (seen.has(q)) { cyclic = true; break; }
      seen.add(q);
    }
    own(p !== undefined && !cyclic ? elements.get(p)! : model, 'ownedElements', e);
  }

  // ------------------------------------------------------------- node views
  const addView = (id: string, v: Obj) => {
    own(diagram, 'ownedViews', v);
    views.set(id, v);
  };

  // Interaction diagrams are drawn inside a frame, as StarUML does it.
  const all = nodes.map(n => box(n.id));
  const frameBox = {
    left: Math.round(MARGIN / 2), top: Math.round(MARGIN / 2),
    width: Math.max(300, ...all.map(b => b.left + b.width)) + MARGIN / 2, height: Math.max(200, ...all.map(b => b.top + b.height)) + MARGIN / 2,
  };
  let timingFrame: Obj | undefined;
  if (kind === 'sequence' || kind === 'communication' || kind === 'interactionOverview') {
    own(diagram, 'ownedViews', el('UMLFrameView', { model: ref(diagram), ...frameBox }));
  } else if (kind === 'timing') {
    timingFrame = el('UMLTimingFrameView', { model: ref(diagram), ...frameBox, containedViews: [] });
    own(diagram, 'ownedViews', timingFrame);
  }

  const controlView = (k: UMLElementKind) => {
    if (isSM) return k === 'final' ? 'UMLFinalStateView' : 'UMLPseudostateView';
    return 'UMLControlNodeView';
  };
  const ELEMENT_VIEWS: Partial<Record<UMLElementKind, string>> = {
    actor: 'UMLActorView', useCase: 'UMLUseCaseView', subject: 'UMLUseCaseSubjectView', action: 'UMLActionView',
    sendSignal: 'UMLActionView', acceptEvent: 'UMLActionView', objectNode: 'UMLObjectNodeView', partition: 'UMLSwimlaneView',
    state: 'UMLStateView', component: 'UMLComponentView', artifact: 'UMLArtifactView', node: 'UMLNodeView', port: 'UMLPortView',
    part: 'UMLPartView', collaboration: 'UMLCollaborationView', object: 'UMLObjectView', fragment: 'UMLCombinedFragmentView',
    interactionUse: 'UMLInteractionUseView', stereotype: 'UMLStereotypeView', metaclass: 'UMLMetaClassView',
  };

  // Containers first so they are drawn behind their content; larger ones before smaller ones.
  const area = (id: string) => rects.get(id)!.w * rects.get(id)!.h;
  const isBackground = (n: UMLFlowNode) => isContainerNode(n);
  const ordered = [
    ...nodes.filter(isBackground).sort((a, b) => area(b.id) - area(a.id)),
    ...nodes.filter(n => !isBackground(n) && !(n.type === 'element' && n.data.kind === 'fragment')),
    ...nodes.filter(n => n.type === 'element' && n.data.kind === 'fragment'),
  ];

  for (const n of ordered) {
    const b = box(n.id);
    if (n.type === 'package') {
      addView(n.id, el('UMLPackageView', { model: ref(elements.get(n.id)!), ...b }));
    } else if (n.type === 'class') {
      const c = n.data as UMLClass;
      addView(n.id, el(CLASSIFIER_TYPES[c.kind].view, {
        model: ref(elements.get(n.id)!),
        ...b,
        // Interfaces default to the "lollipop" icon in StarUML; show them as a box like EasyGraphx does.
        stereotypeDisplay: c.kind === 'interface' ? 'label' : undefined,
        suppressAttributes: flag(c.hideAttributes),
        suppressOperations: flag(c.hideOperations),
        suppressReceptions: true,
      }));
    } else if (n.type === 'note') {
      addView(n.id, el('UMLNoteView', { text: n.data.text, ...b }));
    } else {
      const d = n.data;
      const m = elements.get(n.id)!;
      if (d.kind === 'lifeline' && kind === 'sequence') {
        const v = el('UMLSeqLifelineView', { model: ref(m), ...b });
        const lp = el('UMLLinePartView', { model: ref(m), left: Math.round(b.left + b.width / 2), top: b.top + 40, width: 1, height: Math.max(40, b.height - 40) });
        own(v, 'subViews', lp);
        v.linePart = ref(lp);
        linePartOf.set(n.id, lp);
        addView(n.id, v);
      } else if (d.kind === 'lifeline') {
        addView(n.id, el('UMLCommLifelineView', { model: ref(m), ...b }));
      } else if (d.kind === 'timingLifeline') {
        exportTiming(n.id, d, m, b);
      } else if (['initial', 'final', 'flowFinal', 'decision', 'fork', 'junction', 'history', 'terminate'].includes(d.kind)) {
        addView(n.id, el(controlView(d.kind), { model: ref(m), ...b }));
      } else {
        const type = ELEMENT_VIEWS[d.kind];
        if (type) addView(n.id, el(type, { model: ref(m), ...b }));
      }
    }
  }

  /** Timing lifeline: states are constraints of the lifeline, segments are state invariants. */
  function exportTiming(id: string, d: UMLElement, lifeline: Obj, b: ReturnType<typeof box>) {
    const lv = el('UMLTimingLifelineView', { model: ref(lifeline), ...b, containerView: timingFrame ? ref(timingFrame) : undefined, containedViews: [] });
    (timingFrame?.containedViews as Ref[] | undefined)?.push(ref(lv));
    addView(id, lv);
    const states = bodyLines(d.body);
    const segments = parseTimeline(d.timeline);
    const rowH = Math.max(20, Math.floor((b.height - 30) / Math.max(1, states.length)));
    const labelW = 120;
    const stateViews = new Map<string, { c: Obj; v: Obj }>();
    states.forEach((state, i) => {
      const c = el('UMLConstraint', { name: state });
      own(lifeline, 'ownedElements', c);
      const v = el('UMLTimingStateView', {
        model: ref(c), containerView: ref(lv), containedViews: [],
        left: b.left + 30, top: b.top + 20 + i * rowH, width: b.width - 40, height: rowH,
      });
      (lv.containedViews as Ref[]).push(ref(v));
      own(diagram, 'ownedViews', v);
      stateViews.set(state, { c, v });
    });
    const total = segments.reduce((s, x) => s + x.duration, 0) || 1;
    const span = b.width - 40 - labelW;
    let x = b.left + 30 + labelW;
    for (const seg of segments) {
      const sv = stateViews.get(seg.state);
      const w = Math.max(8, Math.round((seg.duration / total) * span));
      if (sv && interaction) {
        const inv = el('UMLStateInvariant', { name: seg.state, covered: ref(lifeline), invariant: ref(sv.c) });
        own(interaction, 'fragments', inv);
        const segView = el('UMLTimeSegmentView', { model: ref(inv), containerView: ref(sv.v), left: x, top: (sv.v.top as number) + Math.round(rowH / 2) - 5, width: w, height: 10 });
        (sv.v.containedViews as Ref[]).push(ref(segView));
        own(diagram, 'ownedViews', segView);
      }
      x += w;
    }
  }

  // ------------------------------------------------------------- relationships
  const edgeView = (type: string, tail: string, head: string, modelEl?: Obj): Obj => {
    const v = el(type, {
      model: modelEl ? ref(modelEl) : undefined,
      tail: ref(views.get(tail)!),
      head: ref(views.get(head)!),
      lineStyle: LS_OBLIQUE,
      points: edgePoints(tail, head),
    });
    own(diagram, 'ownedViews', v);
    return v;
  };

  const relationshipConstraint = (modelEl: Obj, r: UMLRelationship) => {
    const body = text(r.constraint);
    if (body) own(modelEl, 'ownedElements', el('UMLConstraint', { specification: body }));
  };

  const navigable = (end: UMLAssociationEnd) => (
    end.navigability === 'navigable' ? 'navigable' : end.navigability === 'nonNavigable' ? 'notNavigable' : 'unspecified'
  );

  const associationEnd = (end: UMLAssociationEnd, nodeId: string, aggregation: string, type = 'UMLAssociationEnd') => {
    return el(type, {
      reference: ref(elements.get(nodeId)!),
      name: text(end.role),
      visibility: visibility(end.visibility),
      multiplicity: multiplicity(end.multiplicity),
      navigable: navigable(end),
      aggregation: aggregation === 'none' ? undefined : aggregation,
      isOrdered: flag(end.isOrdered),
      isUnique: flag(end.isUnique),
      isReadOnly: flag(end.isReadOnly),
      isID: flag(end.isID),
    });
  };

  /**
   * Ownership dot (§11.5.4): the end is an attribute of the classifier at the other end.
   * StarUML expresses this with `ownerAttribute` and draws the dot (and the end's labels) from that attribute.
   */
  const ownEndByOpposite = (endEl: Obj, end: UMLAssociationEnd, endNodeId: string, oppositeNodeId: string) => {
    if (!end.ownedByOpposite) return;
    const opposite = elements.get(oppositeNodeId)!;
    const attr = el('UMLAttribute', {
      name: endEl.name,
      visibility: endEl.visibility,
      type: ref(elements.get(endNodeId)!),
      multiplicity: endEl.multiplicity,
      aggregation: endEl.aggregation,
      isOrdered: endEl.isOrdered,
      isUnique: endEl.isUnique,
      isReadOnly: endEl.isReadOnly,
    });
    own(opposite, 'attributes', attr);
    endEl.ownerAttribute = ref(attr);
  };

  const associationViews = new Map<string, Obj>(); // edge id -> association view
  const associationClasses: { edge: UMLFlowEdge; assoc: Obj }[] = [];
  const connectors = new Map<string, { conn: Obj; view: Obj; count: number }>(); // communication: lifeline pair -> connector
  const label = (n: UMLFlowNode) => (n.type === 'note' ? 'note' : n.data.name || (n.type === 'element' ? n.data.kind : ''));

  for (const e of edges) {
    const r = e.data;
    if (!r || !views.has(e.source) || !views.has(e.target)) continue;
    currentEdge = e.id;
    const src = nodeById.get(e.source)!;
    const tgt = nodeById.get(e.target)!;
    const name = `${label(src)} → ${label(tgt)}`;

    if (r.kind === 'anchor') {
      // A note link goes from the note to the annotated element; either end may be the note.
      const [note, other] = src.type === 'note' ? [e.source, e.target] : [e.target, e.source];
      edgeView('UMLNoteLinkView', note, other);
      continue;
    }
    if (src.type === 'note' || tgt.type === 'note') {
      warnings.push(`Skipped ${r.kind} ${name}: notes can only be attached with a note anchor.`);
      continue;
    }
    if (r.kind === 'containment') {
      // The nesting itself is expressed by the ownership above; the view only draws the ⊕ line.
      edgeView('UMLContainmentView', e.source, e.target);
      continue;
    }
    const sourceEl = elements.get(e.source);
    const targetEl = elements.get(e.target);
    if (!sourceEl || !targetEl) { warnings.push(`Skipped ${r.kind} ${name}.`); continue; }
    const common = {
      // StarUML prefixes derived associations with "/" itself.
      name: text(r.name),
      stereotype: text(r.stereotype) ?? (r.kind === 'usage' ? 'use' : undefined),
    };
    const directed = { ...common, source: ref(sourceEl), target: ref(targetEl) };

    let m: Obj;
    let owner: Obj | undefined = sourceEl;
    switch (r.kind) {
      case 'generalization':
      case 'realization':
        m = el(r.kind === 'generalization' ? 'UMLGeneralization' : 'UMLInterfaceRealization', directed);
        edgeView(r.kind === 'generalization' ? 'UMLGeneralizationView' : 'UMLInterfaceRealizationView', e.source, e.target, m);
        break;
      case 'dependency':
      case 'usage':
        m = el('UMLDependency', directed);
        edgeView('UMLDependencyView', e.source, e.target, m);
        break;
      case 'include':
        m = el('UMLInclude', directed);
        edgeView('UMLIncludeView', e.source, e.target, m);
        break;
      case 'extend':
        m = el('UMLExtend', { ...directed, condition: text(r.guard) });
        edgeView('UMLExtendView', e.source, e.target, m);
        break;
      case 'deployment':
        m = el('UMLDeployment', directed);
        edgeView('UMLDeploymentView', e.source, e.target, m);
        break;
      case 'extension':
        m = el('UMLExtension', directed);
        edgeView('UMLExtensionView', e.source, e.target, m);
        break;
      case 'controlFlow':
      case 'objectFlow':
        m = el(r.kind === 'controlFlow' ? 'UMLControlFlow' : 'UMLObjectFlow', { ...directed, guard: text(r.guard) });
        if (activity) { own(activity, 'edges', m); owner = undefined; }
        edgeView(r.kind === 'controlFlow' ? 'UMLControlFlowView' : 'UMLObjectFlowView', e.source, e.target, m);
        break;
      case 'transition': {
        m = el('UMLTransition', { ...directed, guard: text(r.guard) });
        for (const t of splitList(r.trigger)) own(m, 'triggers', el('UMLEvent', { name: t }));
        if (text(r.effect)) own(m, 'effects', el('UMLOpaqueBehavior', { name: text(r.effect) }));
        if (region) { own(region, 'transitions', m); owner = undefined; }
        edgeView('UMLTransitionView', e.source, e.target, m);
        break;
      }
      case 'message': {
        m = el('UMLMessage', { ...directed, messageSort: r.messageSort && r.messageSort !== 'synchCall' ? r.messageSort : undefined });
        if (interaction) { own(interaction, 'messages', m); owner = undefined; }
        if (kind === 'sequence') {
          const tail = linePartOf.get(e.source);
          const head = linePartOf.get(e.target);
          if (!tail || !head) { warnings.push(`Skipped message ${name}: both ends must be lifelines.`); continue; }
          const sb = box(e.source);
          const tb = box(e.target);
          const y = Math.max(sb.top, tb.top) + SEQUENCE_LAYOUT.head + SEQUENCE_LAYOUT.first + (ranks.get(e.id) ?? 0) * SEQUENCE_LAYOUT.step;
          const sx = Math.round(sb.left + sb.width / 2);
          const tx = Math.round(tb.left + tb.width / 2);
          const pts = e.source === e.target
            ? [{ x: sx, y }, { x: sx + 30, y }, { x: sx + 30, y: y + 20 }, { x: sx, y: y + 20 }]
            : [{ x: sx, y }, { x: tx, y }];
          own(diagram, 'ownedViews', el('UMLSeqMessageView', { model: ref(m), tail: ref(tail), head: ref(head), points: points(pts) }));
        } else {
          // Communication: messages ride on one connector per pair of lifelines.
          const key = [e.source, e.target].sort().join('|');
          let c = connectors.get(key);
          if (!c) {
            const sRole = (sourceEl.represent as Ref | undefined);
            const tRole = (targetEl.represent as Ref | undefined);
            const conn = el('UMLConnector', {});
            conn.end1 = { ...el('UMLConnectorEnd', { reference: sRole }), _parent: ref(conn) };
            conn.end2 = { ...el('UMLConnectorEnd', { reference: tRole }), _parent: ref(conn) };
            own(collaboration ?? model, 'ownedElements', conn);
            c = { conn, view: edgeView('UMLConnectorView', e.source, e.target, conn), count: 0 };
            connectors.set(key, c);
          }
          m.connector = ref(c.conn);
          const mid = { x: Math.round((center(e.source).x + center(e.target).x) / 2), y: Math.round((center(e.source).y + center(e.target).y) / 2) };
          own(diagram, 'ownedViews', el('UMLCommMessageView', {
            model: ref(m), hostEdge: ref(c.view), edgePosition: 1, distance: 20 + c.count * 22, alpha: Math.PI / 2,
            left: mid.x, top: mid.y, width: 60, height: 14,
          }));
          c.count++;
        }
        break;
      }
      case 'link':
      case 'connector': {
        const type = r.kind === 'link' ? 'UMLLink' : 'UMLConnector';
        const endType = r.kind === 'link' ? 'UMLLinkEnd' : 'UMLConnectorEnd';
        m = el(type, common);
        const end1 = associationEnd(r.source, e.source, 'none', endType);
        const end2 = associationEnd(r.target, e.target, 'none', endType);
        end1._parent = ref(m);
        end2._parent = ref(m);
        m.end1 = end1;
        m.end2 = end2;
        edgeView(r.kind === 'link' ? 'UMLLinkView' : 'UMLConnectorView', e.source, e.target, m);
        break;
      }
      default: {
        // association / aggregation / composition / communication path — the whole is the target (end2).
        const aggregation = r.kind === 'aggregation' ? 'shared' : r.kind === 'composition' ? 'composite' : 'none';
        const isPath = r.kind === 'communicationPath';
        m = el(isPath ? 'UMLCommunicationPath' : 'UMLAssociation', { ...common, isDerived: flag(r.isDerived) });
        const end1 = associationEnd(r.source, e.source, 'none');
        const end2 = associationEnd(r.target, e.target, aggregation);
        end1._parent = ref(m);
        end2._parent = ref(m);
        m.end1 = end1;
        m.end2 = end2;
        ownEndByOpposite(end1, r.source, e.source, e.target);
        ownEndByOpposite(end2, r.target, e.target, e.source);
        associationViews.set(e.id, edgeView(isPath ? 'UMLCommunicationPathView' : 'UMLAssociationView', e.source, e.target, m));
        if (!isPath && r.associationClassId && elements.has(r.associationClassId)) associationClasses.push({ edge: e, assoc: m });
      }
    }
    relationshipConstraint(m, r);
    if (owner) own(owner, 'ownedElements', m);
  }

  // Association classes: a UMLAssociationClassLink from the class to the association (dashed line).
  for (const { edge, assoc } of associationClasses) {
    const classId = edge.data!.associationClassId!;
    const classEl = elements.get(classId)!;
    const link = el('UMLAssociationClassLink', { associationSide: ref(assoc), classSide: ref(classEl) });
    own(classEl, 'ownedElements', link);
    const a = center(edge.source);
    const b = center(edge.target);
    own(diagram, 'ownedViews', el('UMLAssociationClassLinkView', {
      model: ref(link),
      tail: ref(views.get(classId)!),
      head: ref(associationViews.get(edge.id)!),
      lineStyle: LS_OBLIQUE,
      points: points([center(classId), { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) }]),
    }));
  }

  return warnings;
}

export function exportStarUml(pages: StarUmlPage[], filename = 'project.mdj'): string[] {
  if (pages.every(p => p.nodes.length === 0 || !diagramMeta(p.kind).starUml)) {
    throw new Error(pages.some(p => !diagramMeta(p.kind).starUml) ? 'Flowcharts, structograms and ER models are not UML; export them as PNG, SVG or PDF.' : 'The project is empty.');
  }
  const { json, warnings } = toStarUml(pages, filename.replace(/\.mdj$/i, ''));
  downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8' }), filename);
  return warnings;
}

// ===========================================================================
// Import
// ===========================================================================

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const rawStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const rawBool = (v: unknown): boolean | undefined => (v === true ? true : undefined);
const rawNum = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const CLASSIFIER_KINDS_BY_TYPE: Record<string, UMLClassifierKind> = {
  UMLClass: 'class', UMLInterface: 'interface', UMLEnumeration: 'enumeration', UMLDataType: 'dataType', UMLPrimitiveType: 'primitiveType',
};
const PACKAGE_VIEWS = new Set(['UMLPackageView', 'UMLModelView', 'UMLSubsystemView', 'UMLProfileView']);
/** Views that only frame or decorate other views; nothing of their own to import. */
const FRAME_VIEWS = new Set(['UMLFrameView', 'UMLTimingFrameView', 'UMLTimingStateView', 'UMLTimeSegmentView']);
const DIAGRAM_KIND_BY_TYPE = new Map(DIAGRAM_KINDS.map(d => [d.starUml, d.kind]));
const VISIBILITY_FROM: Record<string, UMLVisibility> = { public: '+', private: '-', protected: '#', package: '~' };
const DIRECTIONS = new Set<UMLParameterDirection>(['in', 'out', 'inout', 'return']);

export type StarUmlImport = { project: Project; warnings: string[] };

/**
 * Reads a StarUML project (.mdj) and converts its class diagram (the default one, else the first)
 * into an EasyGraphx diagram. Only elements that are drawn on that diagram are imported.
 * The file is untrusted: every value is type-checked, references are resolved through a Map.
 */
export function fromStarUml(text: string): StarUmlImport {
  const root: unknown = JSON.parse(text);
  if (!isRaw(root) || typeof root._type !== 'string') throw new Error('Not a StarUML project.');
  const warnings: string[] = [];

  // Index every element by _id (iterative walk: no recursion limit on deeply nested files).
  const byId = new Map<string, Raw>();
  const stack: unknown[] = [root];
  while (stack.length) {
    const v = stack.pop();
    if (Array.isArray(v)) { stack.push(...v); continue; }
    if (!isRaw(v)) continue;
    if (typeof v._id === 'string' && !byId.has(v._id)) byId.set(v._id, v);
    for (const [k, child] of Object.entries(v)) if (k !== '_parent' && typeof child === 'object' && child !== null) stack.push(child);
  }
  const deref = (v: unknown): Raw | undefined => (isRaw(v) && typeof v.$ref === 'string' ? byId.get(v.$ref) : undefined);
  /** Type / stereotype fields hold either a plain string or a reference to a named element. */
  const nameOf = (v: unknown): string | undefined => rawStr(v)?.trim() || rawStr(deref(v)?.name)?.trim() || undefined;
  const vis = (v: unknown, publicAs: UMLVisibility | undefined): UMLVisibility | undefined =>
    v === undefined ? publicAs : v === 'public' ? publicAs : VISIBILITY_FROM[rawStr(v) ?? ''];

  const allDiagrams = [...byId.values()].filter(e => typeof e._type === 'string' && /Diagram$/.test(e._type));
  const diagrams = allDiagrams.filter(d => DIAGRAM_KIND_BY_TYPE.has(rawStr(d._type)!));
  if (allDiagrams.length > diagrams.length) warnings.push(`Skipped ${allDiagrams.length - diagrams.length} diagram(s) of a type EasyGraphx does not support.`);
  if (diagrams.length === 0) throw new Error('The StarUML project contains no UML diagram.');
  // The default diagram opens first.
  const first = diagrams.find(d => d.defaultDiagram === true);
  if (first) diagrams.sort((a, b) => (a === first ? -1 : b === first ? 1 : 0));

  // Attributes that back an association end (ownership dot) are shown on the line, not in the class.
  const endAttributes = new Set<Raw>();
  for (const e of byId.values()) {
    if (e._type === 'UMLAssociationEnd') { const a = deref(e.ownerAttribute); if (a) endAttributes.add(a); }
  }

  const skipped = new Map<string, number>();
  const skip = (type: string) => skipped.set(type, (skipped.get(type) ?? 0) + 1);

  const importDiagram = (diagram: Raw): { nodes: UMLFlowNode[]; edges: UMLFlowEdge[] } => {
    const nodes: UMLFlowNode[] = [];
    const nodeOfView = new Map<string, string>(); // view _id -> node id
    const usedNodeIds = new Set<string>();
    const views = objects(diagram.ownedViews);
    const edgeViews: Raw[] = [];
    const commMessages: Raw[] = [];
    const nodeOfModel = new Map<Raw, string>(); // lifeline model -> node id (communication messages)

    for (const v of views) {
      const type = rawStr(v._type) ?? '?';
      if (v.head !== undefined && v.tail !== undefined) { edgeViews.push(v); continue; }
      if (type === 'UMLCommMessageView') { commMessages.push(v); continue; }
      if (FRAME_VIEWS.has(type)) continue;
      const position = { x: coord(v.left), y: coord(v.top) };
      const id = uniqueId(v._id, usedNodeIds, 'node');
      const m = deref(v.model);

      if (type === 'UMLNoteView') {
        nodes.push({ id, type: 'note', position, data: { __type__: 'note', text: rawStr(v.text) ?? '' } });
      } else if (PACKAGE_VIEWS.has(type) && m) {
        nodes.push({
          id, type: 'package', position, zIndex: -1, width: size(v.width, 400), height: size(v.height, 300),
          data: { __type__: 'package', name: rawStr(m.name) ?? 'package', stereotypes: nameOf(m.stereotype) },
        });
      } else if (m && Object.hasOwn(CLASSIFIER_KINDS_BY_TYPE, rawStr(m._type) ?? '') && /^UML(Class|Interface|Enumeration|DataType|PrimitiveType)View$/.test(type)) {
        nodes.push({ id, type: 'class', position, data: toClassifier(m, v) });
      } else if (m && toElement(type, v, m)) {
        const node = createElementNode(id, position, toElement(type, v, m)!);
        if (node.width !== undefined) { node.width = size(v.width, node.width); node.height = size(v.height, node.height!); }
        nodes.push(node);
        nodeOfModel.set(m, id);
        // Messages of sequence diagrams end on the lifeline's line part.
        const lp = deref(v.linePart) ?? objects(v.subViews).find(x => x._type === 'UMLLinePartView');
        if (lp) nodeOfView.set(rawStr(lp._id) ?? '', id);
      } else {
        skip(type);
        continue;
      }
      nodeOfView.set(rawStr(v._id) ?? '', id);
    }

    function toElement(type: string, v: Raw, m: Raw): UMLElement | undefined {
      const name = rawStr(m.name)?.slice(0, 1000) ?? '';
      const stereotype = nameOf(m.stereotype);
      const names = (list: unknown) => objects(list).map(x => rawStr(x.name)?.trim()).filter((x): x is string => !!x);
      const mt = rawStr(m._type);
      switch (type) {
        case 'UMLActorView': return createElement('actor', { name, stereotype, isAbstract: rawBool(m.isAbstract) });
        case 'UMLUseCaseView': return createElement('useCase', { name, stereotype, isAbstract: rawBool(m.isAbstract), body: names(m.extensionPoints).join('\n') || undefined });
        case 'UMLUseCaseSubjectView': return createElement('subject', { name, stereotype });
        case 'UMLControlNodeView':
          if (mt === 'UMLInitialNode') return createElement('initial');
          if (mt === 'UMLActivityFinalNode') return createElement('final');
          if (mt === 'UMLFlowFinalNode') return createElement('flowFinal');
          if (mt === 'UMLDecisionNode' || mt === 'UMLMergeNode') return createElement('decision');
          if (mt === 'UMLForkNode' || mt === 'UMLJoinNode') return createElement('fork', { isVertical: rawNum(v.height) > rawNum(v.width) || undefined });
          return undefined;
        case 'UMLPseudostateView':
          switch (m.kind) {
            case 'initial': return createElement('initial');
            case 'choice': return createElement('decision');
            case 'junction': case 'entryPoint': case 'exitPoint': return createElement('junction');
            case 'fork': case 'join': return createElement('fork');
            case 'shallowHistory': return createElement('history');
            case 'deepHistory': return createElement('history', { isDeep: true });
            case 'terminate': return createElement('terminate');
            default: return undefined;
          }
        case 'UMLFinalStateView': return createElement('final');
        case 'UMLActionView':
          if (m.kind === 'sendSignal') return createElement('sendSignal', { name, stereotype });
          if (m.kind === 'acceptEvent' || m.kind === 'acceptSignal' || m.kind === 'timeEvent') return createElement('acceptEvent', { name, stereotype });
          return createElement('action', { name, stereotype });
        case 'UMLObjectNodeView': return createElement('objectNode', { name, stereotype, type: nameOf(m.type) });
        case 'UMLSwimlaneView': return createElement('partition', { name });
        case 'UMLStateView': {
          const lines = [
            ...names(m.entryActivities).map(x => `entry / ${x}`),
            ...names(m.doActivities).map(x => `do / ${x}`),
            ...names(m.exitActivities).map(x => `exit / ${x}`),
          ];
          return createElement('state', { name, stereotype, body: lines.join('\n') || undefined });
        }
        case 'UMLComponentView': return createElement('component', { name, stereotype, isAbstract: rawBool(m.isAbstract) });
        case 'UMLArtifactView': return createElement('artifact', { name, stereotype });
        case 'UMLNodeView': return createElement('node', { name, stereotype });
        case 'UMLPortView': return createElement('port', { name, stereotype, type: nameOf(m.type) });
        case 'UMLPartView': return createElement('part', { name, stereotype, type: nameOf(m.type), multiplicity: rawStr(m.multiplicity)?.trim() || undefined });
        case 'UMLCollaborationView': return createElement('collaboration', { name, stereotype });
        case 'UMLObjectView': {
          const slots = objects(m.slots).map(sl => {
            const n = rawStr(sl.name)?.trim() || nameOf(deref(sl.definingFeature)?.name) || '';
            const val = rawStr(sl.value)?.trim();
            return val ? `${n} = ${val}` : n;
          }).filter(Boolean);
          return createElement('object', { name, stereotype, type: nameOf(m.classifier), body: slots.join('\n') || undefined });
        }
        case 'UMLSeqLifelineView':
        case 'UMLCommLifelineView':
          return createElement('lifeline', { name, stereotype, type: nameOf(deref(m.represent)?.type) });
        case 'UMLCombinedFragmentView': {
          const op = rawStr(m.interactionOperator);
          const guards = objects(m.operands).map(o => rawStr(o.guard)?.trim() || '…');
          return createElement('fragment', {
            operator: INTERACTION_OPERATORS.includes(op as UMLInteractionOperator) ? op as UMLInteractionOperator : 'alt',
            body: guards.join('\n') || undefined,
          });
        }
        case 'UMLInteractionUseView': return createElement('interactionUse', { name: name || nameOf(m.refersTo) || '' });
        case 'UMLTimingLifelineView': {
          // States are the lifeline's state views (top to bottom), the timeline its time segments (left to right).
          const stateViews = objects(views).filter(x => x._type === 'UMLTimingStateView' && deref(x.containerView) === v)
            .sort((a, b) => rawNum(a.top) - rawNum(b.top));
          const states = stateViews.map(x => rawStr(deref(x.model)?.name)?.trim() || '?');
          const segments = objects(views).filter(x => x._type === 'UMLTimeSegmentView' && stateViews.includes(deref(x.containerView) as Raw))
            .sort((a, b) => rawNum(a.left) - rawNum(b.left))
            .map(x => `${rawStr(deref(deref(x.containerView)?.model)?.name)?.trim() || '?'} ${Math.max(1, Math.round(rawNum(x.width)))}`);
          return createElement('timingLifeline', {
            name, stereotype, type: nameOf(deref(m.represent)?.type),
            body: states.join('\n') || undefined, timeline: segments.join(', ') || undefined,
          });
        }
        case 'UMLStereotypeView': {
          const attrs = objects(m.attributes).map(a => [rawStr(a.name)?.trim(), nameOf(a.type)].filter(Boolean).join(' : ')).filter(Boolean);
          return createElement('stereotype', { name, body: attrs.join('\n') || undefined });
        }
        case 'UMLMetaClassView': return createElement('metaclass', { name });
        default: return undefined;
      }
    }

    function toClassifier(m: Raw, v: Raw): UMLClass {
      const kind = CLASSIFIER_KINDS_BY_TYPE[rawStr(m._type)!];
      const params = objects(m.templateParameters).map(t => {
        const name = rawStr(t.name)?.trim() ?? '';
        const pt = nameOf(t.parameterType);
        return pt ? `${name} -> ${pt}` : name;
      }).filter(Boolean);
      return {
        __type__: 'class',
        kind,
        name: rawStr(m.name) ?? '',
        stereotypes: nameOf(m.stereotype),
        visibility: vis(m.visibility, undefined),
        isAbstract: rawBool(m.isAbstract),
        isLeaf: rawBool(m.isLeaf),
        templateParameters: params.length ? params.join(', ') : undefined,
        hideAttributes: rawBool(v.suppressAttributes),
        hideOperations: rawBool(v.suppressOperations),
        attributes: objects(m.attributes).filter(a => !endAttributes.has(a)).map(a => ({
          __type__: 'attribute',
          id: newImportId('attr'),
          name: rawStr(a.name) ?? '',
          visibility: vis(a.visibility, '+'),
          type: nameOf(a.type),
          multiplicity: rawStr(a.multiplicity)?.trim() || undefined,
          defaultValue: rawStr(a.defaultValue)?.trim() || undefined,
          isStatic: rawBool(a.isStatic),
          isDerived: rawBool(a.isDerived),
          isReadOnly: rawBool(a.isReadOnly),
          isOrdered: rawBool(a.isOrdered),
          isUnique: rawBool(a.isUnique),
          isID: rawBool(a.isID),
        })),
        methods: objects(m.operations).map(o => {
          const ps = objects(o.parameters);
          const ret = ps.find(p => p.direction === 'return');
          return {
            __type__: 'method',
            id: newImportId('op'),
            name: rawStr(o.name) ?? '',
            visibility: vis(o.visibility, '+'),
            isStatic: rawBool(o.isStatic),
            isAbstract: rawBool(o.isAbstract),
            isQuery: rawBool(o.isQuery),
            returnType: ret ? nameOf(ret.type) : undefined,
            returnMultiplicity: ret ? rawStr(ret.multiplicity)?.trim() || undefined : undefined,
            parameters: ps.filter(p => p !== ret).map(p => {
              const dir = rawStr(p.direction) as UMLParameterDirection | undefined;
              return {
                __type__: 'parameter',
                id: newImportId('param'),
                name: rawStr(p.name) ?? '',
                type: nameOf(p.type),
                direction: dir && dir !== 'in' && DIRECTIONS.has(dir) ? dir : undefined,
                multiplicity: rawStr(p.multiplicity)?.trim() || undefined,
                defaultValue: rawStr(p.defaultValue)?.trim() || undefined,
              };
            }),
          };
        }),
        literals: kind === 'enumeration'
          ? objects(m.literals).map(l => ({ __type__: 'literal', id: newImportId('lit'), name: rawStr(l.name) ?? '' }))
          : [],
        constraints: objects(m.ownedElements).filter(c => c._type === 'UMLConstraint').map(c => ({
          __type__: 'constraint', id: newImportId('cons'), name: rawStr(c.name)?.trim() || undefined, body: rawStr(c.specification) ?? '',
        })),
      };
    }

    const navigability = (end: Raw, other: Raw): UMLNavigability => {
      if (end.navigable === 'navigable') return 'navigable';
      if (end.navigable === 'notNavigable') return 'nonNavigable';
      // StarUML 3 stored a boolean (default true): an arrow is drawn where only this end is navigable.
      if (typeof end.navigable === 'boolean' || typeof other.navigable === 'boolean') {
        return end.navigable !== false && other.navigable === false ? 'navigable' : 'unspecified';
      }
      return 'unspecified';
    };
    const toEnd = (end: Raw, other: Raw): UMLAssociationEnd => ({
      role: rawStr(end.name)?.trim() || undefined,
      multiplicity: rawStr(end.multiplicity)?.trim() || undefined,
      visibility: vis(end.visibility, undefined),
      navigability: navigability(end, other),
      isOrdered: rawBool(end.isOrdered),
      isUnique: rawBool(end.isUnique),
      isReadOnly: rawBool(end.isReadOnly),
      isID: rawBool(end.isID),
      ownedByOpposite: deref(end.ownerAttribute) ? true : undefined,
    });

    const edges: UMLFlowEdge[] = [];
    const edgeOfView = new Map<string, UMLFlowEdge>();
    const usedEdgeIds = new Set<string>();
    const assocClassLinks: Raw[] = [];
    for (const v of edgeViews) {
      const type = rawStr(v._type) ?? '?';
      if (type === 'UMLAssociationClassLinkView') { assocClassLinks.push(v); continue; }
      let source = nodeOfView.get(rawStr((v.tail as Raw)?.$ref) ?? '');
      let target = nodeOfView.get(rawStr((v.head as Raw)?.$ref) ?? '');
      if (!source || !target) { skip(type); continue; }
      const m = deref(v.model) ?? {};
      const constraint = objects(m.ownedElements).find(c => c._type === 'UMLConstraint');
      const common: Partial<UMLRelationship> = {
        name: rawStr(m.name)?.trim() || undefined,
        stereotype: nameOf(m.stereotype),
        constraint: rawStr(constraint?.specification)?.trim() || undefined,
      };
      let kind: UMLRelationshipKind;
      switch (type) {
        case 'UMLNoteLinkView': kind = 'anchor'; break;
        case 'UMLContainmentView': kind = 'containment'; break;
        case 'UMLGeneralizationView': kind = 'generalization'; break;
        case 'UMLInterfaceRealizationView': kind = 'realization'; break;
        case 'UMLDependencyView':
          kind = common.stereotype === 'use' ? 'usage' : 'dependency';
          if (kind === 'usage') common.stereotype = undefined;
          break;
        case 'UMLAbstractionView': kind = 'dependency'; common.stereotype ??= 'abstraction'; break;
        case 'UMLIncludeView': kind = 'include'; break;
        case 'UMLExtendView': kind = 'extend'; common.guard = rawStr(m.condition)?.trim() || undefined; break;
        case 'UMLDeploymentView': kind = 'deployment'; break;
        case 'UMLExtensionView': kind = 'extension'; break;
        case 'UMLControlFlowView':
        case 'UMLObjectFlowView':
          kind = type === 'UMLControlFlowView' ? 'controlFlow' : 'objectFlow';
          common.guard = rawStr(m.guard)?.trim() || undefined;
          break;
        case 'UMLTransitionView': {
          kind = 'transition';
          const names = (list: unknown) => objects(list).map(x => rawStr(x.name)?.trim()).filter(Boolean).join(', ') || undefined;
          Object.assign(common, { trigger: names(m.triggers), guard: rawStr(m.guard)?.trim() || undefined, effect: names(m.effects) });
          break;
        }
        case 'UMLSeqMessageView': {
          kind = 'message';
          const sort = rawStr(m.messageSort) === 'asynchSignal' ? 'asynchCall' : rawStr(m.messageSort);
          common.messageSort = MESSAGE_SORTS.some(x => x.value === sort) ? sort as UMLMessageSort : undefined;
          // Ordered by height on the diagram (first point of the message line).
          common.order = Number(/^-?\d+(\.\d+)?:(-?\d+(\.\d+)?)/.exec(rawStr(v.points) ?? '')?.[2] ?? 0);
          break;
        }
        case 'UMLConnectorView':
          // In communication diagrams connectors only carry the messages.
          if (diagram._type === 'UMLCommunicationDiagram') continue;
          kind = 'connector';
          Object.assign(common, { source: toEnd(isRaw(m.end1) ? m.end1 : {}, isRaw(m.end2) ? m.end2 : {}), target: toEnd(isRaw(m.end2) ? m.end2 : {}, isRaw(m.end1) ? m.end1 : {}) });
          break;
        case 'UMLLinkView':
        case 'UMLCommunicationPathView':
          kind = type === 'UMLLinkView' ? 'link' : 'communicationPath';
          Object.assign(common, { source: toEnd(isRaw(m.end1) ? m.end1 : {}, isRaw(m.end2) ? m.end2 : {}), target: toEnd(isRaw(m.end2) ? m.end2 : {}, isRaw(m.end1) ? m.end1 : {}) });
          break;
        case 'UMLRealizationView': kind = 'dependency'; common.stereotype ??= 'realize'; break;
        case 'UMLAssociationView': {
          let end1 = isRaw(m.end1) ? m.end1 : {};
          let end2 = isRaw(m.end2) ? m.end2 : {};
          // The diamond is drawn at the target (the whole) in EasyGraphx.
          if (end1.aggregation === 'shared' || end1.aggregation === 'composite') {
            [end1, end2] = [end2, end1];
            [source, target] = [target, source];
          }
          kind = end2.aggregation === 'composite' ? 'composition' : end2.aggregation === 'shared' ? 'aggregation' : 'association';
          Object.assign(common, { isDerived: rawBool(m.isDerived), source: toEnd(end1, end2), target: toEnd(end2, end1) });
          break;
        }
        default: skip(type); continue;
      }
      const e = makeEdge(source, target, kind, common);
      const edge = { ...e, id: uniqueId(v._id, usedEdgeIds, 'edge') };
      edges.push(edge);
      edgeOfView.set(rawStr(v._id) ?? '', edge);
    }

    // Communication diagrams: messages hang on connectors; their order is the interaction's message order.
    for (const v of commMessages) {
      const m = deref(v.model);
      const source = m && nodeOfModel.get(deref(m.source) as Raw);
      const target = m && nodeOfModel.get(deref(m.target) as Raw);
      if (!m || !source || !target) { skip('UMLCommMessageView'); continue; }
      const order = objects(deref(m._parent)?.messages).indexOf(m);
      const sort = rawStr(m.messageSort) === 'asynchSignal' ? 'asynchCall' : rawStr(m.messageSort);
      const e = makeEdge(source, target, 'message', {
        name: rawStr(m.name)?.trim() || undefined,
        messageSort: MESSAGE_SORTS.some(x => x.value === sort) ? sort as UMLMessageSort : undefined,
        order: order >= 0 ? order + 1 : edges.length + 1,
      });
      edges.push({ ...e, id: uniqueId(v._id, usedEdgeIds, 'edge') });
    }
    // Sequence messages: replace the y coordinate by the rank 1..n.
    const seq = edges.filter(e => e.data?.kind === 'message' && diagram._type === 'UMLSequenceDiagram').sort((a, b) => (a.data!.order ?? 0) - (b.data!.order ?? 0));
    seq.forEach((e, i) => { e.data!.order = i + 1; });

    for (const v of assocClassLinks) {
      const classNode = nodeOfView.get(rawStr((v.tail as Raw)?.$ref) ?? '');
      const edge = edgeOfView.get(rawStr((v.head as Raw)?.$ref) ?? '');
      const node = nodes.find(n => n.id === classNode);
      if (edge?.data && node?.type === 'class' && node.data.kind === 'class') edge.data.associationClassId = node.id;
      else skip('UMLAssociationClassLinkView');
    }

    return { nodes, edges };
  };

  const usedPageIds = new Set<string>();
  const pages: DiagramPage[] = diagrams.slice(0, 200).map((d, i) => ({
    id: uniqueId(d._id, usedPageIds, 'diagram'),
    name: rawStr(d.name)?.trim().slice(0, 200) || `Diagram ${i + 1}`,
    kind: DIAGRAM_KIND_BY_TYPE.get(rawStr(d._type)!) ?? 'class' as DiagramKind,
    ...importDiagram(d),
  }));
  if (skipped.size) {
    warnings.push(`Skipped elements EasyGraphx cannot show: ${[...skipped].map(([t, n]) => `${n}× ${t.replace(/^UML|View$/g, '')}`).join(', ')}.`);
  }
  return { project: { format: 'easygraphx', version: 3, activeId: pages[0].id, diagrams: pages }, warnings };
}

let importCounter = 0;
const newImportId = (prefix: string) => `${prefix}-mdj-${Date.now().toString(36)}-${(importCounter++).toString(36)}`;

/** Opens either an EasyGraphx JSON file or a StarUML project (.mdj). */
export function parseDiagramFile(text: string): StarUmlImport {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error('The file is not valid JSON.'); }
  if (isRaw(json) && typeof json._type === 'string') return fromStarUml(text);
  return { project: parseProject(text), warnings: [] };
}
