/**
 * Search across all diagrams of a project, and renaming a class (type) everywhere it is used.
 */
import type { DiagramPage, Project, UMLFlowNode } from './Storage';
import { elementMeta, relationshipMeta, type UMLClass, type UMLElement } from './Uml';

export type SearchHit = {
  page: DiagramPage;
  nodeId?: string;
  edgeId?: string;
  /** What was found, e.g. "Order" or "total : Real". */
  text: string;
  /** Where, e.g. "class", "attribute of Order", "message". */
  where: string;
  /** A class name that can be renamed everywhere. */
  typeName?: string;
};

const nodeTitle = (n: UMLFlowNode) => (n.type === 'note' ? n.data.text.split('\n')[0] : n.data.name);

/** Every element, feature, note and relationship of the project whose text contains the query (case-insensitive). */
export function searchProject(project: Project, query: string, limit = 200): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];
  const has = (s?: string) => !!s && s.toLowerCase().includes(q);
  for (const page of project.diagrams) {
    for (const n of page.nodes) {
      if (n.type === 'class') {
        const c = n.data as UMLClass;
        if (has(c.name) || has(c.stereotypes)) hits.push({ page, nodeId: n.id, text: c.name, where: c.kind === 'class' ? 'class' : c.kind, typeName: c.name.trim() || undefined });
        for (const a of c.attributes) if (has(a.name) || has(a.type)) hits.push({ page, nodeId: n.id, text: `${a.name}${a.type ? ` : ${a.type}` : ''}`, where: `attribute of ${c.name}` });
        for (const o of c.methods) if (has(o.name) || has(o.returnType) || o.parameters.some(p => has(p.name) || has(p.type))) hits.push({ page, nodeId: n.id, text: `${o.name}()`, where: `operation of ${c.name}` });
        for (const l of c.literals) if (has(l.name)) hits.push({ page, nodeId: n.id, text: l.name, where: `literal of ${c.name}` });
      } else if (n.type === 'element') {
        const e = n.data as UMLElement;
        const blocks = JSON.stringify(e.blocks ?? []);
        if (has(e.name) || has(e.type) || has(e.body) || has(e.stereotype) || (e.blocks && has(blocks))) {
          hits.push({ page, nodeId: n.id, text: [e.name, e.type].filter(Boolean).join(' : ') || elementMeta(e.kind).label, where: elementMeta(e.kind).label.toLowerCase() });
        }
      } else if (has(nodeTitle(n)) || (n.type === 'package' && has(n.data.stereotypes))) {
        hits.push({ page, nodeId: n.id, text: nodeTitle(n), where: n.type });
      }
    }
    for (const e of page.edges) {
      const d = e.data;
      if (!d) continue;
      const parts = [d.name, d.guard, d.trigger, d.effect, d.stereotype, d.source.role, d.target.role];
      if (parts.some(has)) hits.push({ page, edgeId: e.id, text: parts.filter(has)[0]!, where: relationshipMeta(d.kind).label.toLowerCase() });
    }
    if (hits.length >= limit) break;
  }
  return hits.slice(0, limit);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Renames a class everywhere: classes of that name in all class diagrams, and every type that mentions it
 * (attributes, parameters, return types, `List<Order>`, lifelines, objects, parts, …).
 */
export function renameType(project: Project, from: string, to: string): { project: Project; changed: string[]; count: number } {
  const old = from.trim(), next = to.trim();
  if (!old || !next || old === next) return { project, changed: [], count: 0 };
  const word = new RegExp(`(?<![\\w$])${escape(old)}(?![\\w$])`, 'g');
  let count = 0;
  const retype = (t?: string) => {
    if (!t || !word.test(t)) { word.lastIndex = 0; return t; }
    word.lastIndex = 0;
    count++;
    return t.replace(word, next);
  };
  const changed: string[] = [];
  const diagrams = project.diagrams.map(page => {
    const before = count;
    const nodes = page.nodes.map(n => {
      if (n.type === 'class') {
        const c = n.data as UMLClass;
        const name = c.name.trim() === old ? (count++, next) : c.name;
        return {
          ...n,
          data: {
            ...c, name,
            attributes: c.attributes.map(a => ({ ...a, type: retype(a.type) })),
            methods: c.methods.map(o => ({ ...o, returnType: retype(o.returnType), parameters: o.parameters.map(p => ({ ...p, type: retype(p.type) })) })),
          },
        } as UMLFlowNode;
      }
      if (n.type === 'element' && n.data.type) {
        const type = retype(n.data.type);
        return type === n.data.type ? n : { ...n, data: { ...n.data, type } } as UMLFlowNode;
      }
      return n;
    });
    if (count === before) return page;
    changed.push(page.id);
    return { ...page, nodes };
  });
  return { project: { ...project, diagrams }, changed, count };
}
