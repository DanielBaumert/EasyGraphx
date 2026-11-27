import type { UMLFlowEdge, UMLFlowNode } from './Storage';
import { bodyLines, elementMeta, parseTimeline, relationshipMeta, type UMLClass, type UMLClassifierKind } from './Uml';
import { allowedRelationshipKinds, diagramMeta, type DiagramKind } from './Diagrams';

export type Issue = {
  severity: 'error' | 'warning';
  message: string;
  nodeId?: string;
  edgeId?: string;
};

/** A bound is a natural number, `*`, or a name/expression such as `n` or `MAX` (a ValueSpecification). */
const BOUND = String.raw`(\d+|\*|[A-Za-z_][\w.]*)`;
const MULTIPLICITY = new RegExp(String.raw`^\s*\[?\s*${BOUND}(\s*\.\.\s*${BOUND})?\s*\]?\s*$`);

type Bound = number | '*' | 'expr';
const toBound = (b: string): Bound => (b === '*' ? '*' : /^\d+$/.test(b) ? Number(b) : 'expr');

/** Parsed bounds, or undefined if the text is empty or not a multiplicity. */
export function parseMultiplicity(m?: string): { lower: Bound; upper: Bound } | undefined {
  if (!m || !m.trim()) return undefined;
  const match = MULTIPLICITY.exec(m);
  if (!match) return undefined;
  const upper = toBound(match[3] ?? match[1]);
  // A lone `*` means 0..*.
  const lower = match[3] === undefined && match[1] === '*' ? 0 : toBound(match[1]);
  return { lower, upper };
}

export function isValidMultiplicity(m?: string): boolean {
  if (!m || !m.trim()) return true;
  const p = parseMultiplicity(m);
  if (!p) return false;
  if (p.lower === '*') return false;
  if (typeof p.lower === 'number' && typeof p.upper === 'number') return p.upper >= p.lower;
  return true;
}

/**
 * Classifier::maySpecializeType — the specific classifier must be of the same metaclass
 * as the general one or a specialization of it (Enumeration and PrimitiveType are DataTypes).
 */
function maySpecialize(specific: UMLClassifierKind, general: UMLClassifierKind): boolean {
  if (specific === general) return true;
  return general === 'dataType' && (specific === 'enumeration' || specific === 'primitiveType');
}

/** A light-weight checker for the most common UML 2.5 well-formedness rules. */
export function validateDiagram(nodes: UMLFlowNode[], edges: UMLFlowEdge[], diagram: DiagramKind = 'class'): Issue[] {
  const issues: Issue[] = [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  const classifier = (id: string): UMLClass | undefined => {
    const n = byId.get(id);
    return n?.type === 'class' ? n.data : undefined;
  };

  // --- Classifier rules ------------------------------------------------------
  const names = new Map<string, string[]>();
  for (const n of nodes) {
    if (n.type !== 'class') continue;
    const c = n.data;
    const label = c.name || '(unnamed)';
    if (!c.name.trim()) issues.push({ severity: 'error', message: 'A classifier has no name.', nodeId: n.id });
    names.set(c.name, [...(names.get(c.name) ?? []), n.id]);

    if (c.kind !== 'interface' && !c.isAbstract && c.methods.some(m => m.isAbstract)) {
      issues.push({ severity: 'warning', message: `${label} has abstract operations but is not abstract.`, nodeId: n.id });
    }
    if (c.isAbstract && c.isLeaf) {
      issues.push({ severity: 'error', message: `${label} cannot be both {abstract} and {leaf}.`, nodeId: n.id });
    }
    const attrNames = new Set<string>();
    for (const a of c.attributes) {
      if (!a.name.trim()) issues.push({ severity: 'warning', message: `${label} has an unnamed attribute.`, nodeId: n.id });
      else if (attrNames.has(a.name)) issues.push({ severity: 'error', message: `${label} declares attribute “${a.name}” twice.`, nodeId: n.id });
      attrNames.add(a.name);
      if (!isValidMultiplicity(a.multiplicity)) issues.push({ severity: 'error', message: `${label}.${a.name}: invalid multiplicity “${a.multiplicity}”.`, nodeId: n.id });
    }
    const signatures = new Set<string>();
    for (const m of c.methods) {
      if (!m.name.trim()) issues.push({ severity: 'warning', message: `${label} has an unnamed operation.`, nodeId: n.id });
      const sig = `${m.name}(${m.parameters.filter(p => p.direction !== 'return').map(p => p.type ?? '').join(',')})`;
      if (signatures.has(sig)) issues.push({ severity: 'error', message: `${label} declares ${sig} twice.`, nodeId: n.id });
      signatures.add(sig);
      if (m.isAbstract && m.isStatic) issues.push({ severity: 'warning', message: `${label}.${m.name}() is static and abstract.`, nodeId: n.id });
    }
    if (c.kind === 'enumeration' && c.literals.length === 0) {
      issues.push({ severity: 'warning', message: `Enumeration ${label} has no literals.`, nodeId: n.id });
    }
  }
  for (const [name, ids] of names) {
    if (name.trim() && ids.length > 1) {
      issues.push({ severity: 'warning', message: `${ids.length} classifiers are named “${name}”.`, nodeId: ids[1] });
    }
  }

  // --- Relationship rules ----------------------------------------------------
  const parents = new Map<string, string[]>();
  const assocClassUse = new Map<string, string[]>();
  for (const e of edges) {
    const r = e.data;
    if (!r) continue;
    const meta = relationshipMeta(r.kind);
    const s = byId.get(e.source);
    const t = byId.get(e.target);
    const sc = classifier(e.source);
    const tc = classifier(e.target);
    const label = (n?: UMLFlowNode) => (!n ? '?' : n.type === 'note' ? 'note' : n.data.name || (n.type === 'element' ? elementMeta(n.data.kind).label.toLowerCase() : '?'));
    const what = `${meta.label} ${label(s)} → ${label(t)}`;

    if (!allowedRelationshipKinds(diagram, { type: s?.type, data: s?.data }, { type: t?.type, data: t?.data }).includes(r.kind)) {
      issues.push({ severity: 'error', message: `${what}: not possible between these elements in a ${diagramMeta(diagram).label.toLowerCase()}.`, edgeId: e.id });
    }

    if (r.kind === 'generalization') {
      if (e.source === e.target) issues.push({ severity: 'error', message: `${sc?.name ?? '?'} cannot generalize itself.`, edgeId: e.id });
      if (sc && tc && !maySpecialize(sc.kind, tc.kind)) issues.push({ severity: 'error', message: `${what}: a ${sc.kind} cannot specialize a ${tc.kind}.`, edgeId: e.id });
      if (tc?.isLeaf) issues.push({ severity: 'error', message: `${what}: ${tc.name} is {leaf} and cannot be specialized.`, edgeId: e.id });
      parents.set(e.source, [...(parents.get(e.source) ?? []), e.target]);
    }
    if (r.kind === 'realization' && tc && tc.kind !== 'interface') {
      issues.push({ severity: 'warning', message: `${what}: the realized element should be an interface.`, edgeId: e.id });
    }
    if (r.kind === 'composition' && e.source === e.target) {
      issues.push({ severity: 'warning', message: `${what}: a reflexive composition implies an instance owns itself; use 0..1 on the owner end.`, edgeId: e.id });
    }
    for (const [side, end] of [['source', r.source], ['target', r.target]] as const) {
      if (!isValidMultiplicity(end.multiplicity)) {
        issues.push({ severity: 'error', message: `${what}: invalid ${side} multiplicity “${end.multiplicity}”.`, edgeId: e.id });
      }
    }
    if (r.kind === 'composition') {
      // Property::multiplicity_of_composite — the composite end's upper bound must be ≤ 1.
      const owner = parseMultiplicity(r.target.multiplicity);
      if (owner && (owner.upper === '*' || (typeof owner.upper === 'number' && owner.upper > 1))) {
        issues.push({ severity: 'error', message: `${what}: the owner (whole) end of a composition must have an upper bound of at most 1.`, edgeId: e.id });
      }
    }
    if (r.associationClassId) {
      const ac = byId.get(r.associationClassId);
      if (!meta.hasEnds) {
        issues.push({ severity: 'error', message: `${what}: only associations can have an association class.`, edgeId: e.id });
      } else if (!ac) {
        issues.push({ severity: 'error', message: `${what}: its association class no longer exists.`, edgeId: e.id });
      } else if (ac.type === 'class' && ac.data.kind !== 'class') {
        issues.push({ severity: 'error', message: `${what}: an association class must be a class, not a ${ac.data.kind}.`, edgeId: e.id });
      } else {
        assocClassUse.set(r.associationClassId, [...(assocClassUse.get(r.associationClassId) ?? []), e.id]);
      }
    }
  }

  for (const [classId, uses] of assocClassUse) {
    if (uses.length > 1) {
      issues.push({ severity: 'error', message: `${classifier(classId)?.name ?? '?'} is the association class of ${uses.length} associations (an association class is one association).`, edgeId: uses[1] });
    }
  }

  issues.push(...behaviourRules(nodes, edges, diagram));

  // Classifier constraints
  for (const n of nodes) {
    if (n.type !== 'class') continue;
    for (const c of n.data.constraints ?? []) {
      if (!c.body.trim()) issues.push({ severity: 'warning', message: `${n.data.name || '(unnamed)'} has an empty constraint.`, nodeId: n.id });
    }
  }

  // Cyclic generalization (UML: a classifier may not be its own ancestor).
  const visiting = new Set<string>();
  const done = new Set<string>();
  const reported = new Set<string>();
  const dfs = (id: string, path: string[]) => {
    if (done.has(id)) return;
    if (visiting.has(id)) {
      const cycle = path.slice(path.indexOf(id));
      const key = [...cycle].sort().join('|');
      if (!reported.has(key) && cycle.length > 1) {
        reported.add(key);
        issues.push({
          severity: 'error',
          message: `Cyclic generalization: ${[...cycle, id].map(x => classifier(x)?.name ?? x).join(' → ')}.`,
          nodeId: id,
        });
      }
      return;
    }
    visiting.add(id);
    for (const p of parents.get(id) ?? []) dfs(p, [...path, id]);
    visiting.delete(id);
    done.add(id);
  };
  for (const id of parents.keys()) dfs(id, []);

  return issues;
}

/** Rules for the elements of the non-class diagrams (activities, state machines, interactions, …). */
function behaviourRules(nodes: UMLFlowNode[], edges: UMLFlowEdge[], diagram: DiagramKind): Issue[] {
  const issues: Issue[] = [];
  const elements = nodes.flatMap(n => (n.type === 'element' ? [{ id: n.id, d: n.data }] : []));
  const out = (id: string) => edges.filter(e => e.source === id && e.data?.kind !== 'anchor');
  const inc = (id: string) => edges.filter(e => e.target === id && e.data?.kind !== 'anchor');

  for (const { id, d } of elements) {
    const meta = elementMeta(d.kind);
    if (meta.named && !d.name.trim() && d.kind !== 'partition') {
      issues.push({ severity: 'warning', message: `A ${meta.label.toLowerCase()} has no name.`, nodeId: id });
    }
    if (d.kind === 'decision' && out(id).length > 1 && out(id).some(e => !e.data?.guard?.trim())) {
      issues.push({ severity: 'warning', message: 'Every flow leaving a decision should have a [guard].', nodeId: id });
    }
    if (d.kind === 'initial' && diagram === 'stateMachine') {
      if (out(id).length !== 1) issues.push({ severity: 'error', message: 'An initial pseudostate has exactly one outgoing transition.', nodeId: id });
      if (out(id).some(e => e.data?.trigger?.trim() || e.data?.guard?.trim())) {
        issues.push({ severity: 'error', message: 'The transition from the initial pseudostate cannot have a trigger or guard.', nodeId: id });
      }
    }
    if ((d.kind === 'action' || d.kind === 'state') && inc(id).length === 0 && out(id).length === 0 && elements.length > 1) {
      issues.push({ severity: 'warning', message: `${d.name || meta.label} is not connected.`, nodeId: id });
    }
    if (d.kind === 'timingLifeline') {
      const states = new Set(bodyLines(d.body));
      const unknown = parseTimeline(d.timeline).filter(s => !states.has(s.state)).map(s => s.state);
      if (unknown.length) issues.push({ severity: 'error', message: `${d.name || 'Timing lifeline'}: unknown state ${[...new Set(unknown)].join(', ')} in the timeline.`, nodeId: id });
    }
  }
  const initials = elements.filter(x => x.d.kind === 'initial');
  if ((diagram === 'activity' || diagram === 'stateMachine' || diagram === 'interactionOverview') && elements.length > 0 && initials.length === 0) {
    issues.push({ severity: 'warning', message: 'The diagram has no initial node.' });
  }
  if (diagram === 'stateMachine' && initials.length > 1) {
    issues.push({ severity: 'warning', message: 'A region has at most one initial pseudostate.', nodeId: initials[1].id });
  }
  if (diagram === 'sequence' || diagram === 'communication') {
    for (const e of edges) {
      if (e.data?.kind === 'message' && !e.data.name?.trim() && e.data.messageSort !== 'reply' && e.data.messageSort !== 'createMessage') {
        issues.push({ severity: 'warning', message: 'A message has no name.', edgeId: e.id });
      }
    }
  }
  return issues;
}
