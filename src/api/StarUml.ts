import { packageParents, nodeRect } from './Layout';
import { downloadBlob, type UMLFlowEdge, type UMLFlowNode } from './Storage';
import type {
  UMLAssociationEnd, UMLAttribute, UMLClass, UMLClassifierKind, UMLOperation, UMLParameter, UMLRelationship, UMLVisibility,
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

export function toStarUml(nodes: UMLFlowNode[], edges: UMLFlowEdge[], projectName = 'EasyGraphx'): StarUmlResult {
  const warnings: string[] = [];
  const project = el('Project', { name: projectName });
  const model = el('UMLModel', { name: 'Model' });
  own(project, 'ownedElements', model);
  const diagram = el('UMLClassDiagram', { name: 'Main', defaultDiagram: true });
  own(model, 'ownedElements', diagram);

  const nodeById = new Map(nodes.map(n => [n.id, n]));
  const elements = new Map<string, Obj>(); // node id -> model element (classifiers, packages)
  const views = new Map<string, Obj>(); // node id -> view

  // ------------------------------------------------------------- geometry
  const rects = new Map(nodes.map(n => {
    const r = nodeRect(n);
    return [n.id, { x: r.x, y: r.y, w: r.w || DEFAULT_SIZE.w, h: r.h || DEFAULT_SIZE.h }];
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
  const edgePoints = (source: string, target: string) => {
    if (source !== target) return points([center(source), center(target)]);
    // Self loop over the top-right corner.
    const b = box(source);
    const r = b.left + b.width;
    return points([
      { x: r, y: b.top + 20 }, { x: r + 30, y: b.top + 20 }, { x: r + 30, y: b.top - 30 },
      { x: r - 30, y: b.top - 30 }, { x: r - 30, y: b.top },
    ]);
  };

  // ------------------------------------------------------------- classifiers & packages
  const classNodes = nodes.filter(n => n.type === 'class');
  const classByName = new Map<string, Obj>();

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
    }
  }

  /** A type name that matches an exported classifier becomes a reference to it. */
  const typeRef = (t?: string): Ref | string | undefined => {
    const name = text(t);
    const target = name ? classByName.get(name) : undefined;
    return target ? ref(target) : name;
  };

  const attribute = (owner: Obj, a: UMLAttribute) => {
    const mods = splitList(a.modifiers).map(m => m.toLowerCase());
    own(owner, 'attributes', el('UMLAttribute', {
      name: a.name,
      visibility: visibility(a.visibility),
      type: typeRef(a.type),
      multiplicity: multiplicity(a.multiplicity),
      defaultValue: text(a.defaultValue),
      isStatic: flag(a.isStatic),
      isDerived: flag(a.isDerived),
      isReadOnly: flag(a.isReadOnly || mods.includes('readonly')),
      isOrdered: flag(mods.includes('ordered')),
      isUnique: flag(mods.includes('unique')),
      isID: flag(mods.includes('id')),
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
  // A node belongs to the element it is nested in by a containment edge, else to its enclosing package.
  const parents = packageParents(nodes);
  const containedBy = new Map<string, string>();
  for (const e of edges) {
    if (e.data?.kind === 'containment' && elements.has(e.source) && elements.has(e.target)) containedBy.set(e.source, e.target);
  }
  const ownerIdOf = (id: string) => containedBy.get(id) ?? parents.get(id);
  for (const n of nodes) {
    const e = elements.get(n.id);
    if (!e) continue;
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

  // Packages first so they are drawn behind their content; outer (larger) packages before inner ones.
  const area = (id: string) => rects.get(id)!.w * rects.get(id)!.h;
  for (const n of nodes.filter(x => x.type === 'package').sort((a, b) => area(b.id) - area(a.id))) {
    addView(n.id, el('UMLPackageView', { model: ref(elements.get(n.id)!), ...box(n.id) }));
  }

  for (const n of classNodes) {
    const c = n.data as UMLClass;
    addView(n.id, el(CLASSIFIER_TYPES[c.kind].view, {
      model: ref(elements.get(n.id)!),
      ...box(n.id),
      // Interfaces default to the "lollipop" icon in StarUML; show them as a box like EasyGraphx does.
      stereotypeDisplay: c.kind === 'interface' ? 'label' : undefined,
      suppressAttributes: flag(c.hideAttributes),
      suppressOperations: flag(c.hideOperations),
      suppressReceptions: true,
    }));
  }

  for (const n of nodes) {
    if (n.type !== 'note') continue;
    addView(n.id, el('UMLNoteView', { text: n.data.isConstraint ? `{${n.data.text}}` : n.data.text, ...box(n.id) }));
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

  const associationEnd = (end: UMLAssociationEnd, nodeId: string, aggregation: string) => {
    const props = splitList(end.properties).map(p => p.toLowerCase());
    return el('UMLAssociationEnd', {
      reference: ref(elements.get(nodeId)!),
      name: text(end.role),
      visibility: visibility(end.visibility),
      multiplicity: multiplicity(end.multiplicity),
      navigable: navigable(end),
      aggregation: aggregation === 'none' ? undefined : aggregation,
      isOrdered: flag(props.includes('ordered')),
      isUnique: flag(props.includes('unique')),
      isReadOnly: flag(props.includes('readonly')),
      isID: flag(props.includes('id')),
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
  let generalizationSets = 0;
  const label = (n: UMLFlowNode) => (n.type === 'note' ? 'note' : n.data.name);

  for (const e of edges) {
    const r = e.data;
    if (!r || !views.has(e.source) || !views.has(e.target)) continue;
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
    const needsClassifiers = ['association', 'aggregation', 'composition', 'generalization', 'realization'].includes(r.kind);
    if (needsClassifiers && (src.type !== 'class' || tgt.type !== 'class')) {
      warnings.push(`Skipped ${r.kind} ${name}: both ends must be classifiers.`);
      continue;
    }

    const sourceEl = elements.get(e.source)!;
    const targetEl = elements.get(e.target)!;
    const common = {
      name: text(r.isDerived && r.name ? `/${r.name}` : r.name),
      stereotype: text(r.stereotype) ?? (r.kind === 'usage' ? 'use' : undefined),
    };

    let m: Obj;
    switch (r.kind) {
      case 'generalization':
      case 'realization':
        m = el(r.kind === 'generalization' ? 'UMLGeneralization' : 'UMLInterfaceRealization', { ...common, source: ref(sourceEl), target: ref(targetEl) });
        if (r.generalizationSet) generalizationSets++;
        edgeView(r.kind === 'generalization' ? 'UMLGeneralizationView' : 'UMLInterfaceRealizationView', e.source, e.target, m);
        break;
      case 'dependency':
      case 'usage':
        m = el('UMLDependency', { ...common, source: ref(sourceEl), target: ref(targetEl) });
        edgeView('UMLDependencyView', e.source, e.target, m);
        break;
      default: {
        // association / aggregation / composition — the whole is the target (end2).
        const aggregation = r.kind === 'aggregation' ? 'shared' : r.kind === 'composition' ? 'composite' : 'none';
        m = el('UMLAssociation', { ...common, isDerived: flag(r.isDerived) });
        const end1 = associationEnd(r.source, e.source, 'none');
        const end2 = associationEnd(r.target, e.target, aggregation);
        end1._parent = ref(m);
        end2._parent = ref(m);
        m.end1 = end1;
        m.end2 = end2;
        ownEndByOpposite(end1, r.source, e.source, e.target);
        ownEndByOpposite(end2, r.target, e.target, e.source);
        associationViews.set(e.id, edgeView('UMLAssociationView', e.source, e.target, m));
        if (r.associationClassId && elements.has(r.associationClassId)) associationClasses.push({ edge: e, assoc: m });
      }
    }
    relationshipConstraint(m, r);
    own(sourceEl, 'ownedElements', m);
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

  if (generalizationSets) warnings.push('Generalization sets are not supported by StarUML and were left out.');

  return { json: JSON.stringify(project, null, '\t'), warnings };
}

export function exportStarUml(nodes: UMLFlowNode[], edges: UMLFlowEdge[], filename = 'diagram.mdj'): string[] {
  if (nodes.length === 0) throw new Error('The diagram is empty.');
  const { json, warnings } = toStarUml(nodes, edges, filename.replace(/\.mdj$/i, ''));
  downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8' }), filename);
  return warnings;
}
