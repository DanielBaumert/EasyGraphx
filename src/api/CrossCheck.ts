/**
 * Checks across diagrams: the diagrams of a project describe one system, so a message in a sequence diagram
 * should be an operation of the receiver's class, an object should be an instance of an existing class, and so on.
 */
import type { DiagramPage, UMLFlowNode } from './Storage';
import type { Issue } from './Validation';
import { isAssociationLike, type UMLClass } from './Uml';
import { listBehaviours } from './CodeGen';
import { flowchartStarts } from './Flowchart';

type ClassInfo = { c: UMLClass; page: DiagramPage };

/** All classes of the project by name, with their own and inherited features. */
function classIndex(pages: DiagramPage[]) {
  const byName = new Map<string, ClassInfo>();
  const supers = new Map<string, Set<string>>();
  const associated = new Set<string>();
  for (const page of pages) {
    const names = new Map(page.nodes.filter(n => n.type === 'class').map(n => [n.id, (n.data as UMLClass).name.trim()]));
    for (const n of page.nodes) if (n.type === 'class' && n.data.name.trim() && !byName.has(n.data.name.trim())) byName.set(n.data.name.trim(), { c: n.data, page });
    for (const e of page.edges) {
      const s = names.get(e.source), t = names.get(e.target);
      if (!s || !t || !e.data) continue;
      if (e.data.kind === 'generalization' || e.data.kind === 'realization') supers.set(s, (supers.get(s) ?? new Set()).add(t));
      if (isAssociationLike(e.data.kind)) { associated.add(`${s}|${t}`); associated.add(`${t}|${s}`); }
    }
  }
  /** The class and all its (transitive) supertypes. */
  const lineage = (name: string): string[] => {
    const out: string[] = [];
    const visit = (n: string) => { if (out.includes(n) || out.length > 50) return; out.push(n); for (const p of supers.get(n) ?? []) visit(p); };
    visit(name);
    return out;
  };
  const operations = (name: string) => new Set(lineage(name).flatMap(n => byName.get(n)?.c.methods.map(m => m.name.trim()) ?? []));
  /** Attributes plus the role names of association ends (they are properties too). */
  const properties = (name: string) => {
    const out = new Set(lineage(name).flatMap(n => byName.get(n)?.c.attributes.map(a => a.name.trim()) ?? []));
    for (const page of pages) {
      const ids = new Map(page.nodes.filter(n => n.type === 'class').map(n => [n.id, (n.data as UMLClass).name.trim()]));
      for (const e of page.edges) {
        if (!e.data || !isAssociationLike(e.data.kind)) continue;
        const s = ids.get(e.source), t = ids.get(e.target);
        if (s && lineage(name).includes(s) && e.data.target.role) out.add(e.data.target.role.trim());
        if (t && lineage(name).includes(t) && e.data.source.role) out.add(e.data.source.role.trim());
      }
    }
    return out;
  };
  const linked = (a: string, b: string) => lineage(a).some(x => lineage(b).some(y => associated.has(`${x}|${y}`)));
  return { has: (n: string) => byName.has(n), size: byName.size, operations, properties, linked };
}

const typeOf = (n: UMLFlowNode | undefined) => (n?.type === 'element' ? n.data.type?.trim() : undefined);
const label = (n: UMLFlowNode) => (n.type === 'element' ? `${n.data.name || ''}${n.data.type ? ` : ${n.data.type}` : ''}`.trim() : '');

/** Problems of `page` that involve other diagrams. `pages` is the whole project (with the live content of `page`). */
export function crossDiagramIssues(page: DiagramPage, pages: DiagramPage[]): Issue[] {
  const issues: Issue[] = [];
  const idx = classIndex(pages);
  const byId = new Map(page.nodes.map(n => [n.id, n]));
  const warn = (message: string, ref: { nodeId?: string; edgeId?: string }) => issues.push({ severity: 'warning', message, ...ref });

  // Interactions: lifelines are typed by classes, messages call their operations.
  if ((page.kind === 'sequence' || page.kind === 'communication') && idx.size > 0) {
    for (const n of page.nodes) {
      const t = typeOf(n);
      if (n.type === 'element' && n.data.kind === 'lifeline' && t && !idx.has(t)) warn(`Lifeline ${label(n)}: there is no class ${t} in the class diagrams.`, { nodeId: n.id });
    }
    for (const e of page.edges) {
      const d = e.data;
      if (d?.kind !== 'message' || (d.messageSort && d.messageSort !== 'synchCall' && d.messageSort !== 'asynchCall')) continue;
      const op = /^\s*(?:\d+(?:\.\d+)*\s*:\s*)?([A-Za-z_]\w*)\s*\(/.exec(d.name ?? '')?.[1];
      const target = byId.get(e.target);
      const t = typeOf(target);
      if (!op || !t || !idx.has(t)) continue;
      if (!idx.operations(t).has(op)) warn(`Message ${op}() to ${label(target!)}: class ${t} has no operation ${op}().`, { edgeId: e.id });
    }
  }

  // Objects are instances of classes; slots are their attributes, links instances of associations.
  if (page.kind === 'object' && idx.size > 0) {
    for (const n of page.nodes) {
      if (n.type !== 'element' || n.data.kind !== 'object') continue;
      const t = typeOf(n);
      if (!t) continue;
      if (!idx.has(t)) { warn(`Object ${label(n)}: there is no class ${t} in the class diagrams.`, { nodeId: n.id }); continue; }
      const props = idx.properties(t);
      for (const line of (n.data.body ?? '').split('\n')) {
        const slot = /^\s*([A-Za-z_]\w*)\s*=/.exec(line)?.[1];
        if (slot && !props.has(slot)) warn(`Object ${label(n)}: class ${t} has no attribute ${slot}.`, { nodeId: n.id });
      }
    }
    for (const e of page.edges) {
      if (e.data?.kind !== 'link') continue;
      const a = typeOf(byId.get(e.source)), b = typeOf(byId.get(e.target));
      if (a && b && idx.has(a) && idx.has(b) && !idx.linked(a, b)) warn(`Link between ${a} and ${b}: there is no association between these classes.`, { edgeId: e.id });
    }
  }

  // Operations implemented by a structogram / flowchart that no longer exists.
  if (page.kind === 'class') {
    const behaviours = new Set(listBehaviours(pages).map(b => b.id));
    for (const n of page.nodes) {
      if (n.type !== 'class') continue;
      for (const m of n.data.methods) {
        if (m.implementation && !behaviours.has(m.implementation)) warn(`${n.data.name}.${m.name}(): its implementation (structogram / flowchart) was deleted.`, { nodeId: n.id });
      }
    }
  }

  // Flowchart subroutines are defined elsewhere in the project.
  if (page.kind === 'flowchart') {
    const programs = new Set<string>();
    for (const p of pages) {
      if (p.kind === 'structogram') for (const n of p.nodes) if (n.type === 'element' && n.data.kind === 'structogram') programs.add(n.data.name.trim().toLowerCase());
      if (p.kind === 'flowchart') for (const s of flowchartStarts(p.nodes, p.edges)) programs.add(s.name.replace(/^(start|begin|anfang|beginn)\s*:?\s*/i, '').trim().toLowerCase());
    }
    for (const n of page.nodes) {
      if (n.type !== 'element' || n.data.kind !== 'subroutine') continue;
      const name = /^\s*([A-Za-z_][\w ]*?)\s*(\(|$)/.exec(n.data.name)?.[1]?.toLowerCase();
      if (name && !programs.has(name)) warn(`Subroutine “${n.data.name}” is not defined in this project (no structogram or flowchart with this name).`, { nodeId: n.id });
    }
  }
  return issues;
}
